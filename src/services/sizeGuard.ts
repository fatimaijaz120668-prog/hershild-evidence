import { MAX_FILE_SIZE_BYTES, MAX_INTAKE_FILES } from '../schemas/intake';
import type { BundleExcludedEntry } from './bundleService';

export const MAX_BUNDLE_CONTENT_FILES = MAX_INTAKE_FILES;
export const MAX_BUNDLE_FILE_BYTES = MAX_FILE_SIZE_BYTES;
export const BUNDLE_PDF_COUNT = 4;

export type SizeGuardWarning =
  | 'over-file-limit'
  | 'file-too-large'
  | 'left-out-by-choice';

export interface SizeGuardCandidate {
  id: string;
  fileName: string;
  sourceType: string;
  sizeBytes: number;
  quality?: string | null;
  importedAt?: string | null;
  privacyTier?: string | null;
}

export interface SizeGuardOptions {
  /** User-selected artifact ids. Null/undefined means use the suggestion. */
  selectedIds?: string[] | null;
  documentCount?: number;
  maxContentFiles?: number;
  maxFileBytes?: number;
}

export interface SizeGuardResult {
  /** Artifacts included as evidence files, in priority order. */
  includedIds: string[];
  /** Deterministic suggestion before any user override. */
  suggestedIds: string[];
  excluded: BundleExcludedEntry[];
  warnings: SizeGuardWarning[];
  slots: number;
  documentCount: number;
  overSizeIds: string[];
  overFileLimit: boolean;
  userOverrode: boolean;
}

const SOURCE_PRIORITY: Record<string, number> = {
  chat_export: 7,
  document: 6,
  audio: 5,
  video: 4,
  link: 3,
  manual_note: 2,
  screenshot_photo: 1,
};

const QUALITY_PRIORITY: Record<string, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export function contentPriorityScore(candidate: SizeGuardCandidate): number {
  const source = (SOURCE_PRIORITY[candidate.sourceType] ?? 0) * 10;
  const quality = QUALITY_PRIORITY[(candidate.quality ?? '').toLowerCase()] ?? 0;
  return source + quality;
}

function comparePriority(a: SizeGuardCandidate, b: SizeGuardCandidate): number {
  const scoreDiff = contentPriorityScore(b) - contentPriorityScore(a);
  if (scoreDiff !== 0) return scoreDiff;
  const aTime = a.importedAt ?? '';
  const bTime = b.importedAt ?? '';
  if (aTime !== bTime) return aTime < bTime ? -1 : 1;
  return a.id.localeCompare(b.id);
}

export function isEvidenceContentTier(tier: string | null | undefined): boolean {
  return tier === 'T2' || tier === 'T3' || tier === 'T4';
}

/**
 * Enforces the official 10 files x 10 MB limit on the content files that go
 * into complaint-bundle.zip. The four generated PDFs count toward the 10-file
 * limit, so 6 evidence slots remain; manifest.json, hashes.txt and verify.html
 * are bundle metadata needed to verify the content and are not counted.
 *
 * Order: source priority (chat export, document, audio, video, link, note,
 * screenshot/photo), then quality (high, medium, low), then earlier import,
 * then id. The user can override the selection with `selectedIds`.
 */
export function evaluateSizeGuard(
  candidates: SizeGuardCandidate[],
  options: SizeGuardOptions = {},
): SizeGuardResult {
  const documentCount = options.documentCount ?? BUNDLE_PDF_COUNT;
  const maxContentFiles = options.maxContentFiles ?? MAX_BUNDLE_CONTENT_FILES;
  const maxFileBytes = options.maxFileBytes ?? MAX_BUNDLE_FILE_BYTES;
  const slots = Math.max(0, maxContentFiles - documentCount);

  const contentCandidates = candidates.filter((candidate) =>
    isEvidenceContentTier(candidate.privacyTier),
  );
  const overSize = contentCandidates.filter((candidate) => candidate.sizeBytes > maxFileBytes);
  const eligible = contentCandidates
    .filter((candidate) => candidate.sizeBytes <= maxFileBytes)
    .sort(comparePriority);

  const suggestedIds = eligible.slice(0, slots).map((candidate) => candidate.id);
  const userOverrode = Array.isArray(options.selectedIds);
  let included: SizeGuardCandidate[];
  let droppedByChoice: SizeGuardCandidate[] = [];
  let excludedOverLimit: SizeGuardCandidate[] = [];

  if (userOverrode) {
    const requested = new Set(options.selectedIds ?? []);
    const requestedCandidates = eligible.filter((candidate) => requested.has(candidate.id));
    droppedByChoice = eligible.filter((candidate) => !requested.has(candidate.id));
    included = requestedCandidates.slice(0, slots);
    excludedOverLimit = requestedCandidates.slice(slots);
  } else {
    included = eligible.slice(0, slots);
    excludedOverLimit = eligible.slice(slots);
  }

  const includedIds = included.map((candidate) => candidate.id);
  const excluded: BundleExcludedEntry[] = [
    ...overSize.map((candidate) => ({
      id: candidate.id,
      fileName: candidate.fileName,
      reason: 'over-10mb',
    })),
    ...excludedOverLimit.map((candidate) => ({
      id: candidate.id,
      fileName: candidate.fileName,
      reason: 'over-10-file-limit',
    })),
    ...droppedByChoice.map((candidate) => ({
      id: candidate.id,
      fileName: candidate.fileName,
      reason: 'left-out-by-user',
    })),
  ];

  const warnings: SizeGuardWarning[] = [];
  if (eligible.length > slots || excludedOverLimit.length > 0) {
    warnings.push('over-file-limit');
  }
  if (overSize.length > 0) {
    warnings.push('file-too-large');
  }
  if (droppedByChoice.length > 0) {
    warnings.push('left-out-by-choice');
  }

  return {
    includedIds,
    suggestedIds,
    excluded,
    warnings,
    slots,
    documentCount,
    overSizeIds: overSize.map((candidate) => candidate.id),
    overFileLimit: eligible.length > slots,
    userOverrode,
  };
}
