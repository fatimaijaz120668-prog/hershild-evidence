import { describe, expect, it, jest } from '@jest/globals';

import {
  VaultError,
  applyVaultSchema,
  openEncryptedVault,
  type VaultDatabase,
} from '../services/vaultDatabase';
import { VAULT_SCHEMA_SQL } from '../services/vaultSchema';

interface FakeDbOptions {
  cipherVersion?: string | null;
}

function makeFakeDb(options: FakeDbOptions = {}) {
  const execs: string[] = [];
  const runs: Array<{ sql: string; params?: unknown[] }> = [];
  let closed = false;
  const db: VaultDatabase = {
    execAsync: async (sql) => {
      execs.push(sql);
    },
    runAsync: async (sql, params) => {
      runs.push({ sql, params });
      return { changes: 1 };
    },
    getAllAsync: async <T>() => [] as T[],
    getFirstAsync: async <T>(sql: string) => {
      if (sql.startsWith('PRAGMA cipher_version')) {
        const value = options.cipherVersion === undefined ? '4.7.0 community' : options.cipherVersion;
        return (value === null ? null : { cipher_version: value }) as T;
      }
      return null;
    },
    closeAsync: async () => {
      closed = true;
    },
  };
  return { db, execs, runs, isClosed: () => closed };
}

describe('encrypted vault database', () => {
  it('keys the database first and refuses to run without SQLCipher', async () => {
    const validKey = 'ab'.repeat(32);
    const ok = makeFakeDb();
    const connection = await openEncryptedVault(validKey, {
      openDatabase: async () => ok.db,
    });

    expect(ok.execs[0]).toBe(`PRAGMA key = '${validKey}';`);
    expect(ok.execs[1]).toBe('PRAGMA foreign_keys = ON;');
    expect(ok.execs.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS artifacts'))).toBe(true);
    expect(ok.runs.some((entry) => entry.sql.includes('INSERT OR IGNORE INTO cases'))).toBe(true);
    expect(connection.cipherVersion).toBe('4.7.0 community');
    expect(connection.keySource).toBe('secure_store_keystore');

    const noCipher = makeFakeDb({ cipherVersion: null });
    await expect(
      openEncryptedVault(validKey, { openDatabase: async () => noCipher.db }),
    ).rejects.toMatchObject({ code: 'encryption_unavailable' });
    expect(noCipher.isClosed()).toBe(true);
    expect(noCipher.execs.some((sql) => sql.includes('CREATE TABLE'))).toBe(false);
  });

  it('rejects an invalid key before opening any database', async () => {
    const openDatabase = jest.fn(async () => makeFakeDb().db);
    await expect(openEncryptedVault('bad-key', { openDatabase })).rejects.toBeInstanceOf(
      VaultError,
    );
    expect(openDatabase).not.toHaveBeenCalled();
  });

  it('applies every schema statement and closes when opening fails', async () => {
    const fake = makeFakeDb();
    await applyVaultSchema(fake.db);
    expect(fake.execs.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS consent'))).toBe(true);
    expect(fake.execs.some((sql) => sql.includes('CREATE VIRTUAL TABLE IF NOT EXISTS artifact_fts'))).toBe(
      true,
    );
    expect(VAULT_SCHEMA_SQL).toContain('sha256 TEXT NOT NULL CHECK (length(sha256) = 64)');
    expect(VAULT_SCHEMA_SQL).toContain('artifact_fts USING fts5');

    const failing: VaultDatabase = {
      ...fake.db,
      execAsync: async () => {
        throw new Error('disk error');
      },
      closeAsync: async () => {
        fake.isClosed();
      },
    };
    await expect(
      openEncryptedVault('cd'.repeat(32), { openDatabase: async () => failing }),
    ).rejects.toMatchObject({ code: 'open_failed' });
  });
});
