import { describe, expect, it, jest } from '@jest/globals';

import {
  copyPickedFileToPrivateStorage,
  deletePrivateCopy,
  IntakeError,
  recheckPrivateCopySha256,
  type IntakeFileSystem,
} from '../services/intakeService';
import { sha256Hex } from '../services/sha256';

interface FakeFile {
  size: number;
  bytes: Uint8Array;
}

function makeFakeFileSystem(options?: {
  copyError?: boolean;
  reportedDestinationSize?: number | null;
  readError?: boolean;
}) {
  const sourceBytes = Uint8Array.from({ length: 2048 }, (_, index) => index % 251);
  const files = new Map<string, FakeFile>([
    ['content://source/1', { size: 2048, bytes: sourceBytes }],
    ['content://source/empty', { size: 0, bytes: new Uint8Array(0) }],
  ]);
  const copies: Array<{ source: string; destination: string }> = [];
  const removed: string[] = [];

  const fileSystem: IntakeFileSystem = {
    createDestination: (storedFileName) =>
      `file:///private/evidence/intake/${storedFileName}`,
    getSize: (uri) => {
      if (uri.startsWith('file:///private/evidence/intake/') && options?.reportedDestinationSize !== undefined) {
        return options.reportedDestinationSize;
      }
      return files.get(uri)?.size ?? null;
    },
    copy: jest.fn(async (source: string, destination: string) => {
      if (options?.copyError) {
        files.set(destination, { size: 1, bytes: new Uint8Array(1) });
        throw new Error('disk full');
      }
      const sourceFile = files.get(source);
      if (!sourceFile) {
        throw new Error('source missing');
      }
      copies.push({ source, destination });
      files.set(destination, { size: sourceFile.size, bytes: sourceFile.bytes });
    }),
    remove: (uri) => {
      removed.push(uri);
      files.delete(uri);
    },
    readChunk: async (uri, offset, length) => {
      if (options?.readError) {
        throw new Error('hash read failed');
      }
      const file = files.get(uri);
      if (!file) {
        throw new Error('file missing');
      }
      return file.bytes.subarray(offset, offset + length);
    },
  };

  return { fileSystem, files, copies, removed };
}

describe('intake copy service', () => {
  it('copies a picked file into app-private storage and returns a ready draft', async () => {
    const { fileSystem, files, copies } = makeFakeFileSystem();

    const draft = await copyPickedFileToPrivateStorage({
      file: { uri: 'content://source/1', fileName: 'screenshot.png', mimeType: 'image/png', sizeBytes: 2048 },
      sourceType: 'screenshot_photo',
      sourceMethod: 'gallery',
      existingCount: 0,
      now: '2026-12-20T10:00:00.000Z',
      id: 'art_1',
      fileSystem,
    });

    expect(copies).toEqual([
      {
        source: 'content://source/1',
        destination: 'file:///private/evidence/intake/20261220100000-art_1.png',
      },
    ]);
    const expectedHash = sha256Hex(Uint8Array.from({ length: 2048 }, (_, index) => index % 251));
    expect(draft).toEqual({
      id: 'art_1',
      sourceType: 'screenshot_photo',
      sourceMethod: 'gallery',
      fileName: 'screenshot.png',
      mimeType: 'image/png',
      sizeBytes: 2048,
      localUri: 'file:///private/evidence/intake/20261220100000-art_1.png',
      importedAt: '2026-12-20T10:00:00.000Z',
      status: 'ready',
      sha256: expectedHash,
    });
    expect(files.get('content://source/1')?.size).toBe(2048);
    expect(files.get(draft.localUri)?.size).toBe(2048);
    expect(files.get(draft.localUri)?.bytes).toEqual(files.get('content://source/1')?.bytes);
  });

  it('rejects empty and oversized files before copying', async () => {
    const { fileSystem, copies } = makeFakeFileSystem();

    await expect(
      copyPickedFileToPrivateStorage({
        file: { uri: 'content://source/empty', fileName: 'empty.png', mimeType: 'image/png', sizeBytes: 0 },
        sourceType: 'screenshot_photo',
        sourceMethod: 'gallery',
        existingCount: 0,
        id: 'art_empty',
        fileSystem,
      }),
    ).rejects.toMatchObject({ name: 'IntakeError', code: 'empty_file' });

    await expect(
      copyPickedFileToPrivateStorage({
        file: { uri: 'content://source/1', fileName: 'huge.pdf', mimeType: 'application/pdf', sizeBytes: 10 * 1024 * 1024 + 1 },
        sourceType: 'document',
        sourceMethod: 'document_picker',
        existingCount: 0,
        id: 'art_huge',
        fileSystem,
      }),
    ).rejects.toMatchObject({ name: 'IntakeError', code: 'too_large' });

    expect(copies).toHaveLength(0);
  });

  it('rejects an unsupported file type and the 11th file before copying', async () => {
    const { fileSystem, copies } = makeFakeFileSystem();

    await expect(
      copyPickedFileToPrivateStorage({
        file: { uri: 'content://source/1', fileName: 'notes.txt', mimeType: 'text/plain', sizeBytes: 2048 },
        sourceType: 'document',
        sourceMethod: 'document_picker',
        existingCount: 0,
        id: 'art_type',
        fileSystem,
      }),
    ).rejects.toMatchObject({ name: 'IntakeError', code: 'unsupported_type' });

    await expect(
      copyPickedFileToPrivateStorage({
        file: { uri: 'content://source/1', fileName: 'shot.png', mimeType: 'image/png', sizeBytes: 2048 },
        sourceType: 'screenshot_photo',
        sourceMethod: 'gallery',
        existingCount: 10,
        id: 'art_11',
        fileSystem,
      }),
    ).rejects.toMatchObject({ name: 'IntakeError', code: 'too_many_files' });

    expect(copies).toHaveLength(0);
  });

  it('cleans up and throws copy_failed when the copy fails', async () => {
    const { fileSystem, files, removed } = makeFakeFileSystem({ copyError: true });

    let caught: unknown;
    try {
      await copyPickedFileToPrivateStorage({
        file: { uri: 'content://source/1', fileName: 'shot.png', mimeType: 'image/png', sizeBytes: 2048 },
        sourceType: 'screenshot_photo',
        sourceMethod: 'gallery',
        existingCount: 0,
        now: '2026-12-20T10:00:00.000Z',
        id: 'art_fail',
        fileSystem,
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(IntakeError);
    expect((caught as IntakeError).code).toBe('copy_failed');
    expect(removed).toContain('file:///private/evidence/intake/20261220100000-art_fail.png');
    expect(files.has('file:///private/evidence/intake/20261220100000-art_fail.png')).toBe(false);
  });

  it('rejects a copy that ends up empty', async () => {
    const { fileSystem, removed } = makeFakeFileSystem({ reportedDestinationSize: 0 });

    await expect(
      copyPickedFileToPrivateStorage({
        file: { uri: 'content://source/1', fileName: 'shot.png', mimeType: 'image/png', sizeBytes: 2048 },
        sourceType: 'screenshot_photo',
        sourceMethod: 'gallery',
        existingCount: 0,
        now: '2026-12-20T10:00:00.000Z',
        id: 'art_zero',
        fileSystem,
      }),
    ).rejects.toMatchObject({ code: 'copy_failed' });
    expect(removed).toContain('file:///private/evidence/intake/20261220100000-art_zero.png');
  });

  it('cleans up and throws hash_failed when hashing fails', async () => {
    const { fileSystem, files, removed } = makeFakeFileSystem({ readError: true });

    await expect(
      copyPickedFileToPrivateStorage({
        file: { uri: 'content://source/1', fileName: 'shot.png', mimeType: 'image/png', sizeBytes: 2048 },
        sourceType: 'screenshot_photo',
        sourceMethod: 'gallery',
        existingCount: 0,
        now: '2026-12-20T10:00:00.000Z',
        id: 'art_hashfail',
        fileSystem,
      }),
    ).rejects.toMatchObject({ name: 'IntakeError', code: 'hash_failed' });
    expect(removed).toContain('file:///private/evidence/intake/20261220100000-art_hashfail.png');
    expect(files.has('file:///private/evidence/intake/20261220100000-art_hashfail.png')).toBe(false);
  });

  it('stores a deterministic parser summary and ignores parser failures', async () => {
    const { fileSystem } = makeFakeFileSystem();
    const summary = {
      format: 'image_metadata' as const,
      width: 1080,
      height: 2400,
      takenAt: null,
      mimeType: 'image/png',
    };
    const withSummary = await copyPickedFileToPrivateStorage({
      file: { uri: 'content://source/1', fileName: 'shot.png', mimeType: 'image/png', sizeBytes: 2048 },
      sourceType: 'screenshot_photo',
      sourceMethod: 'gallery',
      existingCount: 0,
      now: '2026-12-20T10:00:00.000Z',
      id: 'art_parsed',
      fileSystem,
      parser: async () => summary,
    });
    expect(withSummary.parserSummary).toEqual(summary);

    const withoutSummary = await copyPickedFileToPrivateStorage({
      file: { uri: 'content://source/1', fileName: 'shot.png', mimeType: 'image/png', sizeBytes: 2048 },
      sourceType: 'screenshot_photo',
      sourceMethod: 'gallery',
      existingCount: 0,
      now: '2026-12-20T10:00:00.000Z',
      id: 'art_parsefail',
      fileSystem,
      parser: async () => {
        throw new Error('parser crashed');
      },
    });
    expect(withoutSummary.status).toBe('ready');
    expect(withoutSummary.parserSummary).toBeUndefined();
  });

  it('re-verifies a saved private copy on demand', async () => {
    const { fileSystem, files } = makeFakeFileSystem();
    const draft = await copyPickedFileToPrivateStorage({
      file: { uri: 'content://source/1', fileName: 'shot.png', mimeType: 'image/png', sizeBytes: 2048 },
      sourceType: 'screenshot_photo',
      sourceMethod: 'gallery',
      existingCount: 0,
      now: '2026-12-20T10:00:00.000Z',
      id: 'art_verify',
      fileSystem,
    });

    await expect(recheckPrivateCopySha256(draft, fileSystem.readChunk)).resolves.toBe(true);
    const stored = files.get(draft.localUri)!;
    files.set(draft.localUri, { ...stored, bytes: Uint8Array.from(stored.bytes, (byte) => byte ^ 0xff) });
    await expect(recheckPrivateCopySha256(draft, fileSystem.readChunk)).resolves.toBe(false);
  });

  it('deletes a private copy when the user removes an item', () => {
    const { fileSystem, files, removed } = makeFakeFileSystem();
    files.set('file:///private/evidence/intake/item.png', { size: 10, bytes: new Uint8Array(10) });

    deletePrivateCopy('file:///private/evidence/intake/item.png', fileSystem);

    expect(removed).toEqual(['file:///private/evidence/intake/item.png']);
    expect(files.has('file:///private/evidence/intake/item.png')).toBe(false);
  });
});
