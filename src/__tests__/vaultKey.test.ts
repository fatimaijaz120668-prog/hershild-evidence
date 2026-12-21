import { describe, expect, it } from '@jest/globals';

import {
  VAULT_KEY_STORAGE_NAME,
  VaultKeyError,
  deleteVaultKey,
  getOrCreateVaultKey,
  getVaultKey,
  isValidVaultKey,
  setVaultKey,
  type SecureKeyStore,
} from '../services/vaultKey';

function makeKeyStore(initial?: string): SecureKeyStore & { values: Map<string, string> } {
  const values = new Map<string, string>();
  if (initial !== undefined) {
    values.set(VAULT_KEY_STORAGE_NAME, initial);
  }
  return {
    values,
    getItemAsync: async (key) => values.get(key) ?? null,
    setItemAsync: async (key, value) => {
      values.set(key, value);
    },
    deleteItemAsync: async (key) => {
      values.delete(key);
    },
  };
}

describe('vault key management', () => {
  it('creates and stores a 64-hex key once, then reuses it', async () => {
    const store = makeKeyStore();
    const generated = 'ab'.repeat(32);

    const first = await getOrCreateVaultKey(store, async () => generated);
    expect(first).toBe(generated);
    expect(store.values.get(VAULT_KEY_STORAGE_NAME)).toBe(generated);

    const second = await getOrCreateVaultKey(store, async () => {
      throw new Error('should not generate again');
    });
    expect(second).toBe(generated);
  });

  it('rejects a malformed stored key and malformed set key', async () => {
    const store = makeKeyStore('not-a-key');
    await expect(getVaultKey(store)).rejects.toMatchObject({
      name: 'VaultKeyError',
      code: 'invalid_key',
    });
    await expect(setVaultKey('short', store)).rejects.toBeInstanceOf(VaultKeyError);
    expect(isValidVaultKey('ab'.repeat(32))).toBe(true);
  });

  it('deletes the stored key and reports a failed secure store', async () => {
    const store = makeKeyStore('cd'.repeat(32));
    await deleteVaultKey(store);
    expect(store.values.has(VAULT_KEY_STORAGE_NAME)).toBe(false);

    const broken: SecureKeyStore = {
      getItemAsync: async () => {
        throw new Error('keystore unavailable');
      },
      setItemAsync: async () => undefined,
      deleteItemAsync: async () => undefined,
    };
    await expect(getVaultKey(broken)).rejects.toMatchObject({ code: 'key_store_failed' });
  });
});
