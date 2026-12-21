import { beforeEach, describe, expect, it } from '@jest/globals';

import { MAX_INTAKE_FILES, type ArtifactDraft } from '../schemas/intake';
import { useIntakeStore } from '../store/intakeStore';

function makeDraft(index: number): ArtifactDraft {
  return {
    id: `art_${index}`,
    sourceType: 'screenshot_photo',
    sourceMethod: 'gallery',
    fileName: `shot-${index}.png`,
    mimeType: 'image/png',
    sizeBytes: 1024 + index,
    localUri: `file:///private/evidence/intake/shot-${index}.png`,
    importedAt: '2026-12-20T10:00:00.000Z',
    status: 'ready',
    sha256: String(index).padStart(64, 'b'),
  };
}

describe('intake store', () => {
  beforeEach(() => {
    useIntakeStore.getState().clear();
  });

  it('adds, removes and clears valid drafts', () => {
    const first = useIntakeStore.getState().addItem(makeDraft(1));
    expect(first.ok).toBe(true);
    expect(useIntakeStore.getState().items).toHaveLength(1);

    const removed = useIntakeStore.getState().removeItem('art_1');
    expect(removed?.id).toBe('art_1');
    expect(useIntakeStore.getState().items).toHaveLength(0);

    useIntakeStore.getState().addItem(makeDraft(2));
    useIntakeStore.getState().clear();
    expect(useIntakeStore.getState().items).toHaveLength(0);
  });

  it('rejects duplicate ids and invalid drafts', () => {
    expect(useIntakeStore.getState().addItem(makeDraft(1)).ok).toBe(true);
    const duplicate = useIntakeStore.getState().addItem(makeDraft(1));
    expect(duplicate).toEqual({ ok: false, code: 'duplicate_id' });

    const invalid = useIntakeStore.getState().addItem({
      ...makeDraft(2),
      sizeBytes: 0,
    });
    expect(invalid).toEqual({ ok: false, code: 'invalid_draft' });
    expect(useIntakeStore.getState().items).toHaveLength(1);
  });

  it('blocks a duplicate digest but allows different bytes with the same filename', () => {
    expect(useIntakeStore.getState().addItem(makeDraft(1)).ok).toBe(true);
    const duplicateDigest = useIntakeStore.getState().addItem({
      ...makeDraft(2),
      fileName: 'other-name.png',
      sha256: String(1).padStart(64, 'b'),
    });
    expect(duplicateDigest).toEqual({
      ok: false,
      code: 'duplicate_digest',
      existingId: 'art_1',
    });
    expect(useIntakeStore.getState().findBySha256(String(1).padStart(64, 'b'))?.id).toBe('art_1');

    const sameNameDifferentBytes = useIntakeStore.getState().addItem({
      ...makeDraft(3),
      fileName: 'shot-1.png',
    });
    expect(sameNameDifferentBytes.ok).toBe(true);
    expect(useIntakeStore.getState().items).toHaveLength(2);
  });

  it('enforces the 10-file limit in the store', () => {
    for (let index = 1; index <= MAX_INTAKE_FILES; index += 1) {
      expect(useIntakeStore.getState().addItem(makeDraft(index)).ok).toBe(true);
    }
    const eleventh = useIntakeStore.getState().addItem(makeDraft(11));
    expect(eleventh).toEqual({ ok: false, code: 'too_many_files' });
    expect(useIntakeStore.getState().items).toHaveLength(MAX_INTAKE_FILES);
  });
});
