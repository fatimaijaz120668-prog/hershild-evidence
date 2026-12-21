import { unzlibSync, zlibSync } from 'fflate';

import { redactionBoxesSchema, type RedactionBox } from '../schemas/privacy';

export type PngRedactionErrorCode =
  | 'not_png'
  | 'unsupported_png'
  | 'no_redaction_boxes'
  | 'invalid_redaction_box';

export class PngRedactionError extends Error {
  readonly code: PngRedactionErrorCode;

  constructor(code: PngRedactionErrorCode, message: string) {
    super(message);
    this.name = 'PngRedactionError';
    this.code = code;
  }
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function readUint32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] ?? 0) << 24) |
    ((bytes[offset + 1] ?? 0) << 16) |
    ((bytes[offset + 2] ?? 0) << 8) |
    (bytes[offset + 3] ?? 0)
  ) >>> 0;
}

function writeUint32(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >>> 24) & 0xff;
  target[offset + 1] = (value >>> 16) & 0xff;
  target[offset + 2] = (value >>> 8) & 0xff;
  target[offset + 3] = value & 0xff;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  writeUint32(out, 0, data.length);
  for (let index = 0; index < 4; index += 1) {
    out[4 + index] = type.charCodeAt(index);
  }
  out.set(data, 8);
  const crcInput = out.subarray(4, 8 + data.length);
  writeUint32(out, 8 + data.length, crc32(crcInput));
  return out;
}

export function isPngBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    PNG_SIGNATURE.every((value, index) => bytes[index] === value)
  );
}

interface PngHeader {
  width: number;
  height: number;
  bitDepth: number;
  colorType: number;
  interlace: number;
  chunks: Array<{ type: string; data: Uint8Array }>;
}

function parsePng(bytes: Uint8Array): PngHeader {
  if (!isPngBytes(bytes)) {
    throw new PngRedactionError('not_png', 'The file is not a PNG image.');
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const chunks: Array<{ type: string; data: Uint8Array }> = [];
  while (offset + 12 <= bytes.length) {
    const length = readUint32(bytes, offset);
    const type = String.fromCharCode(
      bytes[offset + 4] ?? 0,
      bytes[offset + 5] ?? 0,
      bytes[offset + 6] ?? 0,
      bytes[offset + 7] ?? 0,
    );
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > bytes.length) {
      throw new PngRedactionError('unsupported_png', 'The PNG file is cut off.');
    }
    const data = bytes.slice(dataStart, dataEnd);
    chunks.push({ type, data });
    if (type === 'IHDR') {
      width = readUint32(data, 0);
      height = readUint32(data, 4);
      bitDepth = data[8] ?? 0;
      colorType = data[9] ?? 0;
      interlace = data[12] ?? 0;
    }
    offset = dataEnd + 4;
    if (type === 'IEND') break;
  }
  return { width, height, bitDepth, colorType, interlace, chunks };
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function colorsForType(colorType: number): number {
  switch (colorType) {
    case 0:
      return 1;
    case 2:
      return 3;
    case 4:
      return 2;
    case 6:
      return 4;
    default:
      return 0;
  }
}

function unfilter(
  raw: Uint8Array,
  width: number,
  height: number,
  bpp: number,
): Uint8Array {
  const stride = width * bpp;
  const output = new Uint8Array(stride * height);
  let sourceOffset = 0;
  for (let row = 0; row < height; row += 1) {
    const filter = raw[sourceOffset] ?? 0;
    sourceOffset += 1;
    const rowStart = row * stride;
    for (let x = 0; x < stride; x += 1) {
      const value = raw[sourceOffset + x] ?? 0;
      const left = x >= bpp ? output[rowStart + x - bpp] ?? 0 : 0;
      const up = row > 0 ? output[rowStart - stride + x] ?? 0 : 0;
      const upLeft =
        row > 0 && x >= bpp ? output[rowStart - stride + x - bpp] ?? 0 : 0;
      let decoded = value;
      if (filter === 1) decoded = (value + left) & 0xff;
      else if (filter === 2) decoded = (value + up) & 0xff;
      else if (filter === 3) decoded = (value + Math.floor((left + up) / 2)) & 0xff;
      else if (filter === 4) decoded = (value + paeth(left, up, upLeft)) & 0xff;
      output[rowStart + x] = decoded;
    }
    sourceOffset += stride;
  }
  return output;
}

/**
 * Draws opaque black redaction boxes over an 8-bit non-interlaced PNG and
 * re-encodes a fresh PNG. The original pixel data and metadata chunks are not
 * copied, so the redacted pixels cannot be recovered from the output.
 */
export function redactPng(bytes: Uint8Array, boxes: RedactionBox[]): Uint8Array {
  if (boxes.length === 0) {
    throw new PngRedactionError(
      'no_redaction_boxes',
      'Add at least one redaction box before creating a T2 preview.',
    );
  }
  const parsedBoxes = redactionBoxesSchema.safeParse(boxes);
  if (!parsedBoxes.success) {
    throw new PngRedactionError('invalid_redaction_box', 'A redaction box is outside the image.');
  }
  const header = parsePng(bytes);
  const channels = colorsForType(header.colorType);
  if (
    header.bitDepth !== 8 ||
    header.interlace !== 0 ||
    channels === 0 ||
    header.width <= 0 ||
    header.height <= 0
  ) {
    throw new PngRedactionError(
      'unsupported_png',
      'Only 8-bit non-interlaced PNG images can be redacted.',
    );
  }
  const idat = header.chunks
    .filter((item) => item.type === 'IDAT')
    .map((item) => item.data);
  const compressed = new Uint8Array(idat.reduce((sum, item) => sum + item.length, 0));
  let offset = 0;
  for (const part of idat) {
    compressed.set(part, offset);
    offset += part.length;
  }
  let raw: Uint8Array;
  try {
    raw = unzlibSync(compressed);
  } catch {
    throw new PngRedactionError('unsupported_png', 'The PNG image data could not be read.');
  }
  const pixels = unfilter(raw, header.width, header.height, channels);

  const bpp = channels;
  for (const box of parsedBoxes.data) {
    const startX = Math.max(0, Math.min(header.width, Math.floor(box.x * header.width)));
    const startY = Math.max(0, Math.min(header.height, Math.floor(box.y * header.height)));
    const endX = Math.max(
      startX,
      Math.min(header.width, Math.ceil((box.x + box.width) * header.width)),
    );
    const endY = Math.max(
      startY,
      Math.min(header.height, Math.ceil((box.y + box.height) * header.height)),
    );
    for (let y = startY; y < endY; y += 1) {
      for (let x = startX; x < endX; x += 1) {
        const pixelOffset = (y * header.width + x) * bpp;
        if (header.colorType === 0) {
          pixels[pixelOffset] = 0;
        } else if (header.colorType === 4) {
          pixels[pixelOffset] = 0;
          pixels[pixelOffset + 1] = 255;
        } else if (header.colorType === 2) {
          pixels[pixelOffset] = 0;
          pixels[pixelOffset + 1] = 0;
          pixels[pixelOffset + 2] = 0;
        } else if (header.colorType === 6) {
          pixels[pixelOffset] = 0;
          pixels[pixelOffset + 1] = 0;
          pixels[pixelOffset + 2] = 0;
          pixels[pixelOffset + 3] = 255;
        }
      }
    }
  }

  const stride = header.width * channels;
  const filtered = new Uint8Array((stride + 1) * header.height);
  for (let row = 0; row < header.height; row += 1) {
    filtered[row * (stride + 1)] = 0;
    filtered.set(pixels.subarray(row * stride, row * stride + stride), row * (stride + 1) + 1);
  }
  const compressedOut = zlibSync(filtered, { level: 6 });

  const ihdr = new Uint8Array(13);
  writeUint32(ihdr, 0, header.width);
  writeUint32(ihdr, 4, header.height);
  ihdr[8] = header.bitDepth;
  ihdr[9] = header.colorType;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const chunks = [
    new Uint8Array(PNG_SIGNATURE),
    chunk('IHDR', ihdr),
    chunk('IDAT', compressedOut),
    chunk('IEND', new Uint8Array()),
  ];
  const output = new Uint8Array(chunks.reduce((sum, item) => sum + item.length, 0));
  let writeOffset = 0;
  for (const part of chunks) {
    output.set(part, writeOffset);
    writeOffset += part.length;
  }
  return output;
}
