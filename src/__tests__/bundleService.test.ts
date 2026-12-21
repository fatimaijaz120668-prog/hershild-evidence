import { describe, expect, it } from '@jest/globals';
import { strFromU8, unzipSync } from 'fflate';

import { createDefaultCaseRecord } from '../schemas/case';
import {
  buildComplaintBundle,
  describeExclusionReason,
  type BundleArtifactInput,
} from '../services/bundleService';
import { buildMinimalPdf } from '../services/pdfMinimal';
import type { RenderedPdf } from '../services/pdfService';
import { sha256Hex } from '../services/sha256';
import { evaluateVerification, type VerifyFileEntry } from '../services/verifyTemplate';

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

function artifact(index: number, overrides: Partial<BundleArtifactInput> = {}): BundleArtifactInput {
  return {
    id: `art_${index}`,
    fileName: `file-${index}.png`,
    sourceType: 'screenshot_photo',
    mimeType: 'image/png',
    sizeBytes: 1000,
    sha256: String(index).padStart(64, 'b'),
    privacyTier: 'T4',
    quality: 'low',
    qualityReason: 'Screenshots are easier to alter; keep the original chat export too.',
    eventTime: null,
    description: 'My note',
    ...overrides,
  };
}

describe('complaint bundle builder', () => {
  it('builds the ZIP, manifest, hashes and offline verifier from actual bytes', () => {
    const redactedBytes = new Uint8Array([1, 2, 3, 4]);
    const encryptedBytes = new Uint8Array([9, 8, 7, 6, 5]);
    const fullBytes = new Uint8Array([4, 4, 4]);
    const artifacts = [
      artifact(1, { privacyTier: 'T4' }),
      artifact(2, { privacyTier: 'T0', fileName: 'meta.png' }),
      artifact(3, { privacyTier: 'T1', fileName: 'hashed.png' }),
      artifact(4, { privacyTier: 'T2', fileName: 'redacted.png' }),
      artifact(5, { privacyTier: 'T3', fileName: 'secret.png' }),
      artifact(6, { privacyTier: 'T4', fileName: 'full.png' }),
    ];
    const bundle = buildComplaintBundle({
      caseRecord: {
        ...createDefaultCaseRecord('2026-12-20T10:00:00.000Z'),
        name: 'My case',
        statement: 'My statement',
      },
      artifacts,
      evidencePayloads: [
        { artifactId: 'art_4', bytes: redactedBytes, redacted: true },
        {
          artifactId: 'art_5',
          bytes: encryptedBytes,
          encrypted: true,
          keyId: 'key_123',
          keyExpiresAt: '2026-12-28T10:00:00.000Z',
        },
        { artifactId: 'art_6', bytes: fullBytes },
      ],
      documents,
      generatedAt: '2026-12-21T12:00:00.000Z',
    });

    const unzipped = unzipSync(bundle.zipBytes);
    expect(Object.keys(unzipped).sort()).toEqual(
      [
        'evidence/full.png',
        'evidence/redacted.png',
        'evidence/secret.png.enc',
        'evidence-index.pdf',
        'hashes.txt',
        'legal-notes.pdf',
        'manifest.json',
        'statement.pdf',
        'timeline.pdf',
        'verify.html',
      ].sort(),
    );
    expect(bundle.manifest.documents.map((doc) => doc.name)).toEqual([
      'statement.pdf',
      'timeline.pdf',
      'evidence-index.pdf',
      'legal-notes.pdf',
    ]);

    const items = Object.fromEntries(bundle.manifest.items.map((item) => [item.id, item]));
    expect(items.art_2?.sha256).toBeUndefined();
    expect(items.art_2?.included).toBe(false);
    expect(items.art_3?.sha256).toBe('3'.padStart(64, 'b'));
    expect(items.art_3?.included).toBe(false);
    expect(items.art_4?.included).toBe(true);
    expect(items.art_4?.redacted).toBe(true);
    expect(items.art_4?.sha256).toBe(sha256Hex(redactedBytes));
    expect(items.art_4?.originalSha256).toBe('4'.padStart(64, 'b'));
    expect(items.art_5?.encrypted).toBe(true);
    expect(items.art_5?.keyId).toBe('key_123');
    expect(items.art_5?.bundlePath).toBe('evidence/secret.png.enc');
    expect(items.art_6?.bundlePath).toBe('evidence/full.png');

    const hashesLines = strFromU8(unzipped['hashes.txt'] ?? new Uint8Array())
      .trim()
      .split('\n');
    expect(hashesLines).toHaveLength(7);
    for (const line of hashesLines) {
      const [digest, path] = line.split('  ');
      expect(path && digest).toBeTruthy();
      if (path) {
        const bytes = unzipped[path];
        expect(bytes).toBeDefined();
        expect(digest).toBe(sha256Hex(bytes ?? new Uint8Array()));
      }
    }

    const verifyHtml = strFromU8(unzipped['verify.html'] ?? new Uint8Array());
    expect(verifyHtml).toContain('crypto.subtle.digest');
    expect(verifyHtml).not.toMatch(/https?:\/\/|\bfetch\(|XMLHttpRequest/);
    expect(verifyHtml).toContain('evidence/full.png');
    expect(strFromU8(unzipped['manifest.json'] ?? new Uint8Array())).toContain('"schemaVersion": "1.0"');
  });

  it('honestly excludes tier items whose required redacted/encrypted copy or file is missing', () => {
    const bundle = buildComplaintBundle({
      caseRecord: createDefaultCaseRecord('2026-12-20T10:00:00.000Z'),
      artifacts: [
        artifact(1, { privacyTier: 'T2' }),
        artifact(2, { privacyTier: 'T3' }),
        artifact(3, { privacyTier: 'T4' }),
      ],
      evidencePayloads: [{ artifactId: 'art_1', bytes: new Uint8Array([1]), redacted: false }],
      documents,
      generatedAt: '2026-12-21T12:00:00.000Z',
      extraExcluded: [{ id: 'art_9', fileName: 'huge.bin', reason: 'over-10mb' }],
    });
    expect(bundle.manifest.excluded).toEqual([
      { id: 'art_1', fileName: 'file-1.png', reason: 'redacted-preview-required' },
      { id: 'art_2', fileName: 'file-2.png', reason: 'encryption-required' },
      { id: 'art_3', fileName: 'file-3.png', reason: 'file-unavailable' },
      { id: 'art_9', fileName: 'huge.bin', reason: 'over-10mb' },
    ]);
    expect(bundle.manifest.items.every((item) => item.included === false)).toBe(true);
    expect(Object.keys(bundle.files).some((path) => path.startsWith('evidence/'))).toBe(false);
    expect(describeExclusionReason('over-10mb')).toContain('10 MB');
  });

  it('flags one changed byte in the verifier logic while other files pass', () => {
    const bundle = buildComplaintBundle({
      caseRecord: createDefaultCaseRecord('2026-12-20T10:00:00.000Z'),
      artifacts: [artifact(1, { privacyTier: 'T4', fileName: 'full.png' })],
      evidencePayloads: [{ artifactId: 'art_1', bytes: new Uint8Array([1, 2, 3]) }],
      documents,
      generatedAt: '2026-12-21T12:00:00.000Z',
    });
    const expected: VerifyFileEntry[] = bundle.hashesText
      .trim()
      .split('\n')
      .map((line) => {
        const [sha256, path] = line.split('  ');
        return { path: path ?? '', sha256: sha256 ?? '', sizeBytes: 0 };
      });
    const actual: Record<string, string> = {};
    for (const entry of expected) {
      actual[entry.path] = entry.sha256;
    }
    const tamperedPath = 'evidence/full.png';
    const tampered = bundle.files[tamperedPath]?.slice() ?? new Uint8Array();
    tampered[0] = (tampered[0] ?? 0) ^ 0xff;
    actual[tamperedPath] = sha256Hex(tampered);
    delete actual['statement.pdf'];

    const results = evaluateVerification(expected, actual);
    expect(results.find((result) => result.path === tamperedPath)?.status).toBe('fail');
    expect(results.find((result) => result.path === 'timeline.pdf')?.status).toBe('pass');
    expect(results.find((result) => result.path === 'statement.pdf')?.status).toBe('missing');
  });
});
