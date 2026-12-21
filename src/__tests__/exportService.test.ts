import { describe, expect, it, jest } from '@jest/globals';

import { createDefaultCaseRecord } from '../schemas/case';
import type { ArtifactDraft } from '../schemas/intake';
import {
  createComplaintBundle,
  shareBundleFile,
} from '../services/exportService';
import { buildMinimalPdf } from '../services/pdfMinimal';

function makeArtifact(index: number): ArtifactDraft {
  return {
    id: `art_${index}`,
    sourceType: 'screenshot_photo',
    sourceMethod: 'gallery',
    fileName: `shot-${index}.png`,
    mimeType: 'image/png',
    sizeBytes: 2048,
    localUri: `file:///private/evidence/intake/shot-${index}.png`,
    importedAt: '2026-12-20T10:00:00.000Z',
    status: 'ready',
    sha256: String(index).padStart(64, 'f'),
  };
}

describe('export service orchestration', () => {
  it('renders PDFs, builds and writes a bundle, and records an export audit action', async () => {
    const writeZip = jest.fn<(fileName: string, dirName: string, bytes: Uint8Array) => Promise<string>>(
      async () => 'file:///private/exports/bundle/complaint-bundle.zip',
    );
    const appendAudit = jest.fn<(action: string) => Promise<void>>(async () => undefined);
    const renderHtml = jest.fn(async () => buildMinimalPdf('PDF', 'Rendered'));
    const prepareEvidence = jest.fn(async () => ({ payloads: [] }));

    const meta = await createComplaintBundle({
      caseRecord: createDefaultCaseRecord('2026-12-20T10:00:00.000Z'),
      events: [],
      items: [makeArtifact(1)],
      language: 'en',
      generatedAt: '2026-12-21T12:00:00.000Z',
      deps: { renderHtml, loadFontBase64: async () => null, writeZip, appendAudit, prepareEvidence },
    });

    expect(renderHtml).toHaveBeenCalledTimes(4);
    expect(writeZip).toHaveBeenCalledTimes(1);
    expect(writeZip.mock.calls[0]?.[0]).toBe('complaint-bundle.zip');
    expect(appendAudit).toHaveBeenCalledWith('exported');
    expect(meta.uri).toBe('file:///private/exports/bundle/complaint-bundle.zip');
    expect(meta.sizeBytes).toBeGreaterThan(100);
    expect(meta.manifest.items).toHaveLength(1);
    expect(meta.manifest.items[0]?.privacyTier).toBe('T1');
    expect(meta.manifest.items[0]?.included).toBe(false);
    expect(meta.files['manifest.json']).toBeDefined();
    expect(meta.files['verify.html']).toBeDefined();
  });
});

describe('share sheet service', () => {
  it('opens the share sheet for the ZIP and keeps the bundle on success', async () => {
    const share = jest.fn<(uri: string, mimeType: string) => Promise<void>>(async () => undefined);
    const result = await shareBundleFile('file:///private/complaint-bundle.zip', {
      isAvailable: async () => true,
      share,
    });
    expect(result.status).toBe('shared');
    expect(share).toHaveBeenCalledWith('file:///private/complaint-bundle.zip', 'application/zip');
  });

  it('returns a clear status when sharing is unavailable or fails', async () => {
    expect(
      (
        await shareBundleFile('file:///private/complaint-bundle.zip', {
          isAvailable: async () => false,
        })
      ).status,
    ).toBe('unavailable');
    expect(
      (
        await shareBundleFile('file:///private/complaint-bundle.zip', {
          isAvailable: async () => true,
          share: async () => {
            throw new Error('cancelled');
          },
        })
      ).status,
    ).toBe('failed');
  });
});
