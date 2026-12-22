import { describe, expect, it } from '@jest/globals';

import {
  MAX_FILE_SIZE_BYTES,
  MAX_INTAKE_FILES,
  artifactDraftSchema,
} from '../schemas/intake';
import {
  formatBytes,
  precheckIntakeCandidate,
} from '../services/intakeGuards';

describe('intake schema and guardrails', () => {
  it('validates a complete ready artifact draft', () => {
    const parsed = artifactDraftSchema.safeParse({
      id: 'art_1',
      sourceType: 'screenshot_photo',
      sourceMethod: 'gallery',
      fileName: 'screenshot.png',
      mimeType: 'image/png',
      sizeBytes: 1200,
      localUri: 'file:///private/evidence/intake/screenshot.png',
      importedAt: '2026-12-20T10:00:00.000Z',
      status: 'ready',
      sha256: 'a'.repeat(64),
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects drafts with invalid source type, status or size', () => {
    const base = {
      id: 'art_1',
      sourceType: 'screenshot_photo',
      sourceMethod: 'gallery',
      fileName: 'screenshot.png',
      mimeType: 'image/png',
      sizeBytes: 1200,
      localUri: 'file:///private/evidence/intake/screenshot.png',
      importedAt: '2026-12-20T10:00:00.000Z',
      status: 'ready',
      sha256: 'a'.repeat(64),
    };
    expect(artifactDraftSchema.safeParse({ ...base, sourceType: 'unknown_source' }).success).toBe(false);
    expect(artifactDraftSchema.safeParse({ ...base, sha256: 'abc' }).success).toBe(false);
    expect(artifactDraftSchema.safeParse({ ...base, sha256: 'A'.repeat(64) }).success).toBe(false);
    expect(artifactDraftSchema.safeParse({ ...base, status: 'pending' }).success).toBe(false);
    expect(artifactDraftSchema.safeParse({ ...base, sizeBytes: 0 }).success).toBe(false);
    expect(artifactDraftSchema.safeParse({ ...base, sizeBytes: -5 }).success).toBe(false);
  });

  it('accepts a supported image, chat export and PDF candidate', () => {
    const image = precheckIntakeCandidate({
      sourceType: 'screenshot_photo',
      fileName: 'shot.png',
      mimeType: 'image/png',
      sizeBytes: 2048,
      existingCount: 0,
    });
    expect(image).toEqual({ ok: true, mimeType: 'image/png', sizeBytes: 2048 });

    const chat = precheckIntakeCandidate({
      sourceType: 'chat_export',
      fileName: 'WhatsApp Chat.txt',
      mimeType: null,
      sizeBytes: 4096,
      existingCount: 0,
    });
    expect(chat.ok).toBe(true);
    if (chat.ok) {
      expect(chat.mimeType).toBe('text/plain');
    }

    const zipChat = precheckIntakeCandidate({
      sourceType: 'chat_export',
      fileName: 'chat-export.zip',
      mimeType: 'application/octet-stream',
      sizeBytes: 4096,
      existingCount: 0,
    });
    expect(zipChat.ok).toBe(true);
    if (zipChat.ok) {
      expect(zipChat.mimeType).toBe('application/zip');
    }

    const pdf = precheckIntakeCandidate({
      sourceType: 'document',
      fileName: 'notice.pdf',
      mimeType: null,
      sizeBytes: 4096,
      existingCount: 0,
    });
    expect(pdf.ok).toBe(true);
    if (pdf.ok) {
      expect(pdf.mimeType).toBe('application/pdf');
    }
  });

  it('rejects empty, oversized, too-many and unsupported candidates', () => {
    const empty = precheckIntakeCandidate({
      sourceType: 'screenshot_photo',
      fileName: 'empty.png',
      mimeType: 'image/png',
      sizeBytes: 0,
      existingCount: 0,
    });
    expect(empty.ok).toBe(false);
    if (!empty.ok) {
      expect(empty.code).toBe('empty_file');
    }

    const missingSize = precheckIntakeCandidate({
      sourceType: 'screenshot_photo',
      fileName: 'unknown.png',
      mimeType: 'image/png',
      sizeBytes: undefined,
      existingCount: 0,
    });
    expect(missingSize.ok).toBe(false);
    if (!missingSize.ok) {
      expect(missingSize.code).toBe('empty_file');
    }

    const oversized = precheckIntakeCandidate({
      sourceType: 'document',
      fileName: 'huge.pdf',
      mimeType: 'application/pdf',
      sizeBytes: MAX_FILE_SIZE_BYTES + 1,
      existingCount: 0,
    });
    expect(oversized.ok).toBe(false);
    if (!oversized.ok) {
      expect(oversized.code).toBe('too_large');
    }

    const tooMany = precheckIntakeCandidate({
      sourceType: 'screenshot_photo',
      fileName: 'shot.png',
      mimeType: 'image/png',
      sizeBytes: 100,
      existingCount: MAX_INTAKE_FILES,
    });
    expect(tooMany.ok).toBe(false);
    if (!tooMany.ok) {
      expect(tooMany.code).toBe('too_many_files');
    }

    const unsupported = precheckIntakeCandidate({
      sourceType: 'document',
      fileName: 'notes.txt',
      mimeType: 'text/plain',
      sizeBytes: 100,
      existingCount: 0,
    });
    expect(unsupported.ok).toBe(false);
    if (!unsupported.ok) {
      expect(unsupported.code).toBe('unsupported_type');
    }

    const pdfAsPhoto = precheckIntakeCandidate({
      sourceType: 'screenshot_photo',
      fileName: 'notice.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 100,
      existingCount: 0,
    });
    expect(pdfAsPhoto.ok).toBe(false);
  });

  it('formats byte sizes for the item list', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(MAX_FILE_SIZE_BYTES)).toBe('10.0 MB');
  });
});
