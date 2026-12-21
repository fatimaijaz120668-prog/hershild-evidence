import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';

import type { ArtifactDraft } from '../schemas/intake';
import type { PrivacyTier } from '../schemas/privacy';
import type {
  BundleArtifactInput,
  BundleEvidencePayload,
  BundleExcludedEntry,
} from './bundleService';
import {
  createT3EncryptedPayload,
  generateT3Key,
  type RandomBytesSource,
  type T3KeyMetadata,
} from './privacyCrypto';
import { PngRedactionError, redactPng } from './pngRedaction';

/**
 * Every artifact starts at T1 (hash + timestamp metadata). This includes
 * intimate or private media: the full original is never shared unless the user
 * explicitly chooses T4 later.
 */
export function defaultPrivacyTier(_artifact?: {
  mimeType?: string;
  sourceType?: string;
}): PrivacyTier {
  return 'T1';
}

/** T4 requires an explicit confirmation when moving away from the default. */
export function requiresExplicitT4(previousTier: PrivacyTier, nextTier: PrivacyTier): boolean {
  return nextTier === 'T4' && previousTier !== 'T4';
}

export interface PreparePrivacyDeps {
  readFileBytes?: (uri: string) => Promise<Uint8Array>;
  randomBytes?: RandomBytesSource;
  now?: string;
}

export interface PreparedPrivacyEvidence {
  payloads: BundleEvidencePayload[];
  extraExcluded: BundleExcludedEntry[];
  keyMetadata: T3KeyMetadata[];
}

async function defaultReadFileBytes(uri: string): Promise<Uint8Array> {
  const file = new File(uri);
  return file.bytes();
}

async function defaultRandomBytes(length: number): Promise<Uint8Array> {
  return Crypto.getRandomBytesAsync(length);
}

function isPngItem(item: ArtifactDraft): boolean {
  const lower = item.fileName.toLowerCase();
  return item.mimeType === 'image/png' || lower.endsWith('.png');
}

function redactedFileName(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  const stem = dot > 0 ? fileName.slice(0, dot) : fileName;
  return `${stem}.redacted.png`;
}

/**
 * Prepares the actual evidence files for the bundle according to each
 * artifact's tier:
 * - T0/T1: no file is added.
 * - T2: PNG preview with black redaction boxes only.
 * - T3: AES-256-GCM encrypted file; key stays in local export metadata.
 * - T4: full original private copy.
 */
export async function preparePrivacyEvidence(
  input: {
    artifacts: BundleArtifactInput[];
    items: ArtifactDraft[];
  },
  deps: PreparePrivacyDeps = {},
): Promise<PreparedPrivacyEvidence> {
  const readFileBytes = deps.readFileBytes ?? defaultReadFileBytes;
  const randomBytes = deps.randomBytes ?? defaultRandomBytes;
  const now = deps.now ?? new Date().toISOString();
  const itemById = new Map(input.items.map((item) => [item.id, item]));
  const payloads: BundleEvidencePayload[] = [];
  const extraExcluded: BundleExcludedEntry[] = [];
  const keyMetadata: T3KeyMetadata[] = [];

  for (const artifact of input.artifacts) {
    const tier = artifact.privacyTier ?? 'T1';
    if (tier === 'T0' || tier === 'T1') {
      continue;
    }
    const item = itemById.get(artifact.id);
    if (!item) {
      extraExcluded.push({
        id: artifact.id,
        fileName: artifact.fileName,
        reason: 'file-unavailable',
      });
      continue;
    }

    if (tier === 'T2') {
      if (!isPngItem(item)) {
        extraExcluded.push({
          id: artifact.id,
          fileName: artifact.fileName,
          reason: 'redaction-unavailable-type',
        });
        continue;
      }
      const boxes = item.redactionBoxes ?? [];
      if (boxes.length === 0) {
        extraExcluded.push({
          id: artifact.id,
          fileName: artifact.fileName,
          reason: 'redaction-missing',
        });
        continue;
      }
      try {
        const sourceBytes = await readFileBytes(item.localUri);
        const redacted = redactPng(sourceBytes, boxes);
        payloads.push({
          artifactId: artifact.id,
          bytes: redacted,
          fileName: redactedFileName(item.fileName),
          redacted: true,
        });
      } catch (caught) {
        extraExcluded.push({
          id: artifact.id,
          fileName: artifact.fileName,
          reason: caught instanceof PngRedactionError ? 'redaction-failed' : 'file-unavailable',
        });
      }
      continue;
    }

    let sourceBytes: Uint8Array;
    try {
      sourceBytes = await readFileBytes(item.localUri);
    } catch {
      extraExcluded.push({
        id: artifact.id,
        fileName: artifact.fileName,
        reason: 'file-unavailable',
      });
      continue;
    }

    if (tier === 'T3') {
      const metadata = await generateT3Key({
        artifactId: artifact.id,
        now,
        randomBytes,
      });
      const encrypted = await createT3EncryptedPayload({
        plaintext: sourceBytes,
        keyBase64: metadata.keyBase64,
        randomBytes,
      });
      keyMetadata.push(metadata);
      payloads.push({
        artifactId: artifact.id,
        bytes: encrypted,
        fileName: item.fileName,
        encrypted: true,
        keyId: metadata.keyId,
        keyExpiresAt: metadata.keyExpiresAt,
      });
      continue;
    }

    payloads.push({ artifactId: artifact.id, bytes: sourceBytes });
  }

  return { payloads, extraExcluded, keyMetadata };
}
