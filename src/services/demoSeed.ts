import { createDefaultCaseRecord, type CaseRecord } from '../schemas/case';
import type { ConsentRecord } from '../schemas/consent';
import type { ArtifactDraft } from '../schemas/intake';
import type { ManualEventInput, TimelineEvent } from '../schemas/timeline';
import { useCaseStore } from '../store/caseStore';
import { useIntakeStore } from '../store/intakeStore';
import { caseServiceSaveCaseDraft } from './demoSeedDeps';
import { createTextArtifact } from './intakeService';
import { withDefaultQuality } from './qualityService';
import { getTimelineStore } from './timelineService';
import type { TimelineStore } from './timelineStore';
import { persistArtifactToVault } from './vaultService';
import type { VaultStore } from './vaultStore';

export const DEMO_SEED_NOW = '2026-12-22T09:00:00.000Z';

export interface DemoTextSeed {
  sourceType: 'manual_note' | 'link';
  text: string;
}

export interface DemoSeed {
  caseRecord: CaseRecord;
  events: ManualEventInput[];
  texts: DemoTextSeed[];
}

/**
 * Deterministic synthetic demo case for device QA and evaluation. All names,
 * platforms and messages are made up and contain no real person's data.
 */
export function buildDemoSeed(now = DEMO_SEED_NOW): DemoSeed {
  const caseRecord: CaseRecord = {
    ...createDefaultCaseRecord(now),
    name: 'Demo case (synthetic) — Instagram messages',
    statement:
      'Synthetic demo statement for QA only. A made-up account sent repeated abusive messages on Instagram. This text contains no real person’s data.',
    answers: {
      whoContacted: 'A made-up account named demo_harasser',
      platform: 'Instagram direct messages',
      whenStarted: 'Three days ago in the synthetic demo',
      whatWasSaid: 'Repeated abusive messages and one threat, all made up for testing',
      whatTheyWant: 'The messages to stop and the account to be reported',
      whatSaved: 'Two synthetic notes and a made-up link record',
    },
    updatedAt: now,
  };

  const events: ManualEventInput[] = [
    {
      title: 'Demo: first synthetic message received',
      description: 'Synthetic test event; no real incident.',
      eventTime: '2026-12-19T18:00:00.000Z',
    },
    {
      title: 'Demo: synthetic abuse continued',
      description: 'Synthetic test event for the timeline and PDF export.',
      eventTime: '2026-12-20T20:30:00.000Z',
    },
  ];

  const texts: DemoTextSeed[] = [
    {
      sourceType: 'manual_note',
      text: 'Synthetic demo note: the made-up account sent three abusive messages on 19 December.',
    },
    {
      sourceType: 'link',
      text: 'https://example.com/demo-profile (synthetic demo link, not a real profile)',
    },
  ];

  return { caseRecord, events, texts };
}

export interface SeedDemoInput {
  vault?: VaultStore | null;
  timeline?: TimelineStore | null;
  createText?: typeof createTextArtifact;
  saveCase?: (record: CaseRecord) => Promise<{ record: CaseRecord | null; persisted: boolean }>;
  saveArtifact?: (draft: ArtifactDraft) => Promise<boolean>;
  getTimeline?: () => Promise<TimelineStore | null>;
  existingItems?: ArtifactDraft[];
  now?: string;
}

export interface SeedDemoResult {
  caseSaved: boolean;
  artifactsAdded: ArtifactDraft[];
  eventsAdded: TimelineEvent[];
  skippedArtifacts: number;
}

/**
 * Seeds the synthetic demo case into the encrypted vault, timeline and intake
 * store. Files are created through the normal private-copy path. Nothing is
 * sent over any network.
 */
export async function seedDemoData(input: SeedDemoInput = {}): Promise<SeedDemoResult> {
  const now = input.now ?? DEMO_SEED_NOW;
  const seed = buildDemoSeed(now);
  const saveCase = input.saveCase ?? caseServiceSaveCaseDraft;
  const saveArtifact = input.saveArtifact ?? persistArtifactToVault;
  const createText = input.createText ?? createTextArtifact;
  const loadTimeline = input.getTimeline ?? getTimelineStore;

  const savedCase = await saveCase(seed.caseRecord);
  const caseSaved = savedCase.record !== null;

  const artifactsAdded: ArtifactDraft[] = [];
  let skippedArtifacts = 0;
  let existingCount = (input.existingItems ?? useIntakeStore.getState().items).length;
  for (const textSeed of seed.texts) {
    try {
      const draft = withDefaultQuality(
        await createText({
          sourceType: textSeed.sourceType,
          text: textSeed.text,
          existingCount,
          now,
        }),
      );
      const result = useIntakeStore.getState().addItem(draft);
      if (!result.ok) {
        skippedArtifacts += 1;
        continue;
      }
      existingCount += 1;
      artifactsAdded.push(result.item);
      await saveArtifact(result.item);
    } catch {
      skippedArtifacts += 1;
    }
  }

  const eventsAdded: TimelineEvent[] = [];
  let timeline = input.timeline ?? null;
  if (!timeline && input.vault === undefined) {
    try {
      timeline = await loadTimeline();
    } catch {
      timeline = null;
    }
  }
  if (timeline) {
    for (const event of seed.events) {
      try {
        eventsAdded.push(await timeline.createManualEvent(event, now));
      } catch {
        // A timeline write failure never blocks the demo case.
      }
    }
  }

  return { caseSaved, artifactsAdded, eventsAdded, skippedArtifacts };
}

export function demoConsentForTests(): ConsentRecord {
  return {
    version: '1.0',
    acceptedAt: DEMO_SEED_NOW,
    language: 'en',
    notLegalAdvice: true,
    notPolice: true,
  };
}

export { useCaseStore };
