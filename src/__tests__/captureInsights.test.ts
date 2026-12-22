import { describe, expect, it } from '@jest/globals';

import { strings } from '../i18n/strings';
import type { ArtifactDraft } from '../schemas/intake';
import type { VaultDatabase } from '../services/vaultDatabase';
import {
  createTextArtifact,
  type IntakeFileSystem,
} from '../services/intakeService';
import { precheckIntakeCandidate } from '../services/intakeGuards';
import {
  gradeArtifactQuality,
  searchableTextFor,
  withDefaultQuality,
} from '../services/qualityService';
import { extractSearchableText } from '../services/parsers/artifactParser';
import { sha256Hex } from '../services/sha256';
import { SqliteVaultStore } from '../services/vaultStore';

function makeTextFileSystem() {
  const files = new Map<string, { size: number; bytes: Uint8Array }>();
  const fileSystem: IntakeFileSystem = {
    createDestination: (storedFileName) =>
      `file:///private/evidence/intake/${storedFileName}`,
    getSize: (uri) => files.get(uri)?.size ?? null,
    copy: async () => undefined,
    remove: (uri) => {
      files.delete(uri);
    },
    writeText: async (uri, content) => {
      const bytes = new TextEncoder().encode(content);
      files.set(uri, { size: bytes.length, bytes });
    },
    readChunk: async (uri, offset, length) => {
      const file = files.get(uri);
      if (!file) throw new Error('missing');
      return file.bytes.subarray(offset, offset + length);
    },
  };
  return { fileSystem, files };
}

describe('remaining capture path guardrails', () => {
  it('accepts audio, video, link and manual note candidates', () => {
    expect(
      precheckIntakeCandidate({
        sourceType: 'audio',
        fileName: 'voice.m4a',
        mimeType: 'audio/mp4',
        sizeBytes: 1000,
        existingCount: 0,
      }),
    ).toMatchObject({ ok: true, mimeType: 'audio/mp4' });
    expect(
      precheckIntakeCandidate({
        sourceType: 'video',
        fileName: 'clip.mp4',
        mimeType: 'video/mp4',
        sizeBytes: 1000,
        existingCount: 0,
      }),
    ).toMatchObject({ ok: true, mimeType: 'video/mp4' });
    expect(
      precheckIntakeCandidate({
        sourceType: 'manual_note',
        fileName: 'manual_note.txt',
        mimeType: 'text/plain',
        sizeBytes: 12,
        existingCount: 0,
      }),
    ).toMatchObject({ ok: true });
    expect(
      precheckIntakeCandidate({
        sourceType: 'link',
        fileName: 'link.txt',
        mimeType: 'text/plain',
        sizeBytes: 12,
        existingCount: 0,
      }),
    ).toMatchObject({ ok: true });
  });

  it('still enforces the 10 MB and 10-file limit and rejects unsupported types', () => {
    expect(
      precheckIntakeCandidate({
        sourceType: 'video',
        fileName: 'huge.mp4',
        mimeType: 'video/mp4',
        sizeBytes: 10 * 1024 * 1024 + 1,
        existingCount: 0,
      }),
    ).toMatchObject({ ok: false, code: 'too_large' });
    expect(
      precheckIntakeCandidate({
        sourceType: 'audio',
        fileName: 'voice.mp3',
        mimeType: 'audio/mpeg',
        sizeBytes: 1000,
        existingCount: 10,
      }),
    ).toMatchObject({ ok: false, code: 'too_many_files' });
    expect(
      precheckIntakeCandidate({
        sourceType: 'audio',
        fileName: 'notes.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1000,
        existingCount: 0,
      }),
    ).toMatchObject({ ok: false, code: 'unsupported_type' });
  });
});

describe('manual note and link record storage', () => {
  it('writes a private text file with a SHA-256 checksum and searchable text', async () => {
    const { fileSystem, files } = makeTextFileSystem();
    const noteText = 'He sent threats on WhatsApp at 2am';

    const draft = await createTextArtifact({
      sourceType: 'manual_note',
      text: noteText,
      existingCount: 0,
      now: '2026-12-22T08:00:00.000Z',
      id: 'art_note',
      fileSystem,
    });

    expect(draft.sourceType).toBe('manual_note');
    expect(draft.sourceMethod).toBe('manual');
    expect(draft.fileName).toBe('manual-note-202612220800.txt');
    expect(draft.mimeType).toBe('text/plain');
    expect(draft.sha256).toBe(sha256Hex(new TextEncoder().encode(noteText)));
    expect(draft.textContent).toBe(noteText);
    expect(draft.localUri).toContain('file:///private/evidence/intake/');
    expect(files.get(draft.localUri)?.bytes).toEqual(new TextEncoder().encode(noteText));
  });

  it('stores a link record and rejects empty text and over-limit input', async () => {
    const { fileSystem } = makeTextFileSystem();
    const link = await createTextArtifact({
      sourceType: 'link',
      text: '  https://example.com/profile/123  ',
      existingCount: 0,
      now: '2026-12-22T08:01:00.000Z',
      id: 'art_link',
      fileSystem,
    });
    expect(link.fileName).toBe('link-record-202612220801.txt');
    expect(link.textContent).toBe('https://example.com/profile/123');

    await expect(
      createTextArtifact({
        sourceType: 'manual_note',
        text: '   ',
        existingCount: 0,
        fileSystem,
      }),
    ).rejects.toMatchObject({ code: 'empty_file' });

    await expect(
      createTextArtifact({
        sourceType: 'manual_note',
        text: 'some text',
        existingCount: 10,
        fileSystem,
      }),
    ).rejects.toMatchObject({ code: 'too_many_files' });
  });
});

describe('quality grading', () => {
  it('grades each capture path with a plain reason and no truth score', () => {
    expect(
      gradeArtifactQuality({
        sourceType: 'chat_export',
        fileName: 'chat.txt',
        mimeType: 'text/plain',
        sizeBytes: 100,
        parserSummary: {
          format: 'whatsapp_txt',
          messageCount: 3,
          senders: ['A'],
          firstMessageAt: null,
          lastMessageAt: null,
        },
      }),
    ).toMatchObject({ quality: 'high' });
    expect(
      gradeArtifactQuality({
        sourceType: 'document',
        fileName: 'scan.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 100,
        parserSummary: {
          format: 'pdf_text',
          pageCount: 1,
          hasTextLayer: false,
          extractedText: '',
        },
      }),
    ).toMatchObject({ quality: 'medium' });
    expect(
      gradeArtifactQuality({
        sourceType: 'screenshot_photo',
        fileName: 'shot.png',
        mimeType: 'image/png',
        sizeBytes: 100,
      }),
    ).toMatchObject({ quality: 'low' });
    const graded = withDefaultQuality({
      id: 'art_1',
      sourceType: 'audio',
      sourceMethod: 'document_picker',
      fileName: 'voice.mp3',
      mimeType: 'audio/mpeg',
      sizeBytes: 100,
      localUri: 'file:///private/audio.mp3',
      importedAt: '2026-12-22T08:00:00.000Z',
      status: 'ready',
      sha256: 'a'.repeat(64),
    });
    expect(graded.quality).toBe('medium');
    expect(graded.qualityReason).toContain('not transcribed');
  });
});

describe('extracted searchable text', () => {
  it('extracts chat text and PDF text for FTS indexing', () => {
    const chatBytes = new TextEncoder().encode('12/20/26, 10:00 - Ali: hello threat');
    expect(
      extractSearchableText({
        bytes: chatBytes,
        sourceType: 'chat_export',
        fileName: 'chat.txt',
        mimeType: 'text/plain',
      }),
    ).toContain('hello threat');

    expect(
      searchableTextFor({
        textContent: 'saved note text',
      }),
    ).toBe('saved note text');
    expect(
      searchableTextFor({
        parserSummary: {
          format: 'pdf_text',
          pageCount: 1,
          hasTextLayer: true,
          extractedText: 'PDF extracted words',
        },
      }),
    ).toBe('PDF extracted words');
  });

  it('writes extracted text into the artifacts row and FTS row on save', async () => {
    const statements: Array<{ sql: string; params: unknown[] }> = [];
    const db: VaultDatabase = {
      execAsync: async () => undefined,
      runAsync: async (sql, params = []) => {
        statements.push({ sql, params: [...params] });
        return { changes: 1 };
      },
      getAllAsync: async <T>() => [] as T[],
      getFirstAsync: async <T>() => null as T | null,
      closeAsync: async () => undefined,
    };
    const store = new SqliteVaultStore(db);
    const draft: ArtifactDraft = {
      id: 'art_pdf',
      sourceType: 'document',
      sourceMethod: 'document_picker',
      fileName: 'report.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 100,
      localUri: 'file:///private/report.pdf',
      importedAt: '2026-12-22T08:00:00.000Z',
      status: 'ready',
      sha256: 'b'.repeat(64),
      parserSummary: {
        format: 'pdf_text',
        pageCount: 1,
        hasTextLayer: true,
        extractedText: 'unique-search-term',
      },
    };

    await store.saveArtifact(draft);

    const update = statements.find((entry) => entry.sql.includes('UPDATE artifacts SET text_content'));
    expect(update?.params).toEqual(['unique-search-term', 'art_pdf']);
    const fts = statements.find((entry) => entry.sql.includes('INSERT INTO artifact_fts'));
    expect(fts?.params[2]).toBe('unique-search-term');
  });
});

describe('localization keys', () => {
  it('keeps English and Urdu string keys in sync', () => {
    expect(Object.keys(strings.en).sort()).toEqual(Object.keys(strings.ur).sort());
    expect(Object.keys(strings.en.qualityLabels).sort()).toEqual(
      Object.keys(strings.ur.qualityLabels).sort(),
    );
    expect(Object.keys(strings.en.safetyHelplineLabels).sort()).toEqual(
      Object.keys(strings.ur.safetyHelplineLabels).sort(),
    );
  });
});
