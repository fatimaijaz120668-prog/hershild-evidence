import {
  caseRecordSchema,
  complaintFormAnswersSchema,
  emptyComplaintAnswers,
  type CaseRecord,
} from '../schemas/case';
import { consentRecordSchema, type ConsentRecord } from '../schemas/consent';
import { duplicateLinkSchema, type DuplicateLink } from '../schemas/duplicate';
import { artifactDraftSchema, type ArtifactDraft } from '../schemas/intake';
import { parserSummarySchema, type ParserSummary } from '../schemas/parsers';
import { redactionBoxesSchema, type PrivacyTier, type RedactionBox } from '../schemas/privacy';
import { searchableTextFor } from './qualityService';
import type { VaultDatabase } from './vaultDatabase';
import { VaultError } from './vaultDatabase';
import { DEFAULT_CASE_ID } from './vaultSchema';

export type VaultAuditAction =
  | 'captured'
  | 'imported'
  | 'hashed'
  | 'exported'
  | 'shared'
  | 'deleted'
  | 'withdrawn'
  | 'consent_saved'
  | 'consent_cleared';

export interface VaultAuditEntry {
  id: string;
  action: VaultAuditAction;
  entityId: string | null;
  at: string;
  detail: string | null;
}

export interface VaultStore {
  loadConsent(): Promise<ConsentRecord | null>;
  saveConsent(record: ConsentRecord): Promise<void>;
  clearConsent(): Promise<void>;
  loadCase(): Promise<CaseRecord | null>;
  saveCase(record: CaseRecord): Promise<void>;
  listArtifacts(): Promise<ArtifactDraft[]>;
  saveArtifact(draft: ArtifactDraft): Promise<void>;
  deleteArtifact(id: string): Promise<void>;
  findArtifactBySha256(sha256: string): Promise<ArtifactDraft | null>;
  appendAudit(entry: {
    action: VaultAuditAction;
    entityId?: string | null;
    at?: string;
    detail?: string | null;
  }): Promise<void>;
  listAudit(): Promise<VaultAuditEntry[]>;
  clearAll(): Promise<void>;
  /** Hard-deletes one artifact and its derived rows, keeping a content-free audit tombstone. */
  purgeArtifact?(id: string): Promise<void>;
  /** Deletes the case draft and statement; saved evidence stays. */
  clearCase?(): Promise<void>;
  saveDuplicateLink?(link: DuplicateLink): Promise<void>;
  listDuplicateLinks?(): Promise<DuplicateLink[]>;
}

interface ConsentRow {
  version: string;
  accepted_at: string;
  language: string;
  not_legal_advice: number;
  not_police: number;
}

interface CaseRow {
  id: string;
  name: string;
  statement: string;
  form_data: string | null;
  created_at: string;
  updated_at: string;
}

interface ArtifactRow {
  id: string;
  source_type: string;
  source_method: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  local_uri: string;
  imported_at: string;
  sha256: string;
  status: string;
  privacy_tier?: string | null;
  description?: string | null;
  redaction_boxes?: string | null;
  parser_summary?: string | null;
  text_content?: string | null;
}

interface AuditRow {
  id: string;
  action: string;
  entity_id: string | null;
  at: string;
  detail: string | null;
}

let auditCounter = 0;

function createAuditId(now: number): string {
  auditCounter += 1;
  return `aud_${now.toString(36)}_${auditCounter.toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

function parseStoredSummary(raw: string | null | undefined): ParserSummary | null {
  if (!raw) {
    return null;
  }
  try {
    const decoded: unknown = JSON.parse(raw);
    const parsed = parserSummarySchema.safeParse(decoded);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function parseStoredBoxes(raw: string | null | undefined): RedactionBox[] | null {
  if (!raw) {
    return null;
  }
  try {
    const decoded: unknown = JSON.parse(raw);
    const parsed = redactionBoxesSchema.safeParse(decoded);
    return parsed.success && parsed.data.length > 0 ? parsed.data : null;
  } catch {
    return null;
  }
}

function rowToDraft(row: ArtifactRow): ArtifactDraft | null {
  const parserSummary = parseStoredSummary(row.parser_summary);
  const redactionBoxes = parseStoredBoxes(row.redaction_boxes);
  const privacyTier =
    row.privacy_tier && row.privacy_tier !== 'T1'
      ? (row.privacy_tier as PrivacyTier)
      : undefined;
  const parsed = artifactDraftSchema.safeParse({
    id: row.id,
    sourceType: row.source_type,
    sourceMethod: row.source_method,
    fileName: row.file_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    localUri: row.local_uri,
    importedAt: row.imported_at,
    status: row.status === 'failed' ? 'failed' : 'ready',
    sha256: row.sha256,
    ...(parserSummary ? { parserSummary } : {}),
    ...(privacyTier ? { privacyTier } : {}),
    ...(row.description ? { description: row.description } : {}),
    ...(redactionBoxes ? { redactionBoxes } : {}),
    ...(row.text_content ? { textContent: row.text_content } : {}),
  });
  return parsed.success ? parsed.data : null;
}

export class SqliteVaultStore implements VaultStore {
  constructor(private readonly db: VaultDatabase) {}

  private async ensureDefaultCase(): Promise<void> {
    const now = new Date().toISOString();
    await this.db.runAsync(
      `INSERT OR IGNORE INTO cases (id, name, statement, created_at, updated_at)
       VALUES (?, ?, '', ?, ?)`,
      [DEFAULT_CASE_ID, 'My case', now, now],
    );
  }

  async loadConsent(): Promise<ConsentRecord | null> {
    const row = await this.db.getFirstAsync<ConsentRow>(
      `SELECT version, accepted_at, language, not_legal_advice, not_police
       FROM consent WHERE id = 1`,
    );
    if (!row) {
      return null;
    }
    const parsed = consentRecordSchema.safeParse({
      version: row.version,
      acceptedAt: row.accepted_at,
      language: row.language,
      notLegalAdvice: row.not_legal_advice === 1,
      notPolice: row.not_police === 1,
    });
    return parsed.success ? parsed.data : null;
  }

  async saveConsent(record: ConsentRecord): Promise<void> {
    const parsed = consentRecordSchema.safeParse(record);
    if (!parsed.success) {
      throw new VaultError('validation_failed', 'The consent record is not valid.');
    }
    const value = parsed.data;
    await this.db.runAsync(
      `INSERT OR REPLACE INTO consent
       (id, version, accepted_at, language, not_legal_advice, not_police)
       VALUES (1, ?, ?, ?, 1, 1)`,
      [value.version, value.acceptedAt, value.language],
    );
    await this.appendAudit({
      action: 'consent_saved',
      entityId: null,
      at: value.acceptedAt,
      detail: null,
    });
  }

  async clearConsent(): Promise<void> {
    await this.db.runAsync('DELETE FROM consent WHERE id = 1');
    await this.appendAudit({ action: 'consent_cleared', detail: null });
  }

  async loadCase(): Promise<CaseRecord | null> {
    await this.ensureDefaultCase();
    const row = await this.db.getFirstAsync<CaseRow>(
      `SELECT id, name, statement, form_data, created_at, updated_at
       FROM cases WHERE id = ?`,
      [DEFAULT_CASE_ID],
    );
    if (!row) {
      return null;
    }
    let answers = emptyComplaintAnswers;
    if (row.form_data) {
      try {
        const parsedAnswers = complaintFormAnswersSchema.safeParse(JSON.parse(row.form_data));
        if (parsedAnswers.success) {
          answers = parsedAnswers.data;
        }
      } catch {
        answers = emptyComplaintAnswers;
      }
    }
    const parsed = caseRecordSchema.safeParse({
      id: row.id,
      name: row.name,
      statement: row.statement,
      answers,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
    return parsed.success ? parsed.data : null;
  }

  async saveCase(record: CaseRecord): Promise<void> {
    const parsed = caseRecordSchema.safeParse(record);
    if (!parsed.success || !parsed.data.name.trim()) {
      throw new VaultError('validation_failed', 'The case record is not valid.');
    }
    const value = parsed.data;
    await this.db.runAsync(
      `INSERT INTO cases (id, name, statement, form_data, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         statement = excluded.statement,
         form_data = excluded.form_data,
         updated_at = excluded.updated_at`,
      [
        value.id,
        value.name,
        value.statement,
        JSON.stringify(value.answers),
        value.createdAt,
        value.updatedAt,
      ],
    );
  }

  async listArtifacts(): Promise<ArtifactDraft[]> {
    const rows = await this.db.getAllAsync<ArtifactRow>(
      `SELECT id, source_type, source_method, file_name, mime_type,
              size_bytes, local_uri, imported_at, sha256, status,
              privacy_tier, description, redaction_boxes, parser_summary, text_content
       FROM artifacts
       WHERE deleted_at IS NULL
       ORDER BY imported_at ASC, id ASC`,
    );
    const drafts: ArtifactDraft[] = [];
    for (const row of rows) {
      const draft = rowToDraft(row);
      if (draft) {
        drafts.push(draft);
      }
    }
    return drafts;
  }

  async saveArtifact(draft: ArtifactDraft): Promise<void> {
    const parsed = artifactDraftSchema.safeParse(draft);
    if (!parsed.success) {
      throw new VaultError('validation_failed', 'The artifact draft is not valid.');
    }
    const value = parsed.data;
    await this.ensureDefaultCase();
    await this.db.runAsync(
      `INSERT OR REPLACE INTO artifacts (
         id, case_id, source_type, source_method, file_name, mime_type,
         size_bytes, local_uri, imported_at, sha256, status, privacy_tier,
         description, redaction_boxes, created_at, deleted_at, parser_summary
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
      [
        value.id,
        DEFAULT_CASE_ID,
        value.sourceType,
        value.sourceMethod,
        value.fileName,
        value.mimeType,
        value.sizeBytes,
        value.localUri,
        value.importedAt,
        value.sha256,
        value.status,
        value.privacyTier ?? 'T1',
        value.description ?? null,
        value.redactionBoxes && value.redactionBoxes.length > 0
          ? JSON.stringify(value.redactionBoxes)
          : null,
        value.importedAt,
        value.parserSummary ? JSON.stringify(value.parserSummary) : null,
      ],
    );
    const searchText = searchableTextFor(value);
    if (searchText.length > 0 || value.textContent) {
      await this.db.runAsync(
        'UPDATE artifacts SET text_content = ? WHERE id = ?',
        [searchText, value.id],
      );
    }
    await this.db.runAsync('DELETE FROM artifact_fts WHERE artifact_id = ?', [value.id]);
    await this.db.runAsync(
      'INSERT INTO artifact_fts (artifact_id, file_name, text_content, tags) VALUES (?, ?, ?, ?)',
      [value.id, value.fileName, searchText, ''],
    );
    await this.appendAudit({
      action: 'hashed',
      entityId: value.id,
      at: value.importedAt,
      detail: null,
    });
  }

  async deleteArtifact(id: string): Promise<void> {
    const now = new Date().toISOString();
    await this.db.runAsync(
      `UPDATE artifacts
       SET status = 'deleted', deleted_at = ?
       WHERE id = ? AND deleted_at IS NULL`,
      [now, id],
    );
    await this.db.runAsync('DELETE FROM artifact_fts WHERE artifact_id = ?', [id]);
    await this.appendAudit({
      action: 'deleted',
      entityId: id,
      at: now,
      detail: null,
    });
  }

  async findArtifactBySha256(sha256: string): Promise<ArtifactDraft | null> {
    const row = await this.db.getFirstAsync<ArtifactRow>(
      `SELECT id, source_type, source_method, file_name, mime_type,
              size_bytes, local_uri, imported_at, sha256, status,
              privacy_tier, description, redaction_boxes, parser_summary, text_content
       FROM artifacts
       WHERE sha256 = ? AND deleted_at IS NULL
       LIMIT 1`,
      [sha256],
    );
    return row ? rowToDraft(row) : null;
  }

  async appendAudit(entry: {
    action: VaultAuditAction;
    entityId?: string | null;
    at?: string;
    detail?: string | null;
  }): Promise<void> {
    const nowDate = new Date();
    await this.db.runAsync(
      `INSERT INTO audit_log (id, action, entity_id, at, detail)
       VALUES (?, ?, ?, ?, ?)`,
      [
        createAuditId(nowDate.getTime()),
        entry.action,
        entry.entityId ?? null,
        entry.at ?? nowDate.toISOString(),
        entry.detail ?? null,
      ],
    );
  }

  async listAudit(): Promise<VaultAuditEntry[]> {
    const rows = await this.db.getAllAsync<AuditRow>(
      `SELECT id, action, entity_id, at, detail
       FROM audit_log ORDER BY at ASC, id ASC`,
    );
    return rows.map((row) => ({
      id: row.id,
      action: row.action as VaultAuditAction,
      entityId: row.entity_id,
      at: row.at,
      detail: row.detail,
    }));
  }

  async purgeArtifact(id: string): Promise<void> {
    const now = new Date().toISOString();
    await this.db.runAsync('DELETE FROM artifact_tags WHERE artifact_id = ?', [id]);
    await this.db.runAsync('DELETE FROM timeline_events WHERE artifact_id = ?', [id]);
    await this.db.runAsync('DELETE FROM duplicate_links WHERE artifact_id = ?', [id]);
    await this.db.runAsync('DELETE FROM artifact_fts WHERE artifact_id = ?', [id]);
    await this.db.runAsync('DELETE FROM artifacts WHERE id = ?', [id]);
    await this.db.runAsync(
      'DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM artifact_tags)',
    );
    await this.appendAudit({ action: 'deleted', entityId: id, at: now, detail: null });
  }

  async clearCase(): Promise<void> {
    const now = new Date().toISOString();
    await this.db.runAsync('DELETE FROM timeline_events WHERE manual = 1');
    await this.db.runAsync('DELETE FROM cases WHERE id = ?', [DEFAULT_CASE_ID]);
    await this.ensureDefaultCase();
    await this.appendAudit({ action: 'deleted', entityId: DEFAULT_CASE_ID, at: now, detail: null });
  }

  async saveDuplicateLink(link: DuplicateLink): Promise<void> {
    const parsed = duplicateLinkSchema.safeParse(link);
    if (!parsed.success) {
      throw new VaultError('validation_failed', 'The duplicate link record is not valid.');
    }
    const value = parsed.data;
    await this.db.runAsync(
      `INSERT OR REPLACE INTO duplicate_links
       (id, artifact_id, file_name, source_type, source_method, sha256, imported_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        value.id,
        value.artifactId,
        value.fileName,
        value.sourceType,
        value.sourceMethod,
        value.sha256,
        value.importedAt,
        value.createdAt,
      ],
    );
  }

  async listDuplicateLinks(): Promise<DuplicateLink[]> {
    const rows = await this.db.getAllAsync<{
      id: string;
      artifact_id: string;
      file_name: string;
      source_type: string;
      source_method: string;
      sha256: string;
      imported_at: string;
      created_at: string;
    }>(
      `SELECT id, artifact_id, file_name, source_type, source_method, sha256, imported_at, created_at
       FROM duplicate_links ORDER BY created_at ASC, id ASC`,
    );
    const links: DuplicateLink[] = [];
    for (const row of rows) {
      const parsed = duplicateLinkSchema.safeParse({
        id: row.id,
        artifactId: row.artifact_id,
        fileName: row.file_name,
        sourceType: row.source_type,
        sourceMethod: row.source_method,
        sha256: row.sha256,
        importedAt: row.imported_at,
        createdAt: row.created_at,
      });
      if (parsed.success) {
        links.push(parsed.data);
      }
    }
    return links;
  }

  async clearAll(): Promise<void> {
    await this.db.execAsync('DELETE FROM duplicate_links');
    await this.db.execAsync('DELETE FROM artifact_tags');
    await this.db.execAsync('DELETE FROM tags');
    await this.db.execAsync('DELETE FROM artifact_fts');
    await this.db.execAsync('DELETE FROM timeline_events');
    await this.db.execAsync('DELETE FROM artifacts');
    await this.db.execAsync('DELETE FROM audit_log');
    await this.db.execAsync('DELETE FROM consent');
    await this.db.execAsync('DELETE FROM cases');
    await this.ensureDefaultCase();
  }
}
