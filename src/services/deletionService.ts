import { Directory, File, Paths } from 'expo-file-system';

import { useCaseStore } from '../store/caseStore';
import { useConsentStore } from '../store/consentStore';
import { useIntakeStore } from '../store/intakeStore';
import { deleteVaultKey, type SecureKeyStore } from './vaultKey';
import { getVaultStore, resetVaultForTests } from './vaultService';
import type { VaultStore } from './vaultStore';

export interface DeleteFileSystem {
  remove(uri: string): void;
  clearDirectory(parts: string[]): void;
}

function defaultRemove(uri: string): void {
  try {
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Removing a private copy is best-effort and never blocks the tombstone.
  }
}

function defaultClearDirectory(parts: string[]): void {
  try {
    const directory = new Directory(Paths.document, ...parts);
    if (directory.exists) {
      directory.delete();
    }
  } catch {
    // Clearing private folders is best-effort; DB rows and keys are still removed.
  }
}

export const defaultDeleteFileSystem: DeleteFileSystem = {
  remove: defaultRemove,
  clearDirectory: defaultClearDirectory,
};

export interface DeleteArtifactDeps {
  vault?: VaultStore | null;
  fileSystem?: DeleteFileSystem;
}

export interface DeleteArtifactResult {
  artifactId: string;
  fileRemoved: boolean;
  vaultPurged: boolean;
}

/**
 * Permanently deletes one artifact: its private copy, DB row, FTS entry,
 * tags, timeline links, duplicate links and a content-free audit tombstone.
 */
export async function deleteArtifactCompletely(
  artifactId: string,
  deps: DeleteArtifactDeps = {},
): Promise<DeleteArtifactResult> {
  const fileSystem = deps.fileSystem ?? defaultDeleteFileSystem;
  const store = useIntakeStore.getState();
  const item = store.items.find((entry) => entry.id === artifactId) ?? null;
  if (item) {
    fileSystem.remove(item.localUri);
    store.removeItem(artifactId);
  }
  let vaultPurged = false;
  if (!deps.vault && !item) {
    return { artifactId, fileRemoved: false, vaultPurged: false };
  }
  let vault: VaultStore | null = deps.vault ?? null;
  if (!vault) {
    vault = await getVaultStore();
  }
  if (vault) {
    try {
      if (vault.purgeArtifact) {
        await vault.purgeArtifact(artifactId);
      } else {
        await vault.deleteArtifact(artifactId);
      }
      vaultPurged = true;
    } catch {
      vaultPurged = false;
    }
  }
  return { artifactId, fileRemoved: item !== null, vaultPurged };
}

export interface DeleteCaseDeps {
  vault?: VaultStore | null;
}

/** Deletes the case draft and statement; saved evidence items stay. */
export async function deleteCaseCompletely(deps: DeleteCaseDeps = {}): Promise<boolean> {
  const vault = deps.vault === undefined ? await getVaultStore() : deps.vault;
  useCaseStore.getState().reset();
  if (!vault) {
    return false;
  }
  try {
    if (vault.clearCase) {
      await vault.clearCase();
    } else {
      await vault.saveCase({
        ...useCaseStore.getState().caseRecord,
        name: 'My case',
        statement: '',
      });
      await vault.appendAudit({ action: 'deleted', entityId: 'case_default', detail: null });
    }
    return true;
  } catch {
    return false;
  }
}

export interface DeleteAllDeps {
  vault?: VaultStore | null;
  keyStore?: SecureKeyStore;
  fileSystem?: DeleteFileSystem;
}

export interface DeleteAllResult {
  vaultCleared: boolean;
  keyRemoved: boolean;
  privateFoldersRemoved: boolean;
}

/**
 * Withdraw and delete everything: private intake files, exports, vault tables,
 * Keystore-backed vault key, consent and memory stores. Returns the app to the
 * onboarding state with no content-bearing record left behind.
 */
export async function deleteAllUserData(deps: DeleteAllDeps = {}): Promise<DeleteAllResult> {
  const fileSystem = deps.fileSystem ?? defaultDeleteFileSystem;
  const vault = deps.vault === undefined ? await getVaultStore() : deps.vault;

  let vaultCleared = false;
  if (vault) {
    try {
      await vault.clearAll();
      await vault.appendAudit({ action: 'withdrawn', entityId: null, detail: null });
      vaultCleared = true;
    } catch {
      vaultCleared = false;
    }
  }

  let keyRemoved = false;
  try {
    await deleteVaultKey(deps.keyStore);
    keyRemoved = true;
  } catch {
    keyRemoved = false;
  }

  let privateFoldersRemoved = false;
  try {
    fileSystem.clearDirectory(['evidence', 'intake']);
    fileSystem.clearDirectory(['exports']);
    privateFoldersRemoved = true;
  } catch {
    privateFoldersRemoved = false;
  }

  useConsentStore.getState().reset();
  useIntakeStore.getState().clear();
  useCaseStore.getState().reset();
  resetVaultForTests();

  return { vaultCleared, keyRemoved, privateFoldersRemoved };
}
