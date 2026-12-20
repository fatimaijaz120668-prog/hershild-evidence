import { create } from 'zustand';

import {
  artifactDraftSchema,
  MAX_INTAKE_FILES,
  type ArtifactDraft,
} from '../schemas/intake';

export type AddIntakeItemResult =
  | { ok: true; item: ArtifactDraft }
  | { ok: false; code: 'invalid_draft' | 'duplicate_id' | 'too_many_files' };

export interface IntakeState {
  items: ArtifactDraft[];
  addItem: (draft: ArtifactDraft) => AddIntakeItemResult;
  removeItem: (id: string) => ArtifactDraft | null;
  clear: () => void;
}

const initialState = {
  items: [] as ArtifactDraft[],
};

export const useIntakeStore = create<IntakeState>((set, get) => ({
  ...initialState,
  addItem: (draft) => {
    const parsed = artifactDraftSchema.safeParse(draft);
    if (!parsed.success) {
      return { ok: false, code: 'invalid_draft' };
    }
    const currentItems = get().items;
    if (currentItems.some((item) => item.id === parsed.data.id)) {
      return { ok: false, code: 'duplicate_id' };
    }
    if (currentItems.length >= MAX_INTAKE_FILES) {
      return { ok: false, code: 'too_many_files' };
    }
    set({ items: [...currentItems, parsed.data] });
    return { ok: true, item: parsed.data };
  },
  removeItem: (id) => {
    const removed = get().items.find((item) => item.id === id) ?? null;
    if (!removed) {
      return null;
    }
    set({ items: get().items.filter((item) => item.id !== id) });
    return removed;
  },
  clear: () => set(initialState),
}));
