import type { ManualEventFormInput, TimelineEvent } from '../schemas/timeline';
import { getVaultDatabase } from './vaultService';
import {
  filterTimelineEvents,
  groupTimeline,
  collectTags,
  prepareManualEventInput,
  type PrepareManualEventResult,
} from './timelineQuery';
import { SqliteTimelineStore, TimelineError, type TimelineStore } from './timelineStore';

let cachedTimelineStore: TimelineStore | null = null;

export function resetTimelineForTests(): void {
  cachedTimelineStore = null;
}

/** Returns the vault-backed timeline store, or null when SQLCipher is unavailable. */
export async function getTimelineStore(): Promise<TimelineStore | null> {
  if (cachedTimelineStore) {
    return cachedTimelineStore;
  }
  const database = await getVaultDatabase();
  if (!database) {
    return null;
  }
  cachedTimelineStore = new SqliteTimelineStore(database);
  return cachedTimelineStore;
}

export interface TimelineView {
  dated: TimelineEvent[];
  undated: TimelineEvent[];
  allTags: string[];
  totalCount: number;
  filteredCount: number;
}

export interface LoadTimelineOptions {
  query?: string;
  tag?: string | null;
}

/**
 * Loads the timeline, applies tag/search filters (FTS artifact matches plus
 * local text matching for manual events), and returns deterministic groups.
 */
export async function loadTimeline(
  store: TimelineStore,
  options: LoadTimelineOptions = {},
): Promise<TimelineView> {
  const allEvents = await store.listEvents();
  const query = (options.query ?? '').trim();
  let matchedArtifactIds = new Set<string>();
  if (query) {
    try {
      matchedArtifactIds = new Set(await store.searchArtifactIds(query));
    } catch {
      matchedArtifactIds = new Set();
    }
  }
  const filtered = filterTimelineEvents(allEvents, {
    query,
    tag: options.tag ?? null,
    matchedArtifactIds,
  });
  const groups = groupTimeline(filtered);
  return {
    dated: groups.dated,
    undated: groups.undated,
    allTags: collectTags(allEvents),
    totalCount: allEvents.length,
    filteredCount: filtered.length,
  };
}

export type SaveManualEventResult =
  | { ok: true; event: TimelineEvent }
  | { ok: false; code: 'invalid_title' | 'invalid_description' | 'invalid_date' | 'store_failed' };

export async function saveManualEvent(
  store: TimelineStore,
  editingId: string | null,
  form: ManualEventFormInput,
  now?: string,
): Promise<SaveManualEventResult> {
  const prepared: PrepareManualEventResult = prepareManualEventInput(form);
  if (!prepared.ok) {
    return prepared;
  }
  try {
    const event = editingId
      ? await store.updateManualEvent(editingId, prepared.input)
      : await store.createManualEvent(prepared.input, now);
    return { ok: true, event };
  } catch (caught) {
    if (caught instanceof TimelineError && caught.code === 'validation_failed') {
      return { ok: false, code: 'invalid_title' };
    }
    return { ok: false, code: 'store_failed' };
  }
}

export async function addArtifactTag(
  store: TimelineStore,
  artifactId: string,
  name: string,
): Promise<{ ok: true; tags: string[] } | { ok: false; code: 'invalid_tag' | 'store_failed' }> {
  try {
    const tags = await store.addTag(artifactId, name);
    return { ok: true, tags };
  } catch (caught) {
    if (caught instanceof TimelineError && caught.code === 'validation_failed') {
      return { ok: false, code: 'invalid_tag' };
    }
    return { ok: false, code: 'store_failed' };
  }
}

export async function removeArtifactTag(
  store: TimelineStore,
  artifactId: string,
  name: string,
): Promise<{ ok: true; tags: string[] } | { ok: false; code: 'store_failed' }> {
  try {
    const tags = await store.removeTag(artifactId, name);
    return { ok: true, tags };
  } catch {
    return { ok: false, code: 'store_failed' };
  }
}
