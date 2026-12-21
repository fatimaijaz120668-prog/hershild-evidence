import {
  manualEventInputSchema,
  tagNameSchema,
  type ManualEventInput,
  type TimelineEvent,
} from '../schemas/timeline';
import type { VaultDatabase } from './vaultDatabase';
import { buildFtsQuery } from './timelineQuery';
import { DEFAULT_CASE_ID } from './vaultSchema';

export type TimelineErrorCode =
  | 'validation_failed'
  | 'not_found'
  | 'store_failed';

export class TimelineError extends Error {
  readonly code: TimelineErrorCode;

  constructor(code: TimelineErrorCode, message: string) {
    super(message);
    this.name = 'TimelineError';
    this.code = code;
  }
}

export interface TimelineStore {
  listEvents(): Promise<TimelineEvent[]>;
  createManualEvent(input: ManualEventInput, now?: string): Promise<TimelineEvent>;
  updateManualEvent(id: string, input: ManualEventInput): Promise<TimelineEvent>;
  deleteManualEvent(id: string): Promise<boolean>;
  listTags(artifactId: string): Promise<string[]>;
  addTag(artifactId: string, name: string): Promise<string[]>;
  removeTag(artifactId: string, name: string): Promise<string[]>;
  searchArtifactIds(query: string): Promise<string[]>;
}

interface ArtifactTimelineRow {
  id: string;
  file_name: string;
  mime_type: string;
  imported_at: string;
  capture_time: string | null;
}

interface ManualEventRow {
  id: string;
  artifact_id: string | null;
  title: string;
  description: string | null;
  event_time: string | null;
  created_at: string;
  manual: number;
}

let eventCounter = 0;

function createEventId(now = Date.now()): string {
  eventCounter += 1;
  return `evt_${now.toString(36)}_${eventCounter.toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

function tagIdFor(name: string): string {
  return `tag_${encodeURIComponent(name.toLowerCase())}`;
}

export class SqliteTimelineStore implements TimelineStore {
  constructor(private readonly db: VaultDatabase) {}

  private async getManualEvent(id: string): Promise<ManualEventRow | null> {
    return this.db.getFirstAsync<ManualEventRow>(
      `SELECT id, artifact_id, title, description, event_time, created_at, manual
       FROM timeline_events WHERE id = ? AND manual = 1`,
      [id],
    );
  }

  private mapManualRow(
    row: ManualEventRow,
    tags: string[],
  ): TimelineEvent {
    return {
      id: row.id,
      artifactId: row.artifact_id,
      title: row.title,
      description: row.description ?? '',
      eventTime: row.event_time,
      manual: true,
      createdAt: row.created_at,
      tags,
      fileName: null,
    };
  }

  async listEvents(): Promise<TimelineEvent[]> {
    const artifactRows = await this.db.getAllAsync<ArtifactTimelineRow>(
      `SELECT id, file_name, mime_type, imported_at, capture_time
       FROM artifacts
       WHERE deleted_at IS NULL
       ORDER BY imported_at ASC, id ASC`,
    );
    const manualRows = await this.db.getAllAsync<ManualEventRow>(
      `SELECT id, artifact_id, title, description, event_time, created_at, manual
       FROM timeline_events
       WHERE manual = 1
       ORDER BY created_at ASC, id ASC`,
    );

    const events: TimelineEvent[] = [];
    for (const row of artifactRows) {
      events.push({
        id: row.id,
        artifactId: row.id,
        title: row.file_name,
        description: null,
        eventTime: row.capture_time ?? null,
        manual: false,
        createdAt: row.imported_at,
        tags: await this.listTags(row.id),
        fileName: row.file_name,
      });
    }
    for (const row of manualRows) {
      const tags = row.artifact_id ? await this.listTags(row.artifact_id) : [];
      events.push(this.mapManualRow(row, tags));
    }
    return events;
  }

  async createManualEvent(
    input: ManualEventInput,
    now = new Date().toISOString(),
  ): Promise<TimelineEvent> {
    const parsed = manualEventInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new TimelineError('validation_failed', 'The manual event is not valid.');
    }
    const value = parsed.data;
    const id = createEventId();
    await this.db.runAsync(
      `INSERT OR IGNORE INTO cases (id, name, statement, created_at, updated_at)
       VALUES (?, 'My case', '', ?, ?)`,
      [DEFAULT_CASE_ID, now, now],
    );
    await this.db.runAsync(
      `INSERT INTO timeline_events
       (id, case_id, artifact_id, title, description, event_time, manual, created_at)
       VALUES (?, ?, NULL, ?, ?, ?, 1, ?)`,
      [id, DEFAULT_CASE_ID, value.title, value.description, value.eventTime, now],
    );
    return {
      id,
      artifactId: null,
      title: value.title,
      description: value.description,
      eventTime: value.eventTime,
      manual: true,
      createdAt: now,
      tags: [],
      fileName: null,
    };
  }

  async updateManualEvent(
    id: string,
    input: ManualEventInput,
  ): Promise<TimelineEvent> {
    const parsed = manualEventInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new TimelineError('validation_failed', 'The manual event is not valid.');
    }
    const value = parsed.data;
    const result = await this.db.runAsync(
      `UPDATE timeline_events
       SET title = ?, description = ?, event_time = ?
       WHERE id = ? AND manual = 1`,
      [value.title, value.description, value.eventTime, id],
    );
    if (result.changes === 0) {
      throw new TimelineError('not_found', 'The manual event was not found.');
    }
    const row = await this.getManualEvent(id);
    if (!row) {
      throw new TimelineError('not_found', 'The manual event was not found.');
    }
    const tags = row.artifact_id ? await this.listTags(row.artifact_id) : [];
    return this.mapManualRow(row, tags);
  }

  async deleteManualEvent(id: string): Promise<boolean> {
    const result = await this.db.runAsync(
      'DELETE FROM timeline_events WHERE id = ? AND manual = 1',
      [id],
    );
    return result.changes > 0;
  }

  async listTags(artifactId: string): Promise<string[]> {
    const rows = await this.db.getAllAsync<{ name: string }>(
      `SELECT t.name
       FROM tags t
       INNER JOIN artifact_tags at ON at.tag_id = t.id
       WHERE at.artifact_id = ?
       ORDER BY t.name ASC`,
      [artifactId],
    );
    return rows.map((row) => row.name);
  }

  private async refreshFtsTags(artifactId: string): Promise<void> {
    const tags = await this.listTags(artifactId);
    await this.db.runAsync('DELETE FROM artifact_fts WHERE artifact_id = ?', [artifactId]);
    await this.db.runAsync(
      `INSERT INTO artifact_fts (artifact_id, file_name, text_content, tags)
       SELECT id, file_name, COALESCE(text_content, ''), ?
       FROM artifacts WHERE id = ?`,
      [tags.join(' '), artifactId],
    );
  }

  async addTag(artifactId: string, name: string): Promise<string[]> {
    const parsed = tagNameSchema.safeParse(name);
    if (!parsed.success) {
      throw new TimelineError('validation_failed', 'The tag name is not valid.');
    }
    const tagName = parsed.data;
    const artifact = await this.db.getFirstAsync<{ id: string }>(
      'SELECT id FROM artifacts WHERE id = ? AND deleted_at IS NULL',
      [artifactId],
    );
    if (!artifact) {
      throw new TimelineError('not_found', 'The artifact was not found.');
    }
    const tagId = tagIdFor(tagName);
    await this.db.runAsync(
      'INSERT OR IGNORE INTO tags (id, name) VALUES (?, ?)',
      [tagId, tagName],
    );
    const stored = await this.db.getFirstAsync<{ id: string }>(
      'SELECT id FROM tags WHERE name = ?',
      [tagName],
    );
    const resolvedTagId = stored?.id ?? tagId;
    await this.db.runAsync(
      'INSERT OR IGNORE INTO artifact_tags (artifact_id, tag_id) VALUES (?, ?)',
      [artifactId, resolvedTagId],
    );
    await this.refreshFtsTags(artifactId);
    return this.listTags(artifactId);
  }

  async removeTag(artifactId: string, name: string): Promise<string[]> {
    const stored = await this.db.getFirstAsync<{ id: string }>(
      'SELECT id FROM tags WHERE name = ?',
      [name.trim()],
    );
    if (stored) {
      await this.db.runAsync(
        'DELETE FROM artifact_tags WHERE artifact_id = ? AND tag_id = ?',
        [artifactId, stored.id],
      );
      await this.refreshFtsTags(artifactId);
    }
    return this.listTags(artifactId);
  }

  async searchArtifactIds(query: string): Promise<string[]> {
    const match = buildFtsQuery(query);
    if (!match) {
      return [];
    }
    try {
      const rows = await this.db.getAllAsync<{ artifact_id: string }>(
        'SELECT artifact_id FROM artifact_fts WHERE artifact_fts MATCH ?',
        [match],
      );
      return Array.from(new Set(rows.map((row) => row.artifact_id)));
    } catch {
      return [];
    }
  }
}
