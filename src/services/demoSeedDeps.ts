import type { CaseRecord } from '../schemas/case';
import { saveCaseDraft } from './caseService';

/** Thin indirection so demo seeding can be tested without touching the vault. */
export function caseServiceSaveCaseDraft(
  record: CaseRecord,
): Promise<{ record: CaseRecord | null; persisted: boolean }> {
  return saveCaseDraft(record);
}
