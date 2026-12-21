import { beforeEach, describe, expect, it } from '@jest/globals';

import type { ConsentRecord } from '../schemas/consent';
import type { ArtifactDraft } from '../schemas/intake';
import { openEncryptedVault, type VaultDatabase } from '../services/vaultDatabase';
import type { SecureKeyStore } from '../services/vaultKey';
import type { VaultAuditAction, VaultStore } from '../services/vaultStore';
import {
  clearVaultAndStores,
  getVaultStore,
  hydrateVaultIntoStores,
  resetVaultForTests,
} from '../services/vaultService';
import { useConsentStore } from '../store/consentStore';
import { useIntakeStore } from '../store/intakeStore';

const consent: ConsentRecord = {
  version: '1.0',
  acceptedAt: '2026-12-20T10:00:00.000Z',
  language: 'ur',
  notLegalAdvice: true,
  notPolice: true,
};

function makeDraft(index: number): ArtifactDraft {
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
    sha256: String(index).padStart(64, 'd'),
  };
}

function makeMemoryStore(initialConsent: ConsentRecord | null, initialItems: ArtifactDraft[]) {
  let storedConsent = initialConsent;
  let storedItems = [...initialItems];
  const audit: VaultAuditAction[] = [];
  const store: VaultStore = {
    loadConsent: async () => storedConsent,
    saveConsent: async (record) => {
      storedConsent = record;
      audit.push('consent_saved');
    },
    clearConsent: async () => {
      storedConsent = null;
      audit.push('consent_cleared');
    },
    loadCase: async () => null,
    saveCase: async () => undefined,
    listArtifacts: async () => [...storedItems],
    saveArtifact: async (draft) => {
      storedItems = [...storedItems.filter((item) => item.id !== draft.id), draft];
    },
    deleteArtifact: async (id) => {
      storedItems = storedItems.filter((item) => item.id !== id);
    },
    findArtifactBySha256: async (sha) =>
      storedItems.find((item) => item.sha256 === sha) ?? null,
    appendAudit: async (entry) => {
      audit.push(entry.action);
    },
    listAudit: async () =>
      audit.map((action, index) => ({
        id: `aud_${index}`,
        action,
        entityId: null,
        at: '2026-12-20T10:00:00.000Z',
        detail: null,
      })),
    clearAll: async () => {
      storedConsent = null;
      storedItems = [];
    },
  };
  return { store, audit };
}

describe('vault hydration and lifecycle', () => {
  beforeEach(() => {
    resetVaultForTests();
    useConsentStore.getState().reset();
    useIntakeStore.getState().clear();
  });

  it('hydrates consent and artifacts from the vault into the stores', async () => {
    const { store } = makeMemoryStore(consent, [makeDraft(1), makeDraft(2)]);

    const result = await hydrateVaultIntoStores(store);

    expect(result).toEqual({ available: true, consentLoaded: true, artifactCount: 2 });
    expect(useConsentStore.getState().consent).toEqual(consent);
    expect(useConsentStore.getState().language).toBe('ur');
    expect(useIntakeStore.getState().items).toHaveLength(2);
  });

  it('clears hydrated state when there is no saved consent', async () => {
    useConsentStore.getState().hydrateFromVault(consent);
    useIntakeStore.getState().addItem(makeDraft(9));
    const { store } = makeMemoryStore(null, [makeDraft(1)]);

    const result = await hydrateVaultIntoStores(store);

    expect(result).toEqual({ available: true, consentLoaded: false, artifactCount: 0 });
    expect(useConsentStore.getState().consent).toBeNull();
    expect(useIntakeStore.getState().items).toHaveLength(0);
  });

  it('clears both stores and the vault on delete-all', async () => {
    const { store } = makeMemoryStore(consent, [makeDraft(1)]);
    await hydrateVaultIntoStores(store);

    const cleared = await clearVaultAndStores(store);

    expect(cleared).toBe(true);
    expect(useConsentStore.getState().consent).toBeNull();
    expect(useIntakeStore.getState().items).toHaveLength(0);
    expect(await store.loadConsent()).toBeNull();
  });

  it('fails safely to session memory when the vault cannot open', async () => {
    const brokenKeyStore: SecureKeyStore = {
      getItemAsync: async () => {
        throw new Error('keystore unavailable');
      },
      setItemAsync: async () => undefined,
      deleteItemAsync: async () => undefined,
    };
    expect(await getVaultStore({ keyStore: brokenKeyStore })).toBeNull();
    resetVaultForTests();

    const noCipherOpen: typeof openEncryptedVault = async () => {
      throw new Error('SQLCipher unavailable');
    };
    expect(await getVaultStore({ openVault: noCipherOpen })).toBeNull();
    expect(await hydrateVaultIntoStores(null)).toEqual({
      available: false,
      consentLoaded: false,
      artifactCount: 0,
    });
  });

  it('creates a store when the encrypted connection succeeds', async () => {
    const keyStore: SecureKeyStore = {
      getItemAsync: async () => 'ab'.repeat(32),
      setItemAsync: async () => undefined,
      deleteItemAsync: async () => undefined,
    };
    const fakeDb = {} as VaultDatabase;
    const opened = { database: fakeDb, cipherVersion: '4.7.0', keySource: 'secure_store_keystore' as const, close: async () => undefined };
    const store = makeMemoryStore(consent, []).store;

    const result = await getVaultStore({
      keyStore,
      openVault: async () => opened,
      createStore: () => store,
    });

    expect(result).toBe(store);
    expect(await getVaultStore({ keyStore })).toBe(store);
  });
});
