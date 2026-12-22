import { create } from 'zustand';

import type { DuplicateLink } from '../schemas/duplicate';
import {
  artifactDraftSchema,
  MAX_INTAKE_FILES,
  type ArtifactDraft,
} from '../schemas/intake';

export type AddIntakeItemResult =
  | { ok: true; item: ArtifactDraft }
  | {
      ok: false;
      code: 'invalid_draft' | 'duplicate_id' | 'duplicate_digest' | 'too_many_files';
      existingId?: string;
    };

export interface IntakeState {
  items: ArtifactDraft[];
  duplicateLinks: DuplicateLink[];
  addItem: (draft: ArtifactDraft) => AddIntakeItemResult;
  updateItem: (id: string, patch: Partial<ArtifactDraft>) => ArtifactDraft | null;
  removeItem: (id: string) => ArtifactDraft | null;
  findBySha256: (sha256: string) => ArtifactDraft | null;
  addDuplicateLink: (link: DuplicateLink) => void;
  hydrate: (items: ArtifactDraft[], duplicateLinks?: DuplicateLink[]) => void;
  clear: () => void;
}

const initialState = {
  items: [] as ArtifactDraft[],
  duplicateLinks: [] as DuplicateLink[],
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
    const duplicate = currentItems.find(
      (item) => item.sha256 === parsed.data.sha256,
    );
    if (duplicate) {
      return { ok: false, code: 'duplicate_digest', existingId: duplicate.id };
    }
    if (currentItems.length >= MAX_INTAKE_FILES) {
      return { ok: false, code: 'too_many_files' };
    }
    set({ items: [...currentItems, parsed.data] });
    return { ok: true, item: parsed.data };
  },
  updateItem: (id, patch) => {
    const current = get().items.find((item) => item.id === id);
    if (!current) {
      return null;
    }
    const parsed = artifactDraftSchema.safeParse({ ...current, ...patch, id: current.id });
    if (!parsed.success) {
      return null;
    }
    set({
      items: get().items.map((item) => (item.id === id ? parsed.data : item)),
    });
    return parsed.data;
  },
  removeItem: (id) => {
    const removed = get().items.find((item) => item.id === id) ?? null;
    if (!removed) {
      return null;
    }
    set({ items: get().items.filter((item) => item.id !== id) });
    return removed;
  },
  findBySha256: (sha256) =>
    get().items.find((item) => item.sha256 === sha256) ?? null,
  addDuplicateLink: (link) => {
    if (get().duplicateLinks.some((entry) => entry.id === link.id)) {
      return;
    }
    set({ duplicateLinks: [...get().duplicateLinks, link] });
  },
  hydrate: (items, duplicateLinks = []) => {
    const valid: ArtifactDraft[] = [];
    const seenIds = new Set<string>();
    const seenDigests = new Set<string>();
    for (const item of items) {
      const parsed = artifactDraftSchema.safeParse(item);
      if (!parsed.success || valid.length >= MAX_INTAKE_FILES) {
        continue;
      }
      if (seenIds.has(parsed.data.id) || seenDigests.has(parsed.data.sha256)) {
        continue;
      }
      seenIds.add(parsed.data.id);
      seenDigests.add(parsed.data.sha256);
      valid.push(parsed.data);
    }
    const validLinks = duplicateLinks.filter(
      (link) => seenIds.has(link.artifactId) || valid.some((item) => item.id === link.artifactId),
    );
    set({ items: valid, duplicateLinks: validLinks });
  },
  clear: () => set(initialState),
}));
