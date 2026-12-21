import type { ArtifactDraft } from '../schemas/intake';
import {
  manualEventInputSchema,
  tagNameSchema,
  type ManualEventInput,
  type TimelineEvent,
} from '../schemas/timeline';
import { buildFtsQuery } from './timelineQuery';
import {
  TimelineError,
  type TimelineStore,
} from './timelineStore';

let sessionEventCounter = 0;

function createSessionEventId(now = Date.now()): string {
  sessionEventCounter += 1;
  return `evt_session_${now.toString(36)}_${sessionEventCounter.toString(36)}`;
}

/**
 * In-memory timeline used only when the encrypted vault is unavailable
 * (for example Expo Go). Nothing is written to disk.
 */
export class SessionTimelineStore implements TimelineStore {
  private readonly artifactEvents: TimelineEvent[];
  private readonly manualEvents = new Map<string, TimelineEvent>();
  private readonly tagsByArtifact = new Map<string, string[]>();

  constructor(artifacts: ArtifactDraft[]) {
    this.artifactEvents = artifacts.map((artifact) => ({
      id: artifact.id,
      artifactId: artifact.id,
      title: artifact.fileName,
      description: null,
      eventTime: null,
      manual: false,
      createdAt: artifact.importedAt,
      tags: [],
      fileName: artifact.fileName,
    }));
  }

  async listEvents(): Promise<TimelineEvent[]> {
    return [
      ...this.artifactEvents.map((event) => ({
        ...event,
        tags: [...(this.tagsByArtifact.get(event.id) ?? [])],
      })),
      ...Array.from(this.manualEvents.values()).map((event) => ({
        ...event,
        tags: [...event.tags],
      })),
    ];
  }

  async createManualEvent(
    input: ManualEventInput,
    now = new Date().toISOString(),
  ): Promise<TimelineEvent> {
    const parsed = manualEventInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new TimelineError('validation_failed', 'The manual event is not valid.');
    }
    const event: TimelineEvent = {
      id: createSessionEventId(),
      artifactId: null,
      title: parsed.data.title,
      description: parsed.data.description,
      eventTime: parsed.data.eventTime,
      manual: true,
      createdAt: now,
      tags: [],
      fileName: null,
    };
    this.manualEvents.set(event.id, event);
    return event;
  }

  async updateManualEvent(
    id: string,
    input: ManualEventInput,
  ): Promise<TimelineEvent> {
    const existing = this.manualEvents.get(id);
    if (!existing) {
      throw new TimelineError('not_found', 'The manual event was not found.');
    }
    const parsed = manualEventInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new TimelineError('validation_failed', 'The manual event is not valid.');
    }
    const updated: TimelineEvent = {
      ...existing,
      title: parsed.data.title,
      description: parsed.data.description,
      eventTime: parsed.data.eventTime,
    };
    this.manualEvents.set(id, updated);
    return updated;
  }

  async deleteManualEvent(id: string): Promise<boolean> {
    return this.manualEvents.delete(id);
  }

  async listTags(artifactId: string): Promise<string[]> {
    return [...(this.tagsByArtifact.get(artifactId) ?? [])];
  }

  async addTag(artifactId: string, name: string): Promise<string[]> {
    const parsed = tagNameSchema.safeParse(name);
    if (!parsed.success) {
      throw new TimelineError('validation_failed', 'The tag name is not valid.');
    }
    if (!this.artifactEvents.some((event) => event.id === artifactId)) {
      throw new TimelineError('not_found', 'The artifact was not found.');
    }
    const current = this.tagsByArtifact.get(artifactId) ?? [];
    if (!current.includes(parsed.data)) {
      this.tagsByArtifact.set(artifactId, [...current, parsed.data].sort());
    }
    return this.listTags(artifactId);
  }

  async removeTag(artifactId: string, name: string): Promise<string[]> {
    const current = this.tagsByArtifact.get(artifactId) ?? [];
    this.tagsByArtifact.set(
      artifactId,
      current.filter((tag) => tag !== name.trim()),
    );
    return this.listTags(artifactId);
  }

  async searchArtifactIds(query: string): Promise<string[]> {
    const fts = buildFtsQuery(query);
    if (!fts) {
      return [];
    }
    const terms = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter((term) => term.length > 0);
    return this.artifactEvents
      .filter((event) => {
        const haystack = [
          event.title,
          ...(this.tagsByArtifact.get(event.id) ?? []),
        ]
          .join(' ')
          .toLowerCase();
        return terms.every((term) => haystack.includes(term));
      })
      .map((event) => event.id);
  }
}
