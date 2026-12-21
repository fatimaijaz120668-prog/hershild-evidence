import { create } from 'zustand';

import {
  caseRecordSchema,
  createDefaultCaseRecord,
  type CaseRecord,
} from '../schemas/case';

export interface CaseState {
  caseRecord: CaseRecord;
  setCaseRecord: (record: CaseRecord) => CaseRecord | null;
  hydrate: (record: CaseRecord | null) => void;
  reset: () => void;
}

export const useCaseStore = create<CaseState>((set) => ({
  caseRecord: createDefaultCaseRecord(),
  setCaseRecord: (record) => {
    const parsed = caseRecordSchema.safeParse(record);
    if (!parsed.success) {
      return null;
    }
    set({ caseRecord: parsed.data });
    return parsed.data;
  },
  hydrate: (record) => {
    const parsed = record ? caseRecordSchema.safeParse(record) : null;
    set({ caseRecord: parsed?.success ? parsed.data : createDefaultCaseRecord() });
  },
  reset: () => set({ caseRecord: createDefaultCaseRecord() }),
}));
