import { beforeEach, describe, expect, it } from '@jest/globals';

import type { ArtifactDraft } from '../schemas/intake';
import { SessionTimelineStore } from '../services/sessionTimelineStore';
import {
  addArtifactTag,
  loadTimeline,
  removeArtifactTag,
  saveManualEvent,
} from '../services/timelineService';

function draft(index: number, fileName = `shot-${index}.png`): ArtifactDraft {
  return {
    id: `art_${index}`,
    sourceType: 'screenshot_photo',
    sourceMethod: 'gallery',
    fileName,
    mimeType: 'image/png',
    sizeBytes: 2048,
    localUri: `file:///private/evidence/intake/${fileName}`,
    importedAt: `2026-12-2${index}T10:00:00.000Z`,
    status: 'ready',
    sha256: String(index).padStart(64, 'a'),
  };
}

describe('timeline service', () => {
  let store: SessionTimelineStore;

  beforeEach(() => {
    store = new SessionTimelineStore([
      draft(1, 'chat.txt'),
      draft(2, 'screenshot.png'),
    ]);
  });

  it('groups artifacts as undated and manual dated events as dated in deterministic order', async () => {
    await saveManualEvent(
      store,
      null,
      { title: 'Message received', description: 'Threat', eventDate: '2026-12-18' },
      '2026-12-20T10:00:00.000Z',
    );
    await saveManualEvent(
      store,
      null,
      { title: 'Police visit', description: '', eventDate: '2026-12-20' },
      '2026-12-20T11:00:00.000Z',
    );

    const view = await loadTimeline(store);

    expect(view.totalCount).toBe(4);
    expect(view.dated.map((event) => event.title)).toEqual([
      'Police visit',
      'Message received',
    ]);
    expect(view.undated.map((event) => event.id)).toEqual(['art_2', 'art_1']);
  });

  it('validates manual events, edits them and deletes them', async () => {
    const missingTitle = await saveManualEvent(store, null, {
      title: '   ',
      description: '',
      eventDate: '',
    });
    expect(missingTitle).toEqual({ ok: false, code: 'invalid_title' });

    const badDate = await saveManualEvent(store, null, {
      title: 'Valid title',
      description: '',
      eventDate: '2026-13-40',
    });
    expect(badDate).toEqual({ ok: false, code: 'invalid_date' });

    const created = await saveManualEvent(store, null, {
      title: 'Valid title',
      description: '',
      eventDate: '2026-12-19',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const edited = await saveManualEvent(store, created.event.id, {
      title: 'Edited title',
      description: 'Details',
      eventDate: '',
    });
    expect(edited.ok).toBe(true);
    if (edited.ok) {
      expect(edited.event.title).toBe('Edited title');
      expect(edited.event.eventTime).toBeNull();
    }

    expect(await store.deleteManualEvent(created.event.id)).toBe(true);
    const view = await loadTimeline(store);
    expect(view.filteredCount).toBe(2);
  });

  it('tags artifacts, filters by tag and searches text and FTS matches', async () => {
    const added = await addArtifactTag(store, 'art_1', 'whatsapp');
    expect(added).toEqual({ ok: true, tags: ['whatsapp'] });
    expect(await addArtifactTag(store, 'art_1', ' ')).toEqual({
      ok: false,
      code: 'invalid_tag',
    });

    const byTag = await loadTimeline(store, { tag: 'whatsapp' });
    expect(byTag.filteredCount).toBe(1);
    expect(byTag.dated).toHaveLength(0);
    expect(byTag.undated[0]?.id).toBe('art_1');
    expect(byTag.allTags).toEqual(['whatsapp']);

    const bySearch = await loadTimeline(store, { query: 'whatsapp' });
    expect(bySearch.undated.map((event) => event.id)).toEqual(['art_1']);

    const manual = await saveManualEvent(store, null, {
      title: 'Call with lawyer',
      description: 'Discussed evidence',
      eventDate: '2026-12-20',
    });
    if (manual.ok) {
      const manualSearch = await loadTimeline(store, { query: 'lawyer' });
      expect(manualSearch.dated.map((event) => event.title)).toEqual(['Call with lawyer']);
    }

    expect(await removeArtifactTag(store, 'art_1', 'whatsapp')).toEqual({
      ok: true,
      tags: [],
    });
    expect((await loadTimeline(store, { tag: 'whatsapp' })).filteredCount).toBe(0);
  });
});
