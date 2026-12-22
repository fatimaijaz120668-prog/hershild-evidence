import type { CaseRecord } from '../schemas/case';
import type { ConsentRecord } from '../schemas/consent';
import type { ArtifactDraft } from '../schemas/intake';
import { useConsentStore } from '../store/consentStore';
import { useIntakeStore } from '../store/intakeStore';
import { openEncryptedVault, type VaultDatabase } from './vaultDatabase';
import { getOrCreateVaultKey, type SecureKeyStore } from './vaultKey';
import { SqliteVaultStore, type VaultStore } from './vaultStore';

let cachedStore: VaultStore | null = null;
let cachedDatabase: VaultDatabase | null = null;
let opening: Promise<VaultStore | null> | null = null;

export interface VaultOpenDeps {
  keyStore?: SecureKeyStore;
  openVault?: typeof openEncryptedVault;
  createStore?: (database: Awaited<ReturnType<typeof openEncryptedVault>>['database']) => VaultStore;
}

/**
 * Returns the encrypted vault store, or null when this build cannot provide
 * SQLCipher (for example Expo Go). In that case callers keep session memory
 * only and never write plaintext secrets.
 */
export async function getVaultStore(deps: VaultOpenDeps = {}): Promise<VaultStore | null> {
  if (cachedStore) {
    return cachedStore;
  }
  if (opening) {
    return opening;
  }
  opening = (async () => {
    try {
      const key = await getOrCreateVaultKey(deps.keyStore);
      const connection = await (deps.openVault ?? openEncryptedVault)(key);
      cachedDatabase = connection.database;
      const store = deps.createStore
        ? deps.createStore(connection.database)
        : new SqliteVaultStore(connection.database);
      cachedStore = store;
      return store;
    } catch {
      return null;
    } finally {
      opening = null;
    }
  })();
  return opening;
}

export function resetVaultForTests(): void {
  cachedStore = null;
  cachedDatabase = null;
  opening = null;
}

/** Returns the open encrypted database, or null when the vault is unavailable. */
export async function getVaultDatabase(
  deps: VaultOpenDeps = {},
): Promise<VaultDatabase | null> {
  await getVaultStore(deps);
  return cachedDatabase;
}

export interface VaultHydrationResult {
  available: boolean;
  consentLoaded: boolean;
  artifactCount: number;
}

/** Restores consent and artifacts from the encrypted vault into the stores. */
export async function hydrateVaultIntoStores(
  store?: VaultStore | null,
): Promise<VaultHydrationResult> {
  const vault = store === undefined ? await getVaultStore() : store;
  if (!vault) {
    return { available: false, consentLoaded: false, artifactCount: 0 };
  }
  const consent = await vault.loadConsent();
  const artifacts = consent ? await vault.listArtifacts() : [];
  const duplicateLinks = consent ? (await vault.listDuplicateLinks?.()) ?? [] : [];
  useConsentStore.getState().hydrateFromVault(consent);
  useIntakeStore.getState().hydrate(artifacts, duplicateLinks);
  return {
    available: true,
    consentLoaded: consent !== null,
    artifactCount: artifacts.length,
  };
}

export async function persistConsentToVault(record: ConsentRecord): Promise<boolean> {
  const vault = await getVaultStore();
  if (!vault) {
    return false;
  }
  try {
    await vault.saveConsent(record);
    return true;
  } catch {
    return false;
  }
}

export async function persistCaseToVault(record: CaseRecord): Promise<boolean> {
  const vault = await getVaultStore();
  if (!vault) {
    return false;
  }
  try {
    await vault.saveCase(record);
    return true;
  } catch {
    return false;
  }
}

export async function persistArtifactToVault(draft: ArtifactDraft): Promise<boolean> {
  const vault = await getVaultStore();
  if (!vault) {
    return false;
  }
  try {
    await vault.saveArtifact(draft);
    return true;
  } catch {
    return false;
  }
}

export async function deleteArtifactFromVault(id: string): Promise<boolean> {
  const vault = await getVaultStore();
  if (!vault) {
    return false;
  }
  try {
    await vault.deleteArtifact(id);
    return true;
  } catch {
    return false;
  }
}

/** Clears the encrypted vault and hydrated stores, returning to onboarding state. */
export async function clearVaultAndStores(store?: VaultStore | null): Promise<boolean> {
  const vault = store === undefined ? await getVaultStore() : store;
  useConsentStore.getState().reset();
  useIntakeStore.getState().clear();
  if (!vault) {
    return false;
  }
  await vault.clearAll();
  return true;
}
