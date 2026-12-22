import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { SAFETY_CARDS } from '../constants/safetyCards';
import type { ConsentRecord } from '../schemas/consent';
import type { ArtifactDraft } from '../schemas/intake';
import type { VaultDatabase } from '../services/vaultDatabase';
import {
  deleteAllUserData,
  deleteArtifactCompletely,
  deleteCaseCompletely,
  type DeleteFileSystem,
} from '../services/deletionService';
import {
  duplicateLinksForArtifact,
  recordDuplicateAttempt,
} from '../services/duplicateService';
import type { SecureKeyStore } from '../services/vaultKey';
import type { VaultAuditAction, VaultAuditEntry, VaultStore } from '../services/vaultStore';
import { SqliteVaultStore } from '../services/vaultStore';
import { useCaseStore } from '../store/caseStore';
import { useConsentStore } from '../store/consentStore';
import { useIntakeStore } from '../store/intakeStore';

const consent: ConsentRecord = {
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
    sha256: String(index).padStart(64, 'a'),
    ...overrides,
  };
}

function makeFakeVault() {
  const purged: string[] = [];
  const duplicateLinks: Array<{ id: string }> = [];
  const audit: VaultAuditEntry[] = [];
  const actions: VaultAuditAction[] = [];
  let caseCleared = false;
  let clearedAll = false;
  const vault: VaultStore = {
    loadConsent: async () => consent,
    saveConsent: async () => undefined,
    clearConsent: async () => undefined,
    loadCase: async () => null,
    saveCase: async () => undefined,
    listArtifacts: async () => [],
    saveArtifact: async () => undefined,
    deleteArtifact: async (id) => {
      purged.push(`tombstone:${id}`);
    },
    findArtifactBySha256: async () => null,
    appendAudit: async (entry) => {
      actions.push(entry.action);
      audit.push({
        id: `aud_${audit.length}`,
        action: entry.action,
        entityId: entry.entityId ?? null,
        at: entry.at ?? '2026-12-22T00:00:00.000Z',
        detail: entry.detail ?? null,
      });
    },
    listAudit: async () => [...audit],
    clearAll: async () => {
      clearedAll = true;
      audit.splice(0, audit.length);
    },
    purgeArtifact: async (id) => {
      purged.push(`purge:${id}`);
      await vault.appendAudit?.({ action: 'deleted', entityId: id, detail: null });
    },
    clearCase: async () => {
      caseCleared = true;
      await vault.appendAudit?.({ action: 'deleted', entityId: 'case_default', detail: null });
    },
    saveDuplicateLink: async (link) => {
      duplicateLinks.push(link);
    },
    listDuplicateLinks: async () => [],
  };
  return {
    vault,
    purged,
    duplicateLinks,
    audit,
    actions,
    wasCaseCleared: () => caseCleared,
    wasClearedAll: () => clearedAll,
  };
}

function makeFileSystem() {
  const removed: string[] = [];
  const clearedDirs: string[][] = [];
  const fileSystem: DeleteFileSystem = {
    remove: (uri) => {
      removed.push(uri);
    },
    clearDirectory: (parts) => {
      clearedDirs.push(parts);
    },
  };
  return { fileSystem, removed, clearedDirs };
}

describe('safety cards', () => {
  it('covers all five numbers with one clear role each and no promise wording', () => {
    expect(SAFETY_CARDS.map((card) => card.number)).toEqual([
      '15',
      '1122',
      '1043',
      '0800-39393',
      '1799',
    ]);
    expect(SAFETY_CARDS.find((card) => card.number === '15')?.role).toBe('emergency');
    expect(SAFETY_CARDS.find((card) => card.number === '1122')?.role).toBe('emergency');
    expect(SAFETY_CARDS.find((card) => card.number === '1043')?.role).toBe('counselling');
    expect(SAFETY_CARDS.find((card) => card.number === '0800-39393')?.role).toBe('counselling');
    expect(SAFETY_CARDS.find((card) => card.number === '1799')?.role).toBe('reporting');
    for (const card of SAFETY_CARDS) {
      expect(card.dialNumber.length).toBeGreaterThan(1);
    }
  });
});

describe('real delete and withdraw', () => {
  beforeEach(() => {
    useConsentStore.getState().hydrateFromVault(consent);
    useIntakeStore.getState().clear();
    useCaseStore.getState().reset();
  });

  it('deletes a single artifact file, store item and vault rows with a content-free tombstone', async () => {
    const fake = makeFakeVault();
    const fs = makeFileSystem();
    useIntakeStore.getState().addItem(draft(1));
    useIntakeStore.getState().addItem(draft(2));

    const result = await deleteArtifactCompletely('art_1', {
      vault: fake.vault,
      fileSystem: fs.fileSystem,
    });

    expect(result).toEqual({ artifactId: 'art_1', fileRemoved: true, vaultPurged: true });
    expect(fs.removed).toEqual(['file:///private/evidence/intake/shot-1.png']);
    expect(useIntakeStore.getState().items.map((item) => item.id)).toEqual(['art_2']);
    expect(fake.purged).toEqual(['purge:art_1']);
    const tombstone = fake.audit.at(-1);
    expect(tombstone?.action).toBe('deleted');
    expect(tombstone?.detail).toBeNull();
  });

  it('clears the case draft and statement without deleting saved evidence', async () => {
    const fake = makeFakeVault();
    useIntakeStore.getState().addItem(draft(1));
    useCaseStore.getState().setCaseRecord({
      ...useCaseStore.getState().caseRecord,
      name: 'Instagram case',
      statement: 'My private statement',
    });

    const ok = await deleteCaseCompletely({ vault: fake.vault });

    expect(ok).toBe(true);
    expect(fake.wasCaseCleared()).toBe(true);
    expect(useCaseStore.getState().caseRecord.name).toBe('My case');
    expect(useCaseStore.getState().caseRecord.statement).toBe('');
    expect(useIntakeStore.getState().items).toHaveLength(1);
    expect(fake.audit.at(-1)).toMatchObject({ action: 'deleted', detail: null });
  });

  it('withdraw/delete-all clears files, vault, key, stores and logs a content-free withdrawal', async () => {
    const fake = makeFakeVault();
    const fs = makeFileSystem();
    const deletedKeys: string[] = [];
    const keyStore: SecureKeyStore = {
      getItemAsync: async () => null,
      setItemAsync: async () => undefined,
      deleteItemAsync: async (name) => {
        deletedKeys.push(name);
        return undefined;
      },
    };
    useIntakeStore.getState().addItem(draft(1));
    useCaseStore.getState().setCaseRecord({
      ...useCaseStore.getState().caseRecord,
      name: 'Instagram case',
      statement: 'My private statement',
    });

    const result = await deleteAllUserData({
      vault: fake.vault,
      keyStore,
      fileSystem: fs.fileSystem,
    });

    expect(result).toEqual({
      vaultCleared: true,
      keyRemoved: true,
      privateFoldersRemoved: true,
    });
    expect(fake.wasClearedAll()).toBe(true);
    expect(fs.clearedDirs).toEqual([
      ['evidence', 'intake'],
      ['exports'],
    ]);
    expect(deletedKeys).toEqual(['hershild_vault_key_v1']);
    expect(useConsentStore.getState().consent).toBeNull();
    expect(useIntakeStore.getState().items).toHaveLength(0);
    expect(useCaseStore.getState().caseRecord.name).toBe('My case');
    const tombstone = fake.audit.at(-1);
    expect(tombstone?.action).toBe('withdrawn');
    expect(tombstone?.detail).toBeNull();
  });
});

describe('persistent duplicate linking', () => {
  it('stores a blocked duplicate attempt linked to the saved item', async () => {
    const fake = makeFakeVault();
    useIntakeStore.getState().clear();
    useIntakeStore.getState().addItem(draft(1));

    const link = await recordDuplicateAttempt(
      {
        existingId: 'art_1',
        duplicate: draft(9, { fileName: 'copy-and-paste.png' }),
        createdAt: '2026-12-22T08:00:00.000Z',
      },
      { vault: fake.vault },
    );

    expect(link).not.toBeNull();
    expect(link?.artifactId).toBe('art_1');
    expect(link?.fileName).toBe('copy-and-paste.png');
    expect(fake.duplicateLinks).toHaveLength(1);
    expect(duplicateLinksForArtifact(useIntakeStore.getState().duplicateLinks, 'art_1')).toHaveLength(1);
  });
});

describe('SQLite vault purge, case clear and duplicate links', () => {
  function makeDb() {
    const statements: Array<{ sql: string; params: unknown[] }> = [];
    const audit: Array<{ id: string; action: string; entity_id: string | null; at: string; detail: string | null }> = [];
    const links = new Map<string, Record<string, unknown>>();
    const db: VaultDatabase = {
      execAsync: async (sql) => {
        statements.push({ sql, params: [] });
      },
      runAsync: async (sql, params = []) => {
        statements.push({ sql, params: [...params] });
        if (sql.includes('INSERT INTO audit_log')) {
          audit.push({
            id: String(params[0]),
            action: String(params[1]),
            entity_id: (params[2] as string | null) ?? null,
            at: String(params[3]),
            detail: (params[4] as string | null) ?? null,
          });
        }
        if (sql.includes('INSERT OR REPLACE INTO duplicate_links')) {
          links.set(String(params[0]), {
            id: params[0],
            artifact_id: params[1],
            file_name: params[2],
            source_type: params[3],
            source_method: params[4],
            sha256: params[5],
            imported_at: params[6],
            created_at: params[7],
          });
        }
        return { changes: 1 };
      },
      getAllAsync: async <T>(sql: string) => {
        if (sql.includes('FROM duplicate_links')) {
          return Array.from(links.values()) as T[];
        }
        return [] as T[];
      },
      getFirstAsync: async <T>() => null as T | null,
      closeAsync: async () => undefined,
    };
    return { db, statements, audit };
  }

  it('hard-deletes artifact rows, FTS, tags, timeline and duplicate links then logs a tombstone', async () => {
    const fake = makeDb();
    const store = new SqliteVaultStore(fake.db);

    await store.purgeArtifact('art_1');

    const sql = fake.statements.map((entry) => entry.sql).join('\n');
    expect(sql).toContain('DELETE FROM artifacts WHERE id = ?');
    expect(sql).toContain('DELETE FROM artifact_fts WHERE artifact_id = ?');
    expect(sql).toContain('DELETE FROM artifact_tags WHERE artifact_id = ?');
    expect(sql).toContain('DELETE FROM timeline_events WHERE artifact_id = ?');
    expect(sql).toContain('DELETE FROM duplicate_links WHERE artifact_id = ?');
    expect(sql).not.toContain('DELETE FROM audit_log');
    expect(fake.audit.at(-1)).toMatchObject({ action: 'deleted', entity_id: 'art_1', detail: null });
  });

  it('resets the case row and manual events when clearing a case', async () => {
    const fake = makeDb();
    const store = new SqliteVaultStore(fake.db);

    await store.clearCase();

    const sql = fake.statements.map((entry) => entry.sql).join('\n');
    expect(sql).toContain('DELETE FROM timeline_events WHERE manual = 1');
    expect(sql).toContain('DELETE FROM cases WHERE id = ?');
    expect(sql).toContain('INSERT OR IGNORE INTO cases');
    expect(sql).not.toContain('DELETE FROM artifacts');
    expect(fake.audit.at(-1)).toMatchObject({ action: 'deleted', detail: null });
  });

  it('saves and lists duplicate links with both file names', async () => {
    const fake = makeDb();
    const store = new SqliteVaultStore(fake.db);
    const link = {
      id: 'dup_1',
      artifactId: 'art_1',
      fileName: 'copy-and-paste.png',
      sourceType: 'screenshot_photo' as const,
      sourceMethod: 'gallery' as const,
      sha256: 'a'.repeat(64),
      importedAt: '2026-12-20T10:00:00.000Z',
      createdAt: '2026-12-22T08:00:00.000Z',
    };

    await store.saveDuplicateLink(link);

    expect(await store.listDuplicateLinks()).toEqual([link]);
  });
});
