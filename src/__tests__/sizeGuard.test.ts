import { describe, expect, it } from '@jest/globals';

import { createDefaultCaseRecord } from '../schemas/case';
import { MAX_FILE_SIZE_BYTES } from '../schemas/intake';
import {
  buildComplaintBundle,
  type BundleArtifactInput,
} from '../services/bundleService';
import { buildMinimalPdf } from '../services/pdfMinimal';
import type { RenderedPdf } from '../services/pdfService';
import {
  contentPriorityScore,
  evaluateSizeGuard,
  type SizeGuardCandidate,
} from '../services/sizeGuard';

function candidate(
  index: number,
  overrides: Partial<SizeGuardCandidate> = {},
): SizeGuardCandidate {
  return {
    id: `art_${String(index).padStart(2, '0')}`,
    fileName: `file-${index}.png`,
    sourceType: 'screenshot_photo',
    sizeBytes: 1000,
    quality: 'low',
    importedAt: `2026-12-${String((index % 20) + 1).padStart(2, '0')}T10:00:00.000Z`,
    privacyTier: 'T4',
    ...overrides,
  };
}

const documents: RenderedPdf[] = [
  ['statement.pdf', 'Statement'],
  ['timeline.pdf', 'Timeline'],
  ['evidence-index.pdf', 'Evidence index'],
  ['legal-notes.pdf', 'Legal notes'],
].map(([name, title]) => ({
  name: name as RenderedPdf['name'],
  title: title ?? '',
  bytes: buildMinimalPdf(title ?? '', 'Document body'),
  renderer: 'fallback',
}));

describe('official-limit size guard', () => {
  it('uses priority: chat export/document first, then higher quality, then earlier import', () => {
    const lowChat = candidate(1, { sourceType: 'chat_export', quality: 'low' });
    const highDoc = candidate(2, { sourceType: 'document', quality: 'high' });
    const highShot = candidate(3, { sourceType: 'screenshot_photo', quality: 'high' });
    const highShotLater = candidate(4, {
      sourceType: 'screenshot_photo',
      quality: 'high',
      importedAt: '2026-12-19T10:00:00.000Z',
    });
    expect(contentPriorityScore(lowChat)).toBeGreaterThan(contentPriorityScore(highDoc));
    expect(contentPriorityScore(highDoc)).toBeGreaterThan(contentPriorityScore(highShot));

    const result = evaluateSizeGuard([highShotLater, highShot, highDoc, lowChat], {
      documentCount: 4,
    });
    expect(result.slots).toBe(6);
    expect(result.includedIds).toEqual([lowChat.id, highDoc.id, highShot.id, highShotLater.id]);
    expect(result.excluded).toEqual([]);
  });

  it('leaves out files over 10 MB and reports why', () => {
    const big = candidate(1, { sizeBytes: MAX_FILE_SIZE_BYTES + 1 });
    const atLimit = candidate(2, { sizeBytes: MAX_FILE_SIZE_BYTES });
    const result = evaluateSizeGuard([big, atLimit], { documentCount: 4 });
    expect(result.overSizeIds).toEqual([big.id]);
    expect(result.includedIds).toEqual([atLimit.id]);
    expect(result.excluded).toEqual([
      { id: big.id, fileName: big.fileName, reason: 'over-10mb' },
    ]);
    expect(result.warnings).toContain('file-too-large');
  });

  it('reduces a 20-item scenario to 6 evidence slots (10 files with the four PDFs) without silent loss', () => {
    const candidates: SizeGuardCandidate[] = [];
    for (let index = 1; index <= 20; index += 1) {
      let sourceType = 'screenshot_photo';
      if (index <= 5) sourceType = 'chat_export';
      else if (index <= 10) sourceType = 'document';
      candidates.push(
        candidate(index, {
          sourceType,
          quality: index % 3 === 0 ? 'high' : index % 3 === 1 ? 'medium' : 'low',
        }),
      );
    }
    const result = evaluateSizeGuard(candidates, { documentCount: 4 });
    expect(result.slots).toBe(6);
    expect(result.includedIds).toHaveLength(6);
    expect(result.includedIds.length + result.excluded.length).toBe(20);
    expect(result.excluded.every((entry) => entry.reason === 'over-10-file-limit')).toBe(true);
    expect(result.overFileLimit).toBe(true);
    expect(result.warnings).toContain('over-file-limit');
    const includedSet = new Set(result.includedIds);
    const keptSources = candidates
      .filter((item) => includedSet.has(item.id))
      .map((item) => item.sourceType);
    expect(keptSources.every((type) => type === 'chat_export' || type === 'document')).toBe(true);
  });

  it('lets the user override the suggestion and records left-out items honestly', () => {
    const first = candidate(1, { sourceType: 'chat_export', quality: 'high' });
    const second = candidate(2, { sourceType: 'screenshot_photo', quality: 'high' });
    const third = candidate(3, { sourceType: 'document', quality: 'high' });
    const result = evaluateSizeGuard([first, second, third], {
      documentCount: 4,
      selectedIds: [second.id],
    });
    expect(result.includedIds).toEqual([second.id]);
    expect(result.excluded.map((entry) => entry.reason)).toEqual([
      'left-out-by-user',
      'left-out-by-user',
    ]);
    expect(result.excluded.map((entry) => entry.id)).toEqual([first.id, third.id]);
    expect(result.warnings).toContain('left-out-by-choice');
  });

  it('never submits more than 6 evidence files even if the user selects more', () => {
    const candidates = Array.from({ length: 8 }, (_, index) =>
      candidate(index + 1, { sourceType: index < 2 ? 'chat_export' : 'screenshot_photo' }),
    );
    const result = evaluateSizeGuard(candidates, {
      documentCount: 4,
      selectedIds: candidates.map((item) => item.id),
    });
    expect(result.includedIds).toHaveLength(6);
    expect(result.excluded.filter((entry) => entry.reason === 'over-10-file-limit')).toHaveLength(2);
  });
});

describe('bundle builder size-guard enforcement', () => {
  function artifact(index: number, sourceType: string): BundleArtifactInput {
    return {
      id: `art_${String(index).padStart(2, '0')}`,
      fileName: `file-${index}.bin`,
      sourceType,
      mimeType: 'application/octet-stream',
      sizeBytes: 100,
      sha256: String(index % 10).padStart(64, 'e'),
      privacyTier: 'T4',
      quality: 'high',
      importedAt: `2026-12-${String((index % 20) + 1).padStart(2, '0')}T10:00:00.000Z`,
    };
  }

  it('reduces 20 requested items to the hard limit and lists every exclusion in the manifest', () => {
    const artifacts: BundleArtifactInput[] = [];
    const payloads = [];
    for (let index = 1; index <= 20; index += 1) {
      const type = index <= 4 ? 'chat_export' : index <= 8 ? 'document' : 'screenshot_photo';
      artifacts.push(artifact(index, type));
      payloads.push({
        artifactId: `art_${String(index).padStart(2, '0')}`,
        bytes: new Uint8Array([index, index + 1, index + 2]),
      });
    }
    const bundle = buildComplaintBundle({
      caseRecord: createDefaultCaseRecord('2026-12-20T10:00:00.000Z'),
      artifacts,
      evidencePayloads: payloads,
      documents,
      generatedAt: '2026-12-21T12:00:00.000Z',
    });

    const included = bundle.manifest.items.filter((item) => item.included);
    expect(included).toHaveLength(6);
    expect(bundle.manifest.documents).toHaveLength(4);
    expect(bundle.manifest.excluded).toHaveLength(14);
    expect(bundle.manifest.excluded.every((entry) => entry.reason === 'over-10-file-limit')).toBe(true);
    expect(included.length + bundle.manifest.excluded.length).toBe(20);
    expect(bundle.sizeGuard.includedIds).toHaveLength(6);
  });

  it('hard-blocks a file over 10 MB even if the caller tries to include it', () => {
    const big: BundleArtifactInput = {
      ...artifact(1, 'document'),
      fileName: 'huge.bin',
    };
    const bundle = buildComplaintBundle({
      caseRecord: createDefaultCaseRecord('2026-12-20T10:00:00.000Z'),
      artifacts: [big],
      evidencePayloads: [
        { artifactId: big.id, bytes: new Uint8Array(MAX_FILE_SIZE_BYTES + 1) },
      ],
      documents,
      generatedAt: '2026-12-21T12:00:00.000Z',
    });
    expect(bundle.manifest.items[0]?.included).toBe(false);
    expect(bundle.manifest.excluded).toEqual([
      { id: big.id, fileName: 'huge.bin', reason: 'over-10mb' },
    ]);
    expect(Object.keys(bundle.files).some((path) => path.startsWith('evidence/'))).toBe(false);
  });
});
