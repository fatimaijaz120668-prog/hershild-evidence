import { strToU8, zipSync } from 'fflate';

import type { CaseRecord } from '../schemas/case';
import type { PrivacyTier } from '../schemas/privacy';
import { MAX_FILE_SIZE_BYTES, MAX_INTAKE_FILES } from '../schemas/intake';
import { STATEMENT_MAX_CHARS } from '../schemas/case';
import type { RenderedPdf } from './pdfService';
import { sha256Hex } from './sha256';
import { evaluateSizeGuard, type SizeGuardResult } from './sizeGuard';
import { buildVerifyHtml, type VerifyFileEntry } from './verifyTemplate';

export const APP_NAME = 'HerShield Evidence';
export const APP_VERSION = '0.1.0';

export interface BundleArtifactInput {
  id: string;
  fileName: string;
  sourceType: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  privacyTier?: PrivacyTier;
  quality?: string | null;
  qualityReason?: string | null;
  eventTime?: string | null;
  description?: string | null;
  importedAt?: string | null;
}

export interface BundleEvidencePayload {
  artifactId: string;
  bytes: Uint8Array;
  fileName?: string;
  redacted?: boolean;
  encrypted?: boolean;
  keyId?: string;
  keyExpiresAt?: string;
}

export interface BundleExcludedEntry {
  id: string;
  fileName: string;
  reason: string;
}

export interface BundleManifestItem {
  id: string;
  fileName: string;
  sourceType: string;
  mimeType: string;
  sizeBytes: number;
  privacyTier: PrivacyTier;
  quality: string | null;
  qualityReason: string | null;
  eventTime: string | null;
  description: string;
  included: boolean;
  sha256?: string;
  originalSha256?: string;
  bundlePath?: string;
  bundleSizeBytes?: number;
  redacted?: boolean;
  encrypted?: boolean;
  keyId?: string;
  keyExpiresAt?: string;
}

export interface BundleManifestDocument {
  name: string;
  sizeBytes: number;
  sha256: string;
}

export interface BundleManifest {
  schemaVersion: '1.0';
  generatedAt: string;
  app: { name: string; version: string };
  limits: { maxFiles: number; maxFileBytes: number; maxNarrativeChars: number };
  statement: { characterCount: number; limit: number };
  documents: BundleManifestDocument[];
  items: BundleManifestItem[];
  excluded: BundleExcludedEntry[];
  keyHandling?: string;
}

export interface BuildBundleInput {
  caseRecord: CaseRecord;
  artifacts: BundleArtifactInput[];
  evidencePayloads?: BundleEvidencePayload[];
  documents: RenderedPdf[];
  generatedAt: string;
  extraExcluded?: BundleExcludedEntry[];
  /** User override for which content artifacts to keep; null = suggestion. */
  selectedIds?: string[] | null;
}

export interface BuiltBundle {
  zipBytes: Uint8Array;
  files: Record<string, Uint8Array>;
  manifest: BundleManifest;
  hashesText: string;
  verifyHtml: string;
  sizeGuard: SizeGuardResult;
}

function sanitizeFileName(value: string): string {
  const trimmed = value.trim() || 'evidence';
  const withoutControls = trimmed.replace(/[\u0000-\u001f\u007f/\\]+/g, '_');
  const safe = withoutControls.replace(/[^a-zA-Z0-9._ -]/g, '_').replace(/^\.+/, '');
  return safe.slice(0, 100) || 'evidence';
}

function uniqueEvidencePath(
  artifact: BundleArtifactInput,
  payload: BundleEvidencePayload,
  used: Set<string>,
): string {
  const baseName = sanitizeFileName(payload.fileName ?? artifact.fileName);
  let candidate = baseName;
  if (payload.encrypted && !candidate.toLowerCase().endsWith('.enc')) {
    candidate = `${candidate}.enc`;
  }
  if (payload.redacted && !candidate.toLowerCase().endsWith('.png') && !candidate.includes('.')) {
    candidate = `${candidate}.png`;
  }
  let relative = `evidence/${candidate}`;
  if (used.has(relative)) {
    relative = `evidence/${artifact.id.slice(0, 12)}-${candidate}`;
  }
  used.add(relative);
  return relative;
}

/**
 * Builds complaint-bundle.zip entirely in memory. No network access, no
 * compression side channels to the original files (evidence bytes are only
 * copied after the privacy tier rules below allow them).
 */
export function buildComplaintBundle(input: BuildBundleInput): BuiltBundle {
  const usedPaths = new Set<string>();
  const files: Record<string, Uint8Array> = {};
  const hashedFiles: Array<{ path: string; bytes: Uint8Array; sha256: string; sizeBytes: number }> = [];
  const payloadsByArtifact = new Map<string, BundleEvidencePayload>();
  for (const payload of input.evidencePayloads ?? []) {
    payloadsByArtifact.set(payload.artifactId, payload);
  }

  const items: BundleManifestItem[] = [];
  const excluded: BundleExcludedEntry[] = [];
  const extraExcluded = input.extraExcluded ?? [];
  const forcedExcluded = new Map<string, BundleExcludedEntry>();
  for (const entry of extraExcluded) {
    forcedExcluded.set(entry.id, entry);
  }
  const pendingCandidates: Array<{
    artifact: BundleArtifactInput;
    tier: PrivacyTier;
    item: BundleManifestItem;
    payload: BundleEvidencePayload;
  }> = [];

  for (const artifact of input.artifacts) {
    const tier = artifact.privacyTier ?? 'T1';
    const item: BundleManifestItem = {
      id: artifact.id,
      fileName: artifact.fileName,
      sourceType: artifact.sourceType,
      mimeType: artifact.mimeType,
      sizeBytes: artifact.sizeBytes,
      privacyTier: tier,
      quality: artifact.quality ?? null,
      qualityReason: artifact.qualityReason ?? null,
      eventTime: artifact.eventTime ?? null,
      description: artifact.description ?? '',
      included: false,
    };

    if (tier === 'T0') {
      items.push(item);
      continue;
    }
    if (tier === 'T1') {
      item.sha256 = artifact.sha256;
      items.push(item);
      continue;
    }
    if (forcedExcluded.has(artifact.id)) {
      items.push(item);
      continue;
    }

    const payload = payloadsByArtifact.get(artifact.id);
    if (tier === 'T2') {
      if (!payload) {
        excluded.push({ id: artifact.id, fileName: artifact.fileName, reason: 'redaction-missing' });
        items.push(item);
        continue;
      }
      if (!payload.redacted) {
        excluded.push({ id: artifact.id, fileName: artifact.fileName, reason: 'redacted-preview-required' });
        items.push(item);
        continue;
      }
    }
    if (tier === 'T3') {
      if (!payload || !payload.encrypted || !payload.keyId || !payload.keyExpiresAt) {
        excluded.push({ id: artifact.id, fileName: artifact.fileName, reason: 'encryption-required' });
        items.push(item);
        continue;
      }
    }
    if (!payload) {
      excluded.push({ id: artifact.id, fileName: artifact.fileName, reason: 'file-unavailable' });
      items.push(item);
      continue;
    }

    pendingCandidates.push({ artifact, tier, item, payload });
  }

  const sizeGuard = evaluateSizeGuard(
    pendingCandidates.map(({ artifact, tier, payload }) => ({
      id: artifact.id,
      fileName: artifact.fileName,
      sourceType: artifact.sourceType,
      sizeBytes: payload.bytes.length,
      quality: artifact.quality ?? null,
      importedAt: artifact.importedAt ?? null,
      privacyTier: tier,
    })),
    { documentCount: input.documents.length, selectedIds: input.selectedIds ?? null },
  );
  const includedSet = new Set(sizeGuard.includedIds);

  for (const { artifact, tier, item, payload } of pendingCandidates) {
    if (!includedSet.has(artifact.id)) {
      items.push(item);
      continue;
    }
    const relativePath = uniqueEvidencePath(artifact, payload, usedPaths);
    const digest = sha256Hex(payload.bytes);
    files[relativePath] = payload.bytes;
    hashedFiles.push({
      path: relativePath,
      bytes: payload.bytes,
      sha256: digest,
      sizeBytes: payload.bytes.length,
    });
    item.included = true;
    item.sha256 = digest;
    item.originalSha256 = artifact.sha256;
    item.bundlePath = relativePath;
    item.bundleSizeBytes = payload.bytes.length;
    if (tier === 'T2') item.redacted = true;
    if (tier === 'T3') {
      item.encrypted = true;
      item.keyId = payload.keyId;
      item.keyExpiresAt = payload.keyExpiresAt;
    }
    items.push(item);
  }

  const addExcluded = (entry: BundleExcludedEntry) => {
    if (!excluded.some((existing) => existing.id === entry.id && existing.reason === entry.reason)) {
      excluded.push(entry);
    }
  };
  for (const entry of sizeGuard.excluded) addExcluded(entry);
  for (const entry of extraExcluded) addExcluded(entry);

  const documents: BundleManifestDocument[] = [];
  for (const doc of input.documents) {
    const digest = sha256Hex(doc.bytes);
    files[doc.name] = doc.bytes;
    documents.push({ name: doc.name, sizeBytes: doc.bytes.length, sha256: digest });
    hashedFiles.push({
      path: doc.name,
      bytes: doc.bytes,
      sha256: digest,
      sizeBytes: doc.bytes.length,
    });
  }

  const manifest: BundleManifest = {
    schemaVersion: '1.0',
    generatedAt: input.generatedAt,
    app: { name: APP_NAME, version: APP_VERSION },
    limits: {
      maxFiles: MAX_INTAKE_FILES,
      maxFileBytes: MAX_FILE_SIZE_BYTES,
      maxNarrativeChars: STATEMENT_MAX_CHARS,
    },
    statement: {
      characterCount: input.caseRecord.statement.length,
      limit: STATEMENT_MAX_CHARS,
    },
    documents,
    items,
    excluded,
    ...(items.some((item) => item.encrypted)
      ? {
          keyHandling:
            'T3 files use AES-256-GCM. The decryption key is not inside this bundle. The sender must share the key separately; it expires at keyExpiresAt and is kept only in the sender’s local export details.',
        }
      : {}),
  };

  const manifestBytes = strToU8(JSON.stringify(manifest, null, 2));
  files['manifest.json'] = manifestBytes;

  const hashesText =
    hashedFiles.map((entry) => `${entry.sha256}  ${entry.path}`).join('\n') +
    (hashedFiles.length > 0 ? '\n' : '');
  files['hashes.txt'] = strToU8(hashesText);

  const verifyEntries: VerifyFileEntry[] = hashedFiles.map((entry) => ({
    path: entry.path,
    sha256: entry.sha256,
    sizeBytes: entry.sizeBytes,
  }));
  const verifyHtml = buildVerifyHtml(verifyEntries);
  files['verify.html'] = strToU8(verifyHtml);

  const zipBytes = zipSync(files, { level: 6 });
  return { zipBytes, files, manifest, hashesText, verifyHtml, sizeGuard };
}

const REASON_TEXT: Record<string, string> = {
  'over-10mb': 'Larger than 10 MB, so it cannot be included.',
  'over-10-file-limit': 'Left out because the bundle is at the 10-file limit.',
  'redaction-missing': 'No redacted preview was created for this item yet.',
  'redaction-unavailable-type': 'Redaction is not available for this file type; only PNG screenshots can be redacted.',
  'redaction-failed': 'The redacted preview could not be created from this image.',
  'redacted-preview-required': 'A redacted preview is required before this item can be included.',
  'encryption-required': 'A time-limited encrypted copy is required before this item can be included.',
  'file-unavailable': 'The private copy could not be read.',
  'left-out-by-user': 'You chose not to include this item.',
};

export function describeExclusionReason(reason: string): string {
  return REASON_TEXT[reason] ?? 'This item was not included.';
}
