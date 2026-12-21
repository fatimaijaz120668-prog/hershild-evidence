import {
  manualEventFormSchema,
  manualEventInputSchema,
  type ManualEventFormInput,
  type ManualEventInput,
  type TimelineEvent,
} from '../schemas/timeline';

export interface TimelineGroups {
  dated: TimelineEvent[];
  undated: TimelineEvent[];
}

export interface TimelineFilterOptions {
  query?: string;
  tag?: string | null;
}

export type PrepareManualEventResult =
  | { ok: true; input: ManualEventInput }
  | { ok: false; code: 'invalid_title' | 'invalid_description' | 'invalid_date' };

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Converts a YYYY-MM-DD form value into an ISO-8601 UTC timestamp.
 * Empty input is valid and means "undated" (null).
 */
export function parseEventDateInput(
  raw: string,
): { ok: true; eventTime: string | null } | { ok: false } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { ok: true, eventTime: null };
  }
  const dateOnly = DATE_ONLY_PATTERN.exec(trimmed);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return { ok: false };
    }
    return { ok: true, eventTime: date.toISOString() };
  }
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) {
    return { ok: false };
  }
  return { ok: true, eventTime: new Date(parsed).toISOString() };
}

export function prepareManualEventInput(
  form: ManualEventFormInput,
): PrepareManualEventResult {
  const parsedForm = manualEventFormSchema.safeParse(form);
  if (!parsedForm.success) {
    const titleIssue = parsedForm.error.issues.some(
      (issue) => issue.path[0] === 'title',
    );
    return { ok: false, code: titleIssue ? 'invalid_title' : 'invalid_description' };
  }
  const dateResult = parseEventDateInput(parsedForm.data.eventDate);
  if (!dateResult.ok) {
    return { ok: false, code: 'invalid_date' };
  }
  const parsed = manualEventInputSchema.safeParse({
    title: parsedForm.data.title,
    description: parsedForm.data.description,
    eventTime: dateResult.eventTime,
  });
  if (!parsed.success) {
    const titleIssue = parsed.error.issues.some((issue) => issue.path[0] === 'title');
    return { ok: false, code: titleIssue ? 'invalid_title' : 'invalid_description' };
  }
  return { ok: true, input: parsed.data };
}

/** Builds a safe FTS5 MATCH query from free text (prefix AND terms). */
export function buildFtsQuery(query: string): string {
  const tokens = query
    .trim()
    .split(/\s+/)
    .map((token) => token.replace(/"/g, '').replace(/[^\p{L}\p{N}_-]/gu, ''))
    .filter((token) => token.length > 0);
  if (tokens.length === 0) {
    return '';
  }
  return tokens.map((token) => `"${token}"*`).join(' AND ');
}

export function searchTerms(query: string): string[] {
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length > 0);
}

function eventHaystack(event: TimelineEvent): string {
  return [
    event.title,
    event.description ?? '',
    event.fileName ?? '',
    event.tags.join(' '),
  ]
    .join(' ')
    .toLowerCase();
}

export function filterTimelineEvents(
  events: TimelineEvent[],
  options: TimelineFilterOptions & { matchedArtifactIds?: ReadonlySet<string> },
): TimelineEvent[] {
  const terms = searchTerms(options.query ?? '');
  const activeTag = options.tag?.trim() || null;
  const matchedIds = options.matchedArtifactIds ?? new Set<string>();

  return events.filter((event) => {
    if (activeTag && !event.tags.includes(activeTag)) {
      return false;
    }
    if (terms.length === 0) {
      return true;
    }
    if (!event.manual && matchedIds.has(event.id)) {
      return true;
    }
    const haystack = eventHaystack(event);
    return terms.every((term) => haystack.includes(term));
  });
}

function compareDesc(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  return a > b ? -1 : 1;
}

/**
 * Deterministic ordering:
 * - dated: eventTime desc, then createdAt desc, then id asc
 * - undated: createdAt desc, then id asc
 */
export function groupTimeline(events: TimelineEvent[]): TimelineGroups {
  const dated: TimelineEvent[] = [];
  const undated: TimelineEvent[] = [];
  for (const event of events) {
    if (event.eventTime) {
      dated.push(event);
    } else {
      undated.push(event);
    }
  }
  dated.sort(
    (a, b) =>
      compareDesc(a.eventTime ?? '', b.eventTime ?? '') ||
      compareDesc(a.createdAt, b.createdAt) ||
      a.id.localeCompare(b.id),
  );
  undated.sort(
    (a, b) => compareDesc(a.createdAt, b.createdAt) || a.id.localeCompare(b.id),
  );
  return { dated, undated };
}

export function collectTags(events: TimelineEvent[]): string[] {
  const tags = new Set<string>();
  for (const event of events) {
    for (const tag of event.tags) {
      tags.add(tag);
    }
  }
  return Array.from(tags).sort((a, b) => a.localeCompare(b));
}
