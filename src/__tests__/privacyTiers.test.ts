import { describe, expect, it } from '@jest/globals';
import { strFromU8, unzlibSync, zlibSync } from 'fflate';

import { createDefaultCaseRecord } from '../schemas/case';
import type { ArtifactDraft } from '../schemas/intake';
import type { RedactionBox } from '../schemas/privacy';
import {
  buildComplaintBundle,
  type BundleArtifactInput,
} from '../services/bundleService';
import { buildMinimalPdf } from '../services/pdfMinimal';
import {
  PngRedactionError,
  isPngBytes,
  redactPng,
} from '../services/pngRedaction';
import {
  T3CryptoError,
  decryptT3Bytes,
  encryptT3Bytes,
  generateT3Key,
  isT3KeyExpired,
} from '../services/privacyCrypto';
import {
  defaultPrivacyTier,
  preparePrivacyEvidence,
  requiresExplicitT4,
} from '../services/privacyService';
import type { RenderedPdf } from '../services/pdfService';
import { bytesToBase64 } from '../services/base64';

const LOCAL_NOW = '2026-12-21T00:00:00.000Z';
const EXPIRES_AT = '2026-12-28T00:00:00.000Z';

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let index = 0; index < 4; index += 1) out[4 + index] = type.charCodeAt(index);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function makeRgbPng(width: number, height: number, rgb: number[]): Uint8Array {
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const stride = width * 3;
  const raw = new Uint8Array((stride + 1) * height);
  for (let row = 0; row < height; row += 1) {
    raw[row * (stride + 1)] = 0;
    raw.set(rgb.slice(row * stride, row * stride + stride), row * (stride + 1) + 1);
  }
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlibSync(raw)),
    chunk('IEND', new Uint8Array()),
  ];
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function decodeRgbPng(bytes: Uint8Array): { width: number; height: number; pixels: number[] } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  let width = 0;
  let height = 0;
  const idat: Uint8Array[] = [];
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(...bytes.slice(offset + 4, offset + 8));
    const data = bytes.slice(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = new DataView(data.buffer).getUint32(0);
      height = new DataView(data.buffer).getUint32(4);
    }
    if (type === 'IDAT') idat.push(data);
    offset += 12 + length;
    if (type === 'IEND') break;
  }
  const joined = new Uint8Array(idat.reduce((sum, part) => sum + part.length, 0));
  let cursor = 0;
  for (const part of idat) {
    joined.set(part, cursor);
    cursor += part.length;
  }
  const raw = unzlibSync(joined);
  const stride = width * 3;
  const pixels: number[] = [];
  for (let row = 0; row < height; row += 1) {
    expect(raw[row * (stride + 1)]).toBe(0);
    pixels.push(...raw.slice(row * (stride + 1) + 1, row * (stride + 1) + 1 + stride));
  }
  return { width, height, pixels };
}

function artifactFromItem(item: ArtifactDraft): BundleArtifactInput {
  return {
    id: item.id,
    fileName: item.fileName,
    sourceType: item.sourceType,
    mimeType: item.mimeType,
    sizeBytes: item.sizeBytes,
    sha256: item.sha256,
    privacyTier: item.privacyTier ?? 'T1',
    quality: item.quality ?? null,
    importedAt: item.importedAt,
    description: item.description ?? '',
  };
}

function makeItem(index: number, overrides: Partial<ArtifactDraft>): ArtifactDraft {
  return {
    id: `art_${index}`,
    sourceType: 'screenshot_photo',
    sourceMethod: 'gallery',
    fileName: `shot-${index}.png`,
    mimeType: 'image/png',
    sizeBytes: 100,
    localUri: `file:///private/evidence/intake/shot-${index}.png`,
    importedAt: '2026-12-20T10:00:00.000Z',
    status: 'ready',
    sha256: String(index).padStart(64, 'a'),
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

describe('privacy tier defaults and explicit T4', () => {
  it('defaults every item, including intimate media, to T1 and requires explicit T4 confirmation', () => {
    expect(defaultPrivacyTier()).toBe('T1');
    expect(defaultPrivacyTier({ mimeType: 'image/jpeg', sourceType: 'screenshot_photo' })).toBe('T1');
    expect(requiresExplicitT4('T1', 'T4')).toBe(true);
    expect(requiresExplicitT4('T0', 'T4')).toBe(true);
    expect(requiresExplicitT4('T4', 'T4')).toBe(false);
    expect(requiresExplicitT4('T1', 'T2')).toBe(false);
  });
});

describe('T2 PNG redaction', () => {
  const originalRgb = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120];

  it('replaces only the boxed pixels with black and re-encodes a fresh PNG', () => {
    const png = makeRgbPng(2, 2, originalRgb);
    const redacted = redactPng(png, [{ x: 0, y: 0, width: 0.5, height: 0.5 }]);
    expect(isPngBytes(redacted)).toBe(true);
    expect(Array.from(redacted)).not.toEqual(Array.from(png));
    const decoded = decodeRgbPng(redacted);
    expect(decoded.width).toBe(2);
    expect(decoded.height).toBe(2);
    expect(decoded.pixels.slice(0, 3)).toEqual([0, 0, 0]);
    expect(decoded.pixels.slice(3)).toEqual(originalRgb.slice(3));
  });

  it('rejects non-PNG files, empty boxes and invalid boxes', () => {
    const png = makeRgbPng(2, 2, originalRgb);
    expect(() => redactPng(new Uint8Array([1, 2, 3]), [{ x: 0, y: 0, width: 1, height: 1 }])).toThrow(
      PngRedactionError,
    );
    expect(() => redactPng(png, [] as RedactionBox[])).toThrow(
      expect.objectContaining({ code: 'no_redaction_boxes' }),
    );
    expect(() =>
      redactPng(png, [{ x: 1.5, y: 0, width: 1, height: 1 } as RedactionBox]),
    ).toThrow(expect.objectContaining({ code: 'invalid_redaction_box' }));
  });
});

describe('T3 encryption with time-limited key', () => {
  const keyBytes = new Uint8Array(32).map((_, index) => index + 1);
  const nonce = new Uint8Array(12).map((_, index) => index + 20);
  const plaintext = new TextEncoder().encode('private screenshot bytes');

  it('encrypts, decrypts before expiry and refuses expired keys', async () => {
    const metadata = await generateT3Key({
      artifactId: 'art_1',
      now: LOCAL_NOW,
      randomBytes: () => keyBytes,
    });
    expect(metadata.keyExpiresAt).toBe(EXPIRES_AT);
    expect(metadata.keyId).toMatch(/^key_[0-9a-f]{16}$/);
    expect(isT3KeyExpired(EXPIRES_AT, LOCAL_NOW)).toBe(false);
    expect(isT3KeyExpired(EXPIRES_AT, EXPIRES_AT)).toBe(true);

    const encrypted = encryptT3Bytes(plaintext, metadata.keyBase64, nonce);
    expect(strFromU8(encrypted)).not.toContain('private screenshot bytes');
    expect(strFromU8(encrypted.subarray(0, 8))).toBe('HSHIELD1');

    const decrypted = decryptT3Bytes(encrypted, metadata.keyBase64, metadata.keyExpiresAt, LOCAL_NOW);
    expect(Array.from(decrypted)).toEqual(Array.from(plaintext));

    expect(() =>
      decryptT3Bytes(encrypted, metadata.keyBase64, metadata.keyExpiresAt, EXPIRES_AT),
    ).toThrow(expect.objectContaining({ code: 'key_expired' }));

    const otherKey = Uint8Array.from(keyBytes, (value) => value ^ 0xff);
    expect(() =>
      decryptT3Bytes(
        Uint8Array.from(encrypted, (value) => value),
        bytesToBase64(otherKey),
        metadata.keyExpiresAt,
        LOCAL_NOW,
      ),
    ).toThrow(T3CryptoError);
  });
});

describe('tier-aware evidence preparation and bundle filtering', () => {
  it('prepares T2 redacted PNG, T3 encrypted file and T4 full file, and excludes invalid T2 honestly', async () => {
    const png = makeRgbPng(2, 2, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const fullBytes = new TextEncoder().encode('full chat export');
    const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const items: ArtifactDraft[] = [
      makeItem(1, {
        privacyTier: 'T0',
        description: 'metadata only',
      }),
      makeItem(2, {
        privacyTier: 'T1',
        description: 'hash only',
      }),
      makeItem(3, {
        privacyTier: 'T2',
        redactionBoxes: [{ x: 0, y: 0, width: 0.5, height: 0.5 }],
        description: 'redacted shot',
      }),
      makeItem(4, {
        privacyTier: 'T2',
        fileName: 'photo.jpg',
        mimeType: 'image/jpeg',
        redactionBoxes: [{ x: 0, y: 0, width: 0.5, height: 0.5 }],
      }),
      makeItem(5, {
        privacyTier: 'T2',
        redactionBoxes: [],
      }),
      makeItem(6, {
        privacyTier: 'T3',
        description: 'encrypted shot',
      }),
      makeItem(7, {
        privacyTier: 'T4',
        fileName: 'chat.txt',
        mimeType: 'text/plain',
        sourceType: 'chat_export',
        description: 'full chat',
      }),
    ];
    const fileBytes: Record<string, Uint8Array> = {
      [items[2]?.localUri ?? '']: png,
      [items[3]?.localUri ?? '']: jpgBytes,
      [items[5]?.localUri ?? '']: png,
      [items[6]?.localUri ?? '']: fullBytes,
    };
    const prepared = await preparePrivacyEvidence(
      { artifacts: items.map(artifactFromItem), items },
      {
        readFileBytes: async (uri) => {
          const bytes = fileBytes[uri];
          if (!bytes) throw new Error('missing file');
          return bytes;
        },
        randomBytes: (length) => new Uint8Array(length).fill(length === 32 ? 5 : 7),
        now: LOCAL_NOW,
      },
    );

    expect(prepared.payloads.map((payload) => payload.artifactId)).toEqual([
      'art_3',
      'art_6',
      'art_7',
    ]);
    const t2 = prepared.payloads.find((payload) => payload.artifactId === 'art_3');
    expect(t2?.redacted).toBe(true);
    expect(t2?.fileName).toBe('shot-3.redacted.png');
    const t2Decoded = decodeRgbPng(t2?.bytes ?? new Uint8Array());
    expect(t2Decoded.pixels.slice(0, 3)).toEqual([0, 0, 0]);
    expect(t2Decoded.pixels.slice(3, 6)).toEqual([4, 5, 6]);

    const t3 = prepared.payloads.find((payload) => payload.artifactId === 'art_6');
    expect(t3?.encrypted).toBe(true);
    expect(t3?.keyId).toBe(prepared.keyMetadata[0]?.keyId);
    expect(t3?.keyExpiresAt).toBe(EXPIRES_AT);
    const t3Meta = prepared.keyMetadata[0];
    const t3Decrypted = decryptT3Bytes(
      t3?.bytes ?? new Uint8Array(),
      t3Meta?.keyBase64 ?? '',
      t3Meta?.keyExpiresAt ?? '',
      LOCAL_NOW,
    );
    expect(Array.from(t3Decrypted)).toEqual(Array.from(png));
    expect(t3Meta?.keyBase64).not.toBe('');

    const t4 = prepared.payloads.find((payload) => payload.artifactId === 'art_7');
    expect(Array.from(t4?.bytes ?? new Uint8Array())).toEqual(Array.from(fullBytes));

    expect(prepared.extraExcluded).toEqual([
      { id: 'art_4', fileName: 'photo.jpg', reason: 'redaction-unavailable-type' },
      { id: 'art_5', fileName: 'shot-5.png', reason: 'redaction-missing' },
    ]);

    const bundle = buildComplaintBundle({
      caseRecord: createDefaultCaseRecord('2026-12-20T10:00:00.000Z'),
      artifacts: items.map(artifactFromItem),
      evidencePayloads: prepared.payloads,
      extraExcluded: prepared.extraExcluded,
      documents,
      generatedAt: LOCAL_NOW,
    });
    const byId = Object.fromEntries(bundle.manifest.items.map((item) => [item.id, item]));
    expect(byId.art_1?.privacyTier).toBe('T0');
    expect(byId.art_1?.sha256).toBeUndefined();
    expect(byId.art_2?.privacyTier).toBe('T1');
    expect(byId.art_2?.sha256).toBe(items[1]?.sha256);
    expect(byId.art_2?.included).toBe(false);
    expect(byId.art_3?.included).toBe(true);
    expect(byId.art_3?.redacted).toBe(true);
    expect(byId.art_3?.bundlePath).toBe('evidence/shot-3.redacted.png');
    expect(byId.art_3?.description).toBe('redacted shot');
    expect(byId.art_6?.encrypted).toBe(true);
    expect(byId.art_6?.bundlePath).toBe('evidence/shot-6.png.enc');
    expect(byId.art_7?.bundlePath).toBe('evidence/chat.txt');
    expect(bundle.manifest.keyHandling).toContain('AES-256-GCM');
    expect(bundle.manifest.excluded).toEqual([
      { id: 'art_4', fileName: 'photo.jpg', reason: 'redaction-unavailable-type' },
      { id: 'art_5', fileName: 'shot-5.png', reason: 'redaction-missing' },
    ]);
    expect(Object.keys(bundle.files).some((path) => path.includes('shot-1.'))).toBe(false);
    expect(Object.keys(bundle.files).some((path) => path.includes('shot-2.'))).toBe(false);
    expect(bundle.files['evidence/chat.txt']).toEqual(fullBytes);
  });
});
