import type { SQLiteBindValue, SQLiteDatabase } from 'expo-sqlite';

import { isValidVaultKey } from './vaultKey';
import { DEFAULT_CASE_ID, VAULT_SCHEMA_STATEMENTS } from './vaultSchema';

export type VaultErrorCode =
  | 'invalid_key'
  | 'encryption_unavailable'
  | 'open_failed'
  | 'validation_failed';

export class VaultError extends Error {
  readonly code: VaultErrorCode;

  constructor(code: VaultErrorCode, message: string) {
    super(message);
    this.name = 'VaultError';
    this.code = code;
  }
}

export interface VaultDatabase {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params?: SQLiteBindValue[]): Promise<{ changes: number }>;
  getAllAsync<T>(source: string, params?: SQLiteBindValue[]): Promise<T[]>;
  getFirstAsync<T>(source: string, params?: SQLiteBindValue[]): Promise<T | null>;
  closeAsync(): Promise<void>;
}

export interface OpenEncryptedVaultOptions {
  name?: string;
  openDatabase?: (name: string) => Promise<VaultDatabase>;
}

export interface EncryptedVaultConnection {
  database: VaultDatabase;
  cipherVersion: string;
  keySource: 'secure_store_keystore';
  close(): Promise<void>;
}

export const VAULT_DATABASE_NAME = 'hershild-vault.db';

async function defaultOpenDatabase(name: string): Promise<VaultDatabase> {
  const { openDatabaseAsync } = await import('expo-sqlite');
  const db: SQLiteDatabase = await openDatabaseAsync(name);
  return {
    execAsync: (source) => db.execAsync(source),
    runAsync: async (source, params = []) => {
      const result = await db.runAsync(source, params);
      return { changes: result.changes };
    },
    getAllAsync: <T>(source: string, params: SQLiteBindValue[] = []) =>
      db.getAllAsync<T>(source, params),
    getFirstAsync: <T>(source: string, params: SQLiteBindValue[] = []) =>
      db.getFirstAsync<T>(source, params),
    closeAsync: () => db.closeAsync(),
  };
}

export async function applyVaultSchema(database: VaultDatabase): Promise<void> {
  for (const statement of VAULT_SCHEMA_STATEMENTS) {
    await database.execAsync(statement);
  }
  const artifactColumns = await database.getAllAsync<{ name: string }>(
    'PRAGMA table_info(artifacts)',
  );
  if (!artifactColumns.some((column) => column.name === 'parser_summary')) {
    await database.runAsync('ALTER TABLE artifacts ADD COLUMN parser_summary TEXT');
  }
  if (!artifactColumns.some((column) => column.name === 'description')) {
    await database.runAsync('ALTER TABLE artifacts ADD COLUMN description TEXT');
  }
  if (!artifactColumns.some((column) => column.name === 'redaction_boxes')) {
    await database.runAsync('ALTER TABLE artifacts ADD COLUMN redaction_boxes TEXT');
  }
  const caseColumns = await database.getAllAsync<{ name: string }>(
    'PRAGMA table_info(cases)',
  );
  if (!caseColumns.some((column) => column.name === 'form_data')) {
    await database.runAsync('ALTER TABLE cases ADD COLUMN form_data TEXT');
  }
  await database.runAsync(
    `INSERT OR IGNORE INTO cases (id, name, statement, created_at, updated_at)
     VALUES (?, ?, '', ?, ?)`,
    [DEFAULT_CASE_ID, 'My case', new Date().toISOString(), new Date().toISOString()],
  );
}

/**
 * Opens the SQLCipher database, keys it immediately, and refuses to continue
 * unless SQLCipher is actually active (prevents silent plaintext writes in
 * Expo Go or builds without useSQLCipher).
 */
export async function openEncryptedVault(
  key: string,
  options: OpenEncryptedVaultOptions = {},
): Promise<EncryptedVaultConnection> {
  if (!isValidVaultKey(key)) {
    throw new VaultError(
      'invalid_key',
      'The vault key must be 64 lowercase hex characters.',
    );
  }

  const opener = options.openDatabase ?? defaultOpenDatabase;
  let database: VaultDatabase | null = null;
  try {
    database = await opener(options.name ?? VAULT_DATABASE_NAME);
    // PRAGMA assignments do not accept bound parameters; key is validated hex.
    await database.execAsync(`PRAGMA key = '${key}';`);
    await database.execAsync('PRAGMA foreign_keys = ON;');

    const cipher = await database.getFirstAsync<{ cipher_version?: string }>(
      'PRAGMA cipher_version;',
    );
    const cipherVersion = cipher?.cipher_version?.trim() ?? '';
    if (!cipherVersion) {
      throw new VaultError(
        'encryption_unavailable',
        'SQLCipher is not enabled in this build. Use a development build with useSQLCipher.',
      );
    }

    await applyVaultSchema(database);
    const connection = database;
    return {
      database: connection,
      cipherVersion,
      keySource: 'secure_store_keystore',
      close: () => connection.closeAsync(),
    };
  } catch (caught) {
    if (database) {
      try {
        await database.closeAsync();
      } catch {
        // Closing a failed connection is best-effort.
      }
    }
    if (caught instanceof VaultError) {
      throw caught;
    }
    throw new VaultError('open_failed', 'The encrypted vault could not be opened.');
  }
}
