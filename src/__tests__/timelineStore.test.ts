import { describe, expect, it } from '@jest/globals';

import type { VaultDatabase } from '../services/vaultDatabase';
import { SqliteTimelineStore, TimelineError } from '../services/timelineStore';

interface FakeArtifact {
  id: string;
  file_name: string;
  mime_type: string;
  imported_at: string;
  capture_time: string | null;
  deleted_at: string | null;
  text_content: string;
}

interface FakeEvent {
  id: string;
  artifact_id: string | null;
  title: string;
  description: string | null;
  event_time: string | null;
  created_at: string;
  manual: number;
}

interface FakeTag {
  id: string;
  name: string;
}

interface FakeFts {
  artifact_id: string;
  file_name: string;
  text_content: string;
  tags: string;
}

function makeTimelineDb() {
  const artifacts: FakeArtifact[] = [
    {
      id: 'art_1',
      file_name: 'WhatsApp Chat.txt',
      mime_type: 'text/plain',
      imported_at: '2026-12-20T10:00:00.000Z',
      capture_time: null,
      deleted_at: null,
      text_content: '',
    },
    {
      id: 'art_2',
      file_name: 'screenshot.png',
      mime_type: 'image/png',
      imported_at: '2026-12-21T10:00:00.000Z',
      capture_time: '2026-12-19T00:00:00.000Z',
      deleted_at: null,
      text_content: '',
    },
  ];
  const events: FakeEvent[] = [];
  const tags: FakeTag[] = [];
  const artifactTags: Array<{ artifact_id: string; tag_id: string }> = [];
  let fts: FakeFts[] = [];

  const db: VaultDatabase = {
    execAsync: async () => undefined,
    runAsync: async (sql, params = []) => {
      if (sql.includes('INSERT OR IGNORE INTO cases')) {
        return { changes: 1 };
      }
      if (sql.includes('INSERT INTO timeline_events')) {
        events.push({
          id: String(params[0]),
          artifact_id: null,
          title: String(params[2]),
          description: String(params[3]),
          event_time: (params[4] as string | null) ?? null,
          created_at: String(params[5]),
          manual: 1,
        });
        return { changes: 1 };
      }
      if (sql.includes('UPDATE timeline_events')) {
        const row = events.find(
          (item) => item.id === String(params[3]) && item.manual === 1,
        );
        if (!row) return { changes: 0 };
        row.title = String(params[0]);
        row.description = String(params[1]);
        row.event_time = (params[2] as string | null) ?? null;
        return { changes: 1 };
      }
      if (sql.includes('DELETE FROM timeline_events')) {
        const index = events.findIndex(
          (item) => item.id === String(params[0]) && item.manual === 1,
        );
        if (index < 0) return { changes: 0 };
        events.splice(index, 1);
        return { changes: 1 };
      }
      if (sql.includes('INSERT OR IGNORE INTO tags')) {
        const id = String(params[0]);
        const name = String(params[1]);
        if (!tags.some((tag) => tag.id === id)) {
          tags.push({ id, name });
        }
        return { changes: 1 };
      }
      if (sql.includes('INSERT OR IGNORE INTO artifact_tags')) {
        const at = { artifact_id: String(params[0]), tag_id: String(params[1]) };
        if (!artifactTags.some((row) => row.artifact_id === at.artifact_id && row.tag_id === at.tag_id)) {
          artifactTags.push(at);
        }
        return { changes: 1 };
      }
      if (sql.includes('DELETE FROM artifact_tags')) {
        const index = artifactTags.findIndex(
          (row) => row.artifact_id === String(params[0]) && row.tag_id === String(params[1]),
        );
        if (index < 0) return { changes: 0 };
        artifactTags.splice(index, 1);
        return { changes: 1 };
      }
      if (sql.includes('DELETE FROM artifact_fts')) {
        fts = fts.filter((row) => row.artifact_id !== String(params[0]));
        return { changes: 1 };
      }
      if (sql.includes('INSERT INTO artifact_fts')) {
        const artifactId = String(params[1]);
        const artifact = artifacts.find((item) => item.id === artifactId);
        if (artifact) {
          fts.push({
            artifact_id: artifact.id,
            file_name: artifact.file_name,
            text_content: artifact.text_content,
            tags: String(params[0]),
          });
        }
        return { changes: 1 };
      }
      return { changes: 0 };
    },
    getAllAsync: async <T>(sql: string, params = []) => {
      if (sql.includes('FROM artifacts')) {
        return artifacts
          .filter((row) => row.deleted_at === null)
          .map((row) => ({
            id: row.id,
            file_name: row.file_name,
            mime_type: row.mime_type,
            imported_at: row.imported_at,
            capture_time: row.capture_time,
          })) as T[];
      }
      if (sql.includes('FROM timeline_events')) {
        return events
          .filter((row) => row.manual === 1)
          .sort((a, b) => a.created_at.localeCompare(b.created_at)) as T[];
      }
      if (sql.includes('INNER JOIN artifact_tags')) {
        const artifactId = String(params[0]);
        const names = artifactTags
          .filter((row) => row.artifact_id === artifactId)
          .map((row) => tags.find((tag) => tag.id === row.tag_id)?.name)
          .filter((name): name is string => Boolean(name))
          .sort();
        return names.map((name) => ({ name })) as T[];
      }
      if (sql.includes('FROM artifact_fts')) {
        const match = String(params[0]);
        const tokens = Array.from(match.matchAll(/"([^"]+)"\*/g)).map((found) =>
          found[1]!.toLowerCase(),
        );
        return fts
          .filter((row) => {
            const haystack = `${row.file_name} ${row.text_content} ${row.tags}`.toLowerCase();
            return tokens.every((token) => haystack.includes(token));
          })
          .map((row) => ({ artifact_id: row.artifact_id })) as T[];
      }
      return [] as T[];
    },
    getFirstAsync: async <T>(sql: string, params = []) => {
      if (sql.includes('FROM artifacts WHERE id = ?')) {
        const row = artifacts.find(
          (item) => item.id === String(params[0]) && item.deleted_at === null,
        );
        return (row ? { id: row.id } : null) as T | null;
      }
      if (sql.includes('FROM tags WHERE name = ?')) {
        const row = tags.find((tag) => tag.name === String(params[0]));
        return (row ? { id: row.id } : null) as T | null;
      }
      if (sql.includes('FROM timeline_events WHERE id = ?')) {
        const row = events.find(
          (item) => item.id === String(params[0]) && item.manual === 1,
        );
        return (row ?? null) as T | null;
      }
      return null;
    },
    closeAsync: async () => undefined,
  };

  return { db, artifacts, events, tags, artifactTags };
}

describe('SQLite timeline store', () => {
  it('lists artifact events and manual events with tags', async () => {
    const fake = makeTimelineDb();
    const store = new SqliteTimelineStore(fake.db);
    await store.addTag('art_1', 'whatsapp');
    const manual = await store.createManualEvent(
      { title: 'Threat message', description: 'Late night', eventTime: null },
      '2026-12-22T10:00:00.000Z',
    );

    const events = await store.listEvents();

    expect(events).toHaveLength(3);
    expect(events.find((item) => item.id === 'art_1')).toMatchObject({
      title: 'WhatsApp Chat.txt',
      manual: false,
      eventTime: null,
      tags: ['whatsapp'],
    });
    expect(events.find((item) => item.id === 'art_2')).toMatchObject({
      eventTime: '2026-12-19T00:00:00.000Z',
    });
    expect(events.find((item) => item.id === manual.id)).toMatchObject({
      title: 'Threat message',
      description: 'Late night',
      manual: true,
      tags: [],
    });
  });

  it('validates and performs manual event create, update and delete', async () => {
    const fake = makeTimelineDb();
    const store = new SqliteTimelineStore(fake.db);

    await expect(
      store.createManualEvent({ title: '  ', description: '', eventTime: null }),
    ).rejects.toMatchObject({ code: 'validation_failed' });
    await expect(
      store.updateManualEvent('missing', { title: 'X', description: '', eventTime: null }),
    ).rejects.toBeInstanceOf(TimelineError);

    const created = await store.createManualEvent(
      { title: 'First report', description: '', eventTime: '2026-12-20T00:00:00.000Z' },
      '2026-12-20T10:00:00.000Z',
    );
    const updated = await store.updateManualEvent(created.id, {
      title: 'Updated report',
      description: 'More detail',
      eventTime: null,
    });
    expect(updated).toMatchObject({
      id: created.id,
      title: 'Updated report',
      description: 'More detail',
      eventTime: null,
    });

    expect(await store.deleteManualEvent(created.id)).toBe(true);
    expect(await store.deleteManualEvent(created.id)).toBe(false);
  });

  it('adds, filters and removes tags and updates the FTS index', async () => {
    const fake = makeTimelineDb();
    const store = new SqliteTimelineStore(fake.db);

    await expect(store.addTag('art_1', '   ')).rejects.toMatchObject({
      code: 'validation_failed',
    });
    await expect(store.addTag('missing', 'tag')).rejects.toMatchObject({
      code: 'not_found',
    });

    expect(await store.addTag('art_1', 'whatsapp')).toEqual(['whatsapp']);
    expect(await store.addTag('art_1', 'threat')).toEqual(['threat', 'whatsapp']);
    expect(await store.searchArtifactIds('whatsapp')).toEqual(['art_1']);
    expect(await store.searchArtifactIds('report')).toEqual([]);
    expect(await store.searchArtifactIds('   ')).toEqual([]);

    expect(await store.removeTag('art_1', 'threat')).toEqual(['whatsapp']);
    expect(await store.searchArtifactIds('threat')).toEqual([]);
    expect(await store.searchArtifactIds('whatsapp')).toEqual(['art_1']);
  });
});
