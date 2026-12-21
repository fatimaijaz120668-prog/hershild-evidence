import {
  caseRecordSchema,
  countAnsweredQuestions,
  type CaseRecord,
} from '../schemas/case';
import { useCaseStore } from '../store/caseStore';
import { getVaultStore, persistCaseToVault } from './vaultService';

/**
 * Loads the saved case from the encrypted vault into the case store. When the
 * vault is unavailable (Expo Go), the in-memory store keeps progress for the
 * current session.
 */
export async function loadCaseIntoStore(): Promise<{
  record: CaseRecord;
  vaultAvailable: boolean;
}> {
  const vault = await getVaultStore();
  if (!vault) {
    return { record: useCaseStore.getState().caseRecord, vaultAvailable: false };
  }
  try {
    const saved = await vault.loadCase();
    if (saved) {
      useCaseStore.getState().hydrate(saved);
    }
    return {
      record: useCaseStore.getState().caseRecord,
      vaultAvailable: true,
    };
  } catch {
    return { record: useCaseStore.getState().caseRecord, vaultAvailable: false };
  }
}

/** Updates the store and (best effort) saves the draft in the vault. */
export async function saveCaseDraft(input: CaseRecord): Promise<{
  record: CaseRecord | null;
  persisted: boolean;
}> {
  const parsed = caseRecordSchema.safeParse(input);
  if (!parsed.success) {
    return { record: null, persisted: false };
  }
  useCaseStore.getState().setCaseRecord(parsed.data);
  if (!parsed.data.name.trim()) {
    return { record: parsed.data, persisted: false };
  }
  const persisted = await persistCaseToVault(parsed.data);
  return { record: parsed.data, persisted };
}

/** Builds a safe record for an interim draft edit. */
export function withDraftUpdates(
  current: CaseRecord,
  updates: Partial<Pick<CaseRecord, 'name' | 'statement' | 'answers'>>,
  now = new Date().toISOString(),
): CaseRecord {
  const next: CaseRecord = {
    ...current,
    ...updates,
    answers: updates.answers ?? current.answers,
    updatedAt: now,
  };
  const parsed = caseRecordSchema.safeParse(next);
  return parsed.success
    ? parsed.data
    : { ...next, name: current.name, statement: current.statement };
}

export { countAnsweredQuestions };
