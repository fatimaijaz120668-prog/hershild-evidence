import { describe, expect, it } from '@jest/globals';

import {
  classifySharedFile,
  shareIntentToIntakeSelection,
  sharedIntakeKey,
} from '../services/shareIntentIntake';

function sharedFile(
  path: string,
  fileName: string,
  mimeType: string,
  size: number = 2048,
) {
  return {
    path,
    fileName,
    mimeType,
    size,
    width: null,
    height: null,
    duration: null,
  };
}

describe('share intent intake mapping', () => {
  it('classifies images, PDFs and chat exports and rejects other types', () => {
    expect(classifySharedFile({ fileName: 'photo.jpg', mimeType: 'image/jpeg' })).toBe(
      'screenshot_photo',
    );
    expect(classifySharedFile({ fileName: 'scan.pdf', mimeType: null })).toBe('document');
    expect(
      classifySharedFile({ fileName: 'WhatsApp Chat.txt', mimeType: 'application/octet-stream' }),
    ).toBe('chat_export');
    expect(
      classifySharedFile({ fileName: 'chat.zip', mimeType: 'application/x-zip-compressed' }),
    ).toBe('chat_export');
    expect(classifySharedFile({ fileName: 'clip.mp4', mimeType: 'video/mp4' })).toBeNull();
    expect(classifySharedFile({ fileName: 'voice.ogg', mimeType: 'audio/ogg' })).toBeNull();
  });

  it('maps shared files into intake entries and counts unsupported files', () => {
    const selection = shareIntentToIntakeSelection({
      text: null,
      webUrl: null,
      files: [
        sharedFile('file:///cache/shot.png', 'shot.png', 'image/png', 2048),
        sharedFile('content://docs/notice.pdf', 'notice.pdf', 'application/pdf', 4096),
        sharedFile('content://docs/chat.txt', 'chat.txt', 'text/plain', 1024),
        sharedFile('content://docs/chat.zip', 'chat.zip', 'application/zip', 2048),
        sharedFile('content://docs/clip.mp4', 'clip.mp4', 'video/mp4', 8192),
        sharedFile('', 'missing.png', 'image/png', 2048),
      ],
    });

    expect(selection.accepted).toEqual([
      {
        sourceType: 'screenshot_photo',
        file: {
          uri: 'file:///cache/shot.png',
          fileName: 'shot.png',
          mimeType: 'image/png',
          sizeBytes: 2048,
        },
      },
      {
        sourceType: 'document',
        file: {
          uri: 'content://docs/notice.pdf',
          fileName: 'notice.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 4096,
        },
      },
      {
        sourceType: 'chat_export',
        file: {
          uri: 'content://docs/chat.txt',
          fileName: 'chat.txt',
          mimeType: 'text/plain',
          sizeBytes: 1024,
        },
      },
      {
        sourceType: 'chat_export',
        file: {
          uri: 'content://docs/chat.zip',
          fileName: 'chat.zip',
          mimeType: 'application/zip',
          sizeBytes: 2048,
        },
      },
    ]);
    expect(selection.unsupportedCount).toBe(1);
    expect(selection.hasText).toBe(false);
  });

  it('derives a file name from the path and detects shared text or links', () => {
    const selection = shareIntentToIntakeSelection({
      text: 'Look at https://example.com',
      webUrl: 'https://example.com',
      files: [sharedFile('file:///cache/My%20Photo.png', '', 'image/png', 1024)],
    });
    expect(selection.accepted[0]?.file.fileName).toBe('My Photo.png');
    expect(selection.hasText).toBe(true);

    const textOnly = shareIntentToIntakeSelection({
      text: 'hello',
      webUrl: null,
      files: null,
    });
    expect(textOnly.accepted).toEqual([]);
    expect(textOnly.hasText).toBe(true);
  });

  it('builds a stable key for the same share and changes it for a new share', () => {
    const first = {
      type: 'file' as const,
      text: null,
      webUrl: null,
      files: [sharedFile('file:///cache/a.png', 'a.png', 'image/png', 1024)],
    };
    const same = {
      ...first,
      files: [sharedFile('file:///cache/a.png', 'a.png', 'image/png', 1024)],
    };
    const different = {
      ...first,
      files: [sharedFile('file:///cache/b.png', 'b.png', 'image/png', 1024)],
    };
    expect(sharedIntakeKey(first)).toBe(sharedIntakeKey(same));
    expect(sharedIntakeKey(first)).not.toBe(sharedIntakeKey(different));
  });
});
