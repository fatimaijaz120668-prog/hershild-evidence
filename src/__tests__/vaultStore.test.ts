import { describe, expect, it } from '@jest/globals';

import { createDefaultCaseRecord, type CaseRecord } from '../schemas/case';
import type { ConsentRecord } from '../schemas/consent';
import type { ArtifactDraft } from '../schemas/intake';
import type { VaultDatabase } from '../services/vaultDatabase';
import { SqliteVaultStore } from '../services/vaultStore';

interface ConsentRow {
  version: string;
  accepted_at: string;
  language: string;
  not_legal_advice: number;
  not_police: number;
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
  deleted_at: string | null;
  privacy_tier?: string | null;
  description?: string | null;
  redaction_boxes?: string | null;
  parser_summary?: string | null;
}

interface CaseRow {
  id: string;
  name: string;
  statement: string;
  form_data: string | null;
  created_at: string;
  updated_at: string;
}

interface AuditRow {
  id: string;
  action: string;
  entity_id: string | null;
  at: string;
  detail: string | null;
}

function makeVaultDb() {
  let consent: ConsentRow | null = null;
  const artifacts = new Map<string, ArtifactRow>();
  const cases = new Map<string, CaseRow>();
  let audit: AuditRow[] = [];

  const db: VaultDatabase = {
    execAsync: async (sql) => {
      if (sql === 'DELETE FROM consent') consent = null;
      if (sql === 'DELETE FROM artifacts') artifacts.clear();
      if (sql === 'DELETE FROM audit_log') audit = [];
    },
    runAsync: async (sql, params = []) => {
      if (sql.includes('INSERT OR IGNORE INTO cases')) {
        return { changes: 1 };
      }
      if (sql.includes('INSERT INTO cases') && sql.includes('ON CONFLICT(id)')) {
        cases.set(String(params[0]), {
          id: String(params[0]),
          name: String(params[1]),
          statement: String(params[2]),
          form_data: (params[3] as string | null) ?? null,
          created_at: String(params[4]),
          updated_at: String(params[5]),
        });
        return { changes: 1 };
      }
      if (sql.includes('INSERT OR REPLACE INTO consent')) {
        consent = {
          version: String(params[0]),
          accepted_at: String(params[1]),
          language: String(params[2]),
          not_legal_advice: 1,
          not_police: 1,
        };
        return { changes: 1 };
      }
      if (sql.includes('DELETE FROM consent')) {
        consent = null;
        return { changes: 1 };
      }
      if (sql.includes('INSERT OR REPLACE INTO artifacts')) {
        const row: ArtifactRow = {
          id: String(params[0]),
          source_type: String(params[2]),
          source_method: String(params[3]),
          file_name: String(params[4]),
          mime_type: String(params[5]),
          size_bytes: Number(params[6]),
          local_uri: String(params[7]),
          imported_at: String(params[8]),
          sha256: String(params[9]),
          status: String(params[10]),
          privacy_tier: (params[11] as string | null | undefined) ?? 'T1',
          description: (params[12] as string | null | undefined) ?? null,
          redaction_boxes: (params[13] as string | null | undefined) ?? null,
          deleted_at: null,
          parser_summary: (params[15] as string | null | undefined) ?? null,
        };
        artifacts.set(row.id, row);
        return { changes: 1 };
      }
      if (sql.includes("UPDATE artifacts") && sql.includes("status = 'deleted'")) {
        const now = String(params[0]);
        const id = String(params[1]);
        const row = artifacts.get(id);
        if (row && row.deleted_at === null) {
          artifacts.set(id, { ...row, status: 'deleted', deleted_at: now });
        }
        return { changes: 1 };
      }
      if (sql.includes('INSERT INTO audit_log')) {
        audit.push({
          id: String(params[0]),
          action: String(params[1]),
          entity_id: (params[2] as string | null) ?? null,
          at: String(params[3]),
          detail: (params[4] as string | null) ?? null,
        });
        return { changes: 1 };
      }
      return { changes: 0 };
    },
    getAllAsync: async <T>(sql: string) => {
      if (sql.includes('FROM artifacts')) {
        return Array.from(artifacts.values()).filter((row) => row.deleted_at === null) as T[];
      }
      if (sql.includes('FROM audit_log')) {
        return [...audit].sort((a, b) => a.at.localeCompare(b.at)) as T[];
      }
      return [] as T[];
    },
    getFirstAsync: async <T>(sql: string, params = []) => {
      if (sql.includes('FROM consent')) {
        return consent as T | null;
      }
      if (sql.includes('FROM cases')) {
        return (cases.get(String(params[0])) ?? null) as T | null;
      }
      if (sql.includes('FROM artifacts') && sql.includes('sha256 = ?')) {
        const hash = String(params[0]);
        const found = Array.from(artifacts.values()).find(
          (row) => row.sha256 === hash && row.deleted_at === null,
        );
        return (found ?? null) as T | null;
      }
      return null;
    },
    closeAsync: async () => undefined,
  };

  return { db, artifacts, audit: () => audit };
}

const validConsent: ConsentRecord = {
  version: '1.0',
  acceptedAt: '2026-12-20T10:00:00.000Z',
  language: 'en',
  notLegalAdvice: true,
  notPolice: true,
};

function draft(index: number, overrides: Partial<ArtifactDraft> = {}): ArtifactDraft {
  return {
    id: `art_${index}`,
    sourceType: 'screenshot_photo',
    sourceMethod: 'gallery',
    fileName: `shot-${index}.png`,
    mimeType: 'image/png',
    sizeBytes: 2048,
    localUri: `file:///private/evidence/intake/shot-${index}.png`,
    importedAt: '2026-12-20T10:00:00.000Z',
    status: 'ready',
    sha256: String(index).padStart(64, 'c'),
    ...overrides,
  };
}

describe('encrypted vault store', () => {
  it('saves, loads and clears consent with audit entries', async () => {
    const fake = makeVaultDb();
    const store = new SqliteVaultStore(fake.db);

    expect(await store.loadConsent()).toBeNull();
    await store.saveConsent(validConsent);
    expect(await store.loadConsent()).toEqual(validConsent);

    await store.clearConsent();
    expect(await store.loadConsent()).toBeNull();
    const actions = (await store.listAudit()).map((entry) => entry.action);
    expect(actions).toEqual(['consent_saved', 'consent_cleared']);
  });

  it('rejects invalid consent and artifact records before writing', async () => {
    const fake = makeVaultDb();
    const store = new SqliteVaultStore(fake.db);

    await expect(
      store.saveConsent({ ...validConsent, notPolice: false as unknown as true }),
    ).rejects.toMatchObject({ code: 'validation_failed' });
    await expect(store.saveArtifact(draft(1, { sha256: 'bad' }))).rejects.toMatchObject({
      code: 'validation_failed',
    });
    expect(fake.artifacts.size).toBe(0);
  });

  it('lists, finds and tombstone-deletes artifacts without deleting content records', async () => {
    const fake = makeVaultDb();
    const store = new SqliteVaultStore(fake.db);

    const first = draft(1);
    const second = draft(2);
    await store.saveArtifact(first);
    await store.saveArtifact(second);

    expect(await store.listArtifacts()).toEqual([first, second]);
    expect(await store.findArtifactBySha256(first.sha256)).toEqual(first);

    await store.deleteArtifact(first.id);
    expect(await store.listArtifacts()).toEqual([second]);
    expect(await store.findArtifactBySha256(first.sha256)).toBeNull();
    expect(fake.artifacts.get(first.id)?.deleted_at).not.toBeNull();
    expect((await store.listAudit()).at(-1)?.action).toBe('deleted');
    expect((await store.listAudit()).at(-1)?.detail).toBeNull();
  });

  it('round-trips a validated parser summary on artifacts', async () => {
    const fake = makeVaultDb();
    const store = new SqliteVaultStore(fake.db);
    const summary = {
      format: 'pdf_text' as const,
      pageCount: 2,
      hasTextLayer: true,
      extractedText: 'Hello',
    };
    const withSummary = draft(4, { parserSummary: summary });

    await store.saveArtifact(withSummary);

    expect(await store.listArtifacts()).toEqual([withSummary]);
    expect(await store.findArtifactBySha256(withSummary.sha256)).toEqual(withSummary);
  });

  it('round-trips the structured case draft in the cases table', async () => {
    const fake = makeVaultDb();
    const store = new SqliteVaultStore(fake.db);
    const record: CaseRecord = {
      ...createDefaultCaseRecord('2026-12-20T10:00:00.000Z'),
      name: 'Harassment on Instagram',
      statement: 'Draft statement',
      answers: {
        whoContacted: 'A classmate',
        platform: 'Instagram',
        whenStarted: 'Last week',
        whatWasSaid: 'Repeated abusive messages',
        whatTheyWant: 'The messages to stop',
        whatSaved: 'Screenshots and one chat export',
      },
      updatedAt: '2026-12-21T11:00:00.000Z',
    };

    await store.saveCase(record);

    expect(await store.loadCase()).toEqual(record);
  });

  it('clears every table for delete-all', async () => {
    const fake = makeVaultDb();
    const store = new SqliteVaultStore(fake.db);
    await store.saveConsent(validConsent);
    await store.saveArtifact(draft(1));

    await store.clearAll();

    expect(await store.loadConsent()).toBeNull();
    expect(await store.listArtifacts()).toEqual([]);
    expect(await store.listAudit()).toEqual([]);
  });
});
