import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { CaseRecord } from '../schemas/case';
import type { ArtifactDraft } from '../schemas/intake';
import type { TimelineEvent } from '../schemas/timeline';
import {
  DEMO_SEED_NOW,
  buildDemoSeed,
  seedDemoData,
} from '../services/demoSeed';
import {
  formatPerfSummary,
  measureAsync,
  measureSync,
} from '../services/perfService';
import type { TimelineStore } from '../services/timelineStore';
import { useCaseStore } from '../store/caseStore';
import { useIntakeStore } from '../store/intakeStore';

function makeDraft(input: {
  sourceType: 'link' | 'manual_note';
  text: string;
  now?: string;
}): ArtifactDraft {
  const suffix = input.sourceType === 'link' ? 'link' : 'note';
  return {
    id: `art_demo_${suffix}`,
    sourceType: input.sourceType,
    sourceMethod: 'manual',
    fileName: `demo-${suffix}.txt`,
    mimeType: 'text/plain',
    sizeBytes: input.text.length,
    localUri: `file:///private/evidence/intake/demo-${suffix}.txt`,
    importedAt: input.now ?? DEMO_SEED_NOW,
    status: 'ready',
    sha256: (input.sourceType === 'link' ? 'a' : 'b').repeat(64),
    textContent: input.text,
    quality: input.sourceType === 'link' ? 'low' : 'medium',
    qualityReason: 'synthetic',
  };
}

describe('synthetic demo seed', () => {
  beforeEach(() => {
    useIntakeStore.getState().clear();
    useCaseStore.getState().reset();
  });

  it('builds a deterministic synthetic case, two events and two notes with no real data', () => {
    const seed = buildDemoSeed();
    expect(seed).toEqual(buildDemoSeed());
    expect(seed.caseRecord.name.toLowerCase()).toContain('synthetic');
    expect(seed.caseRecord.statement.toLowerCase()).toContain('synthetic');
    expect(seed.events).toHaveLength(2);
    expect(seed.events.every((event) => event.eventTime !== null)).toBe(true);
    expect(seed.texts.map((text) => text.sourceType)).toEqual(['manual_note', 'link']);
    expect(seed.texts.every((text) => text.text.toLowerCase().includes('synthetic') || text.text.includes('example.com'))).toBe(true);
  });

  it('seeds the case, artifacts and timeline events through the normal paths', async () => {
    const savedArtifacts: ArtifactDraft[] = [];
    const events: TimelineEvent[] = [];
    const fakeTimeline = {
      createManualEvent: async (
        input: { title: string; description: string; eventTime: string | null },
        now?: string,
      ): Promise<TimelineEvent> => {
        const event: TimelineEvent = {
          id: `evt_${events.length + 1}`,
          artifactId: null,
          title: input.title,
          description: input.description,
          eventTime: input.eventTime,
          manual: true,
          createdAt: now ?? DEMO_SEED_NOW,
          tags: [],
          fileName: null,
        };
        events.push(event);
        return event;
      },
    } as unknown as TimelineStore;
    const saveCase = jest.fn(async (record: CaseRecord) => {
      useCaseStore.getState().setCaseRecord(record);
      return { record, persisted: true };
    });

    const result = await seedDemoData({
      vault: {} as never,
      timeline: fakeTimeline,
      saveCase,
      saveArtifact: async (draft) => {
        savedArtifacts.push(draft);
        return true;
      },
      createText: async (input) => makeDraft(input),
    });

    expect(result.caseSaved).toBe(true);
    expect(result.artifactsAdded).toHaveLength(2);
    expect(result.skippedArtifacts).toBe(0);
    expect(result.eventsAdded).toHaveLength(2);
    expect(savedArtifacts).toHaveLength(2);
    expect(events).toHaveLength(2);
    expect(useIntakeStore.getState().items).toHaveLength(2);
    expect(useCaseStore.getState().caseRecord.name).toContain('Demo case (synthetic)');
  });
});

describe('performance measurement helper', () => {
  it('measures async and sync operations with injected clocks', async () => {
    let tick = 1000;
    const deps = {
      nowMs: () => {
        tick += 25;
        return tick;
      },
      nowIso: () => '2026-12-22T10:00:00.000Z',
    };

    const asyncResult = await measureAsync('export bundle', async () => 'done', deps);
    expect(asyncResult.result).toBe('done');
    expect(asyncResult.sample).toEqual({
      label: 'export bundle',
      durationMs: 25,
      ok: true,
      recordedAt: '2026-12-22T10:00:00.000Z',
    });

    const syncResult = measureSync('hash', () => 42, deps);
    expect(syncResult.result).toBe(42);
    expect(syncResult.sample.durationMs).toBe(25);

    const failed = await measureAsync(
      'broken',
      async () => {
        throw new Error('boom');
      },
      deps,
    );
    expect(failed.sample.ok).toBe(false);
    expect(failed.result).toBeNull();

    expect(formatPerfSummary([asyncResult.sample, syncResult.sample])).toContain(
      'export bundle: 25 ms (ok)',
    );
    expect(formatPerfSummary([])).toBe('No measurements recorded.');
  });
});
