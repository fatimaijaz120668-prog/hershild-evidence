import { Directory, File, Paths } from 'expo-file-system';

import type { CaseRecord } from '../schemas/case';
import type { Language } from '../schemas/consent';
import type { ArtifactDraft } from '../schemas/intake';
import type { TimelineEvent } from '../schemas/timeline';
import {
  buildComplaintBundle,
  type BundleArtifactInput,
  type BundleEvidencePayload,
  type BundleExcludedEntry,
  type BundleManifest,
  type BuiltBundle,
} from './bundleService';
import {
  renderCasePdfDocuments,
  type PdfServiceDeps,
  type RenderedPdf,
} from './pdfService';
import type { PdfEvidenceItem } from './pdfTemplates';
import type { SizeGuardResult } from './sizeGuard';

export interface ExportServiceDeps extends PdfServiceDeps {
  prepareEvidence?: (input: {
    artifacts: BundleArtifactInput[];
    items: ArtifactDraft[];
  }) => Promise<{
    payloads: BundleEvidencePayload[];
    extraExcluded?: BundleExcludedEntry[];
    keyMetadata?: Array<{
      keyId: string;
      keyBase64: string;
      keyExpiresAt: string;
      artifactId: string;
    }>;
  }>;
  writeZip?: (fileName: string, dirName: string, bytes: Uint8Array) => Promise<string>;
  appendAudit?: (action: 'exported') => Promise<void>;
}

export interface ExportBundleMeta {
  uri: string;
  fileName: string;
  sizeBytes: number;
  generatedAt: string;
  manifest: BundleManifest;
  files: Record<string, Uint8Array>;
  bundle: BuiltBundle;
  sizeGuard: SizeGuardResult;
  keyMetadata?: Array<{
    keyId: string;
    keyBase64: string;
    keyExpiresAt: string;
    artifactId: string;
  }>;
}

export interface CreateBundleInput {
  caseRecord: CaseRecord;
  events: TimelineEvent[];
  items: ArtifactDraft[];
  language: Language;
  generatedAt?: string;
  selectedIds?: string[] | null;
  deps?: ExportServiceDeps;
}

export function buildBundleArtifacts(items: ArtifactDraft[]): BundleArtifactInput[] {
  return items.map((item) => ({
    id: item.id,
    fileName: item.fileName,
    sourceType: item.sourceType,
    mimeType: item.mimeType,
    sizeBytes: item.sizeBytes,
    sha256: item.sha256,
    privacyTier: item.privacyTier ?? 'T1',
    quality: item.quality ?? null,
    qualityReason: item.qualityReason ?? null,
    eventTime: null,
    description: item.description ?? '',
    importedAt: item.importedAt,
  }));
}

function toPdfEvidence(artifacts: BundleArtifactInput[]): PdfEvidenceItem[] {
  return artifacts.map((artifact) => ({
    fileName: artifact.fileName,
    sourceType: artifact.sourceType,
    privacyTier: artifact.privacyTier ?? 'T1',
    quality: artifact.quality ?? null,
    sha256: artifact.sha256,
    description: artifact.description ?? '',
    eventTime: artifact.eventTime ?? null,
  }));
}

async function defaultWriteZip(
  fileName: string,
  dirName: string,
  bytes: Uint8Array,
): Promise<string> {
  const directory = new Directory(Paths.document, 'exports', dirName);
  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }
  const target = new File(directory, fileName);
  if (target.exists) {
    target.delete();
  }
  await target.write(bytes);
  return target.uri;
}

/**
 * Generates the four PDFs, applies the caller's privacy/redaction/encryption
 * preparation, builds complaint-bundle.zip and stores it under app-private
 * exports. No network is used.
 */
export async function createComplaintBundle(
  input: CreateBundleInput,
): Promise<ExportBundleMeta> {
  const deps = input.deps ?? {};
  const generatedAt = input.generatedAt ?? new Date().toISOString();
  const artifacts = buildBundleArtifacts(input.items);
  const renderedPdfs: RenderedPdf[] = await renderCasePdfDocuments(
    {
      caseRecord: input.caseRecord,
      events: input.events,
      evidence: toPdfEvidence(artifacts),
      generatedAt,
      language: input.language,
    },
    deps,
  );

  let payloads: BundleEvidencePayload[] = [];
  let extraExcluded: BundleExcludedEntry[] = [];
  let keyMetadata: ExportBundleMeta['keyMetadata'];
  if (deps.prepareEvidence) {
    const prepared = await deps.prepareEvidence({ artifacts, items: input.items });
    payloads = prepared.payloads;
    extraExcluded = prepared.extraExcluded ?? [];
    keyMetadata = prepared.keyMetadata;
  }

  const bundle = buildComplaintBundle({
    caseRecord: input.caseRecord,
    artifacts,
    evidencePayloads: payloads,
    documents: renderedPdfs,
    generatedAt,
    extraExcluded,
    selectedIds: input.selectedIds ?? null,
  });

  const fileName = 'complaint-bundle.zip';
  const dirName = `bundle-${generatedAt.replace(/[^0-9]/g, '').slice(0, 14) || 'export'}`;
  const writer = deps.writeZip ?? defaultWriteZip;
  const uri = await writer(fileName, dirName, bundle.zipBytes);

  try {
    await deps.appendAudit?.('exported');
  } catch {
    // Audit logging is best effort and never blocks a completed export.
  }

  return {
    uri,
    fileName,
    sizeBytes: bundle.zipBytes.length,
    generatedAt,
    manifest: bundle.manifest,
    files: bundle.files,
    bundle,
    sizeGuard: bundle.sizeGuard,
    keyMetadata,
  };
}

export type ShareOutcome = 'shared' | 'unavailable' | 'failed';

export interface ShareDeps {
  isAvailable?: () => Promise<boolean>;
  share?: (uri: string, mimeType: string) => Promise<void>;
}

async function defaultShare(uri: string, mimeType: string): Promise<void> {
  const Sharing = await import('expo-sharing');
  await Sharing.shareAsync(uri, {
    mimeType,
    dialogTitle: 'Share complaint bundle',
  });
}

/**
 * Opens the Android share sheet for the ZIP. Cancelling is safe: the bundle
 * stays in app-private exports and is never uploaded by this app.
 */
export async function shareBundleFile(
  uri: string,
  deps: ShareDeps = {},
): Promise<{ status: ShareOutcome }> {
  try {
    const available = deps.isAvailable
      ? await deps.isAvailable()
      : await (await import('expo-sharing')).isAvailableAsync();
    if (!available) {
      return { status: 'unavailable' };
    }
    await (deps.share ?? defaultShare)(uri, 'application/zip');
    return { status: 'shared' };
  } catch {
    return { status: 'failed' };
  }
}
