import type { ImageMetadataSummary } from '../../schemas/parsers';
import { hasMagic, readUint16BE, readUint16LE, readUint32BE } from './bytes';

function parseExifDate(value: string): string | null {
  const match = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(value.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date.toISOString();
}

function readExifTimestamp(tiff: Uint8Array): string | null {
  if (tiff.length < 8) {
    return null;
  }
  const byteOrder = String.fromCharCode(tiff[0]!, tiff[1]!);
  const littleEndian = byteOrder === 'II';
  const bigEndian = byteOrder === 'MM';
  if (!littleEndian && !bigEndian) {
    return null;
  }
  const u16 = (offset: number): number =>
    littleEndian ? readUint16LE(tiff, offset) : readUint16BE(tiff, offset);
  const u32 = (offset: number): number => {
    if (littleEndian) {
      return (
        (tiff[offset]! |
          (tiff[offset + 1]! << 8) |
          (tiff[offset + 2]! << 16) |
          (tiff[offset + 3]! << 24)) >>>
        0
      );
    }
    return readUint32BE(tiff, offset);
  };
  if (u16(2) !== 42) {
    return null;
  }
  const ifd0 = u32(4);
  if (ifd0 + 2 > tiff.length) {
    return null;
  }

  const dates = new Map<number, string>();
  const readIfd = (offset: number, depth: number): void => {
    if (depth > 2 || offset + 2 > tiff.length) {
      return;
    }
    const count = u16(offset);
    for (let index = 0; index < count; index += 1) {
      const entry = offset + 2 + index * 12;
      if (entry + 12 > tiff.length) break;
      const tag = u16(entry);
      const type = u16(entry + 2);
      const valueCount = u32(entry + 4);
      if (tag === 0x8769 && type === 4) {
        const exifIfd = u32(entry + 8);
        readIfd(exifIfd, depth + 1);
        continue;
      }
      if ((tag === 0x9003 || tag === 0x0132) && type === 2) {
        if (valueCount > 32) continue;
        const valueOffset =
          valueCount <= 4 ? entry + 8 : u32(entry + 8);
        if (valueOffset + valueCount > tiff.length) continue;
        let text = '';
        for (let i = 0; i < valueCount; i += 1) {
          const code = tiff[valueOffset + i]!;
          if (code === 0) break;
          text += String.fromCharCode(code);
        }
        const iso = parseExifDate(text);
        if (iso) {
          dates.set(tag, iso);
        }
      }
    }
  };
  readIfd(ifd0, 0);
  return dates.get(0x9003) ?? dates.get(0x0132) ?? null;
}

function parseJpeg(bytes: Uint8Array): ImageMetadataSummary {
  let width: number | null = null;
  let height: number | null = null;
  let takenAt: string | null = null;
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    let marker = bytes[offset + 1]!;
    while (marker === 0xff && offset + 2 < bytes.length) {
      offset += 1;
      marker = bytes[offset + 1]!;
    }
    offset += 2;
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) {
      break;
    }
    if (offset + 2 > bytes.length) break;
    const length = readUint16BE(bytes, offset);
    if (length < 2 || offset + length > bytes.length) break;
    const dataStart = offset + 2;
    const dataLength = length - 2;

    if (marker === 0xe1 && dataLength > 6) {
      const exifHeader = String.fromCharCode(
        bytes[dataStart]!,
        bytes[dataStart + 1]!,
        bytes[dataStart + 2]!,
        bytes[dataStart + 3]!,
      );
      if (exifHeader === 'Exif' && bytes[dataStart + 4] === 0 && bytes[dataStart + 5] === 0) {
        const parsed = readExifTimestamp(
          bytes.subarray(dataStart + 6, dataStart + dataLength),
        );
        if (parsed && !takenAt) {
          takenAt = parsed;
        }
      }
    }

    const isSof =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;
    if (isSof && dataLength >= 5 && width === null) {
      height = readUint16BE(bytes, dataStart + 1);
      width = readUint16BE(bytes, dataStart + 3);
    }

    offset += length;
  }
  return {
    format: 'image_metadata',
    width,
    height,
    takenAt,
    mimeType: 'image/jpeg',
  };
}

function detectMime(bytes: Uint8Array): string | null {
  if (hasMagic(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (hasMagic(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (hasMagic(bytes, [0x47, 0x49, 0x46, 0x38])) return 'image/gif';
  if (
    hasMagic(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    hasMagic(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return 'image/webp';
  }
  if (hasMagic(bytes, [0x42, 0x4d])) return 'image/bmp';
  if (hasMagic(bytes, [0x66, 0x74, 0x79, 0x70], 4)) return 'image/heic';
  return null;
}

/**
 * Deterministic image header parser: dimensions from PNG/JPEG/GIF/WebP/BMP
 * headers and EXIF DateTimeOriginal/DateTime for JPEG. Missing metadata is
 * returned as null; bytes are never guessed.
 */
export function parseImageMetadataBytes(
  bytes: Uint8Array,
  mimeHint?: string | null,
): ImageMetadataSummary | null {
  const detected = detectMime(bytes);
  if (!detected) {
    return null;
  }
  if (detected === 'image/jpeg') {
    return parseJpeg(bytes);
  }
  if (detected === 'image/png') {
    let width: number | null = null;
    let height: number | null = null;
    if (bytes.length >= 24 && hasMagic(bytes, [0x49, 0x48, 0x44, 0x52], 12)) {
      width = readUint32BE(bytes, 16) || null;
      height = readUint32BE(bytes, 20) || null;
    }
    return {
      format: 'image_metadata',
      width,
      height,
      takenAt: null,
      mimeType: 'image/png',
    };
  }
  if (detected === 'image/gif') {
    const width = bytes.length >= 10 ? readUint16LE(bytes, 6) || null : null;
    const height = bytes.length >= 10 ? readUint16LE(bytes, 8) || null : null;
    return {
      format: 'image_metadata',
      width,
      height,
      takenAt: null,
      mimeType: 'image/gif',
    };
  }
  if (detected === 'image/webp') {
    let width: number | null = null;
    let height: number | null = null;
    if (bytes.length >= 30) {
      const fourcc = String.fromCharCode(bytes[12]!, bytes[13]!, bytes[14]!, bytes[15]!);
      if (fourcc === 'VP8X') {
        width =
          (1 +
            ((bytes[24]! & 0xff) |
              (bytes[25]! << 8) |
              (bytes[26]! << 16))) >
          0
            ? (bytes[24]! | (bytes[25]! << 8) | (bytes[26]! << 16)) + 1
            : null;
        height = (bytes[27]! | (bytes[28]! << 8) | (bytes[29]! << 16)) + 1;
      } else if (fourcc === 'VP8 ') {
        width = readUint16LE(bytes, 26) & 0x3fff;
        height = readUint16LE(bytes, 28) & 0x3fff;
      }
    }
    return {
      format: 'image_metadata',
      width,
      height,
      takenAt: null,
      mimeType: 'image/webp',
    };
  }
  if (detected === 'image/bmp' && bytes.length >= 26) {
    const width = readUint32BE(bytes, 18);
    const height = Math.abs(readUint32BE(bytes, 22));
    return {
      format: 'image_metadata',
      width: width || null,
      height: height || null,
      takenAt: null,
      mimeType: 'image/bmp',
    };
  }
  return {
    format: 'image_metadata',
    width: null,
    height: null,
    takenAt: null,
    mimeType: detected || mimeHint || 'application/octet-stream',
  };
}
