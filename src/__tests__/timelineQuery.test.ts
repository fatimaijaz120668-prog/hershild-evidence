import { describe, expect, it } from '@jest/globals';

import type { TimelineEvent } from '../schemas/timeline';
import {
  buildFtsQuery,
  collectTags,
  filterTimelineEvents,
  groupTimeline,
  parseEventDateInput,
  prepareManualEventInput,
} from '../services/timelineQuery';

function event(overrides: Partial<TimelineEvent>): TimelineEvent {
  return {
    id: 'art_1',
    artifactId: 'art_1',
    title: 'shot.png',
    description: null,
    eventTime: null,
    manual: false,
    createdAt: '2026-12-20T10:00:00.000Z',
    tags: [],
    fileName: 'shot.png',
    ...overrides,
  };
}

describe('timeline query helpers', () => {
  it('parses date-only, ISO and empty event dates and rejects invalid dates', () => {
    expect(parseEventDateInput('')).toEqual({ ok: true, eventTime: null });
    expect(parseEventDateInput('2026-12-20')).toEqual({
      ok: true,
      eventTime: '2026-12-20T00:00:00.000Z',
    });
    expect(parseEventDateInput('2026-12-20T12:30:00.000Z')).toEqual({
      ok: true,
      eventTime: '2026-12-20T12:30:00.000Z',
    });
    expect(parseEventDateInput('2026-02-30')).toEqual({ ok: false });
    expect(parseEventDateInput('not a date')).toEqual({ ok: false });
  });

  it('prepares manual event input and reports validation codes', () => {
    const ok = prepareManualEventInput({
      title: '  Message received  ',
      description: '  On WhatsApp  ',
      eventDate: '2026-12-19',
    });
    expect(ok).toEqual({
      ok: true,
      input: {
        title: 'Message received',
        description: 'On WhatsApp',
        eventTime: '2026-12-19T00:00:00.000Z',
      },
    });
    expect(prepareManualEventInput({ title: '   ', description: '', eventDate: '' })).toEqual({
      ok: false,
      code: 'invalid_title',
    });
    expect(
      prepareManualEventInput({ title: 'Valid', description: '', eventDate: 'bad-date' }),
    ).toEqual({ ok: false, code: 'invalid_date' });
    expect(
      prepareManualEventInput({ title: 'x'.repeat(121), description: '', eventDate: '' }),
    ).toEqual({ ok: false, code: 'invalid_title' });
  });

  it('builds safe FTS5 prefix queries', () => {
    expect(buildFtsQuery('   ')).toBe('');
    expect(buildFtsQuery('chat "export"')).toBe('"chat"* AND "export"*');
    expect(buildFtsQuery('shot*.png')).toBe('"shotpng"*');
  });

  it('groups dated and undated events deterministically', () => {
    const events = [
      event({ id: 'u1', createdAt: '2026-12-20T10:00:00.000Z' }),
      event({ id: 'u2', createdAt: '2026-12-21T10:00:00.000Z' }),
      event({
        id: 'd1',
        eventTime: '2026-12-18T00:00:00.000Z',
        createdAt: '2026-12-19T10:00:00.000Z',
      }),
      event({
        id: 'd2',
        eventTime: '2026-12-20T00:00:00.000Z',
        createdAt: '2026-12-18T10:00:00.000Z',
      }),
      event({
        id: 'd0',
        manual: true,
        artifactId: null,
        eventTime: '2026-12-20T00:00:00.000Z',
        createdAt: '2026-12-20T12:00:00.000Z',
      }),
    ];

    const grouped = groupTimeline(events);

    expect(grouped.dated.map((item) => item.id)).toEqual(['d0', 'd2', 'd1']);
    expect(grouped.undated.map((item) => item.id)).toEqual(['u2', 'u1']);
  });

  it('filters by tag and query, using FTS matches plus local text, and collects tags', () => {
    const events = [
      event({ id: 'a1', title: 'chat.txt', tags: ['whatsapp', 'threat'], fileName: 'chat.txt' }),
      event({
        id: 'm1',
        manual: true,
        artifactId: null,
        title: 'Police visit',
        description: 'Asked about the messages',
        createdAt: '2026-12-21T10:00:00.000Z',
        tags: ['police'],
      }),
    ];

    expect(filterTimelineEvents(events, { tag: 'whatsapp' }).map((item) => item.id)).toEqual([
      'a1',
    ]);
    expect(
      filterTimelineEvents(events, {
        query: 'chat',
        matchedArtifactIds: new Set(['a1']),
      }).map((item) => item.id),
    ).toEqual(['a1']);
    expect(
      filterTimelineEvents(events, { query: 'police visit' }).map((item) => item.id),
    ).toEqual(['m1']);
    expect(collectTags(events)).toEqual(['police', 'threat', 'whatsapp']);
  });
});
