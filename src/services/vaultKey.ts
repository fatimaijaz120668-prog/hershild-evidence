import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

export const VAULT_KEY_STORAGE_NAME = 'hershild_vault_key_v1';
const VAULT_KEY_PATTERN = /^[0-9a-f]{64}$/;

export type VaultKeyErrorCode =
  | 'key_store_failed'
  | 'invalid_key'
  | 'key_generation_failed';

export class VaultKeyError extends Error {
  readonly code: VaultKeyErrorCode;

  constructor(code: VaultKeyErrorCode, message: string) {
    super(message);
    this.name = 'VaultKeyError';
    this.code = code;
  }
}

export interface SecureKeyStore {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

export const defaultSecureKeyStore: SecureKeyStore = {
  getItemAsync: (key) => SecureStore.getItemAsync(key),
  setItemAsync: (key, value) => SecureStore.setItemAsync(key, value),
  deleteItemAsync: (key) => SecureStore.deleteItemAsync(key),
};

export function isValidVaultKey(value: string): boolean {
  return VAULT_KEY_PATTERN.test(value);
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

export async function generateVaultKey(): Promise<string> {
  try {
    const bytes = await Crypto.getRandomBytesAsync(32);
    const key = bytesToHex(bytes);
    if (!isValidVaultKey(key)) {
      throw new Error('Generated key has an unexpected shape');
    }
    return key;
  } catch {
    throw new VaultKeyError(
      'key_generation_failed',
      'A secure vault key could not be generated on this device.',
    );
  }
}

/** Loads the 256-bit vault key from Android Keystore-backed secure storage. */
export async function getVaultKey(
  store: SecureKeyStore = defaultSecureKeyStore,
): Promise<string | null> {
  let stored: string | null;
  try {
    stored = await store.getItemAsync(VAULT_KEY_STORAGE_NAME);
  } catch {
    throw new VaultKeyError(
      'key_store_failed',
      'The secure key store could not be read.',
    );
  }
  if (stored === null) {
    return null;
  }
  if (!isValidVaultKey(stored)) {
    throw new VaultKeyError(
      'invalid_key',
      'The stored vault key is not valid. Delete vault data and start again.',
    );
  }
  return stored;
}

export async function setVaultKey(
  key: string,
  store: SecureKeyStore = defaultSecureKeyStore,
): Promise<void> {
  if (!isValidVaultKey(key)) {
    throw new VaultKeyError('invalid_key', 'The vault key must be 64 lowercase hex characters.');
  }
  try {
    await store.setItemAsync(VAULT_KEY_STORAGE_NAME, key);
  } catch {
    throw new VaultKeyError(
      'key_store_failed',
      'The vault key could not be saved to secure storage.',
    );
  }
}

export async function getOrCreateVaultKey(
  store: SecureKeyStore = defaultSecureKeyStore,
  generator: () => Promise<string> = generateVaultKey,
): Promise<string> {
  const existing = await getVaultKey(store);
  if (existing) {
    return existing;
  }
  const generated = await generator();
  await setVaultKey(generated, store);
  return generated;
}

export async function deleteVaultKey(
  store: SecureKeyStore = defaultSecureKeyStore,
): Promise<void> {
  try {
    await store.deleteItemAsync(VAULT_KEY_STORAGE_NAME);
  } catch {
    throw new VaultKeyError(
      'key_store_failed',
      'The vault key could not be deleted from secure storage.',
    );
  }
}
