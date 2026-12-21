import { File, FileMode, type FileHandle } from 'expo-file-system';

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(value: number, count: number): number {
  return (value >>> count) | (value << (32 - count));
}

function utf8Bytes(text: string): Uint8Array {
  const bytes: number[] = [];
  for (let index = 0; index < text.length; index += 1) {
    let code = text.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff && index + 1 < text.length) {
      const next = text.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        index += 1;
      }
    }
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      bytes.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return Uint8Array.from(bytes);
}

/** Incremental SHA-256 (FIPS 180-4) over byte chunks. */
export class Sha256 {
  private readonly state = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ]);
  private readonly buffer = new Uint8Array(64);
  private readonly words = new Uint32Array(64);
  private bufferLength = 0;
  private totalBytes = 0;
  private finished = false;

  update(chunk: Uint8Array): this {
    if (this.finished) {
      throw new Error('SHA-256 digest already finalized');
    }
    let offset = 0;
    this.totalBytes += chunk.length;

    if (this.bufferLength > 0) {
      const needed = 64 - this.bufferLength;
      const taken = Math.min(needed, chunk.length);
      this.buffer.set(chunk.subarray(0, taken), this.bufferLength);
      this.bufferLength += taken;
      offset += taken;
      if (this.bufferLength === 64) {
        this.compress(this.buffer, 0);
        this.bufferLength = 0;
      }
    }

    while (offset + 64 <= chunk.length) {
      this.compress(chunk, offset);
      offset += 64;
    }

    if (offset < chunk.length) {
      this.buffer.set(chunk.subarray(offset), 0);
      this.bufferLength = chunk.length - offset;
    }
    return this;
  }

  digestHex(): string {
    if (this.finished) {
      throw new Error('SHA-256 digest already finalized');
    }
    this.finished = true;
    const bitLength = this.totalBytes * 8;
    const padding = new Uint8Array(this.bufferLength < 56 ? 64 : 128);
    padding.set(this.buffer.subarray(0, this.bufferLength), 0);
    padding[this.bufferLength] = 0x80;

    const high = Math.floor(bitLength / 0x100000000);
    const low = bitLength >>> 0;
    const lengthOffset = padding.length - 8;
    padding[lengthOffset] = (high >>> 24) & 0xff;
    padding[lengthOffset + 1] = (high >>> 16) & 0xff;
    padding[lengthOffset + 2] = (high >>> 8) & 0xff;
    padding[lengthOffset + 3] = high & 0xff;
    padding[lengthOffset + 4] = (low >>> 24) & 0xff;
    padding[lengthOffset + 5] = (low >>> 16) & 0xff;
    padding[lengthOffset + 6] = (low >>> 8) & 0xff;
    padding[lengthOffset + 7] = low & 0xff;

    for (let offset = 0; offset < padding.length; offset += 64) {
      this.compress(padding, offset);
    }

    let hex = '';
    for (const word of this.state) {
      hex += word.toString(16).padStart(8, '0');
    }
    return hex;
  }

  private compress(block: Uint8Array, offset: number): void {
    const words = this.words;
    for (let index = 0; index < 16; index += 1) {
      const pos = offset + index * 4;
      words[index] =
        ((block[pos]! << 24) |
          (block[pos + 1]! << 16) |
          (block[pos + 2]! << 8) |
          block[pos + 3]!) >>>
        0;
    }
    for (let index = 16; index < 64; index += 1) {
      const w15 = words[index - 15]!;
      const w2 = words[index - 2]!;
      const s0 = rotr(w15, 7) ^ rotr(w15, 18) ^ (w15 >>> 3);
      const s1 = rotr(w2, 17) ^ rotr(w2, 19) ^ (w2 >>> 10);
      words[index] = (words[index - 16]! + s0 + words[index - 7]! + s1) >>> 0;
    }

    let a = this.state[0]!;
    let b = this.state[1]!;
    let c = this.state[2]!;
    let d = this.state[3]!;
    let e = this.state[4]!;
    let f = this.state[5]!;
    let g = this.state[6]!;
    let h = this.state[7]!;

    for (let index = 0; index < 64; index += 1) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + s1 + ch + K[index]! + words[index]!) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    this.state[0] = (this.state[0]! + a) >>> 0;
    this.state[1] = (this.state[1]! + b) >>> 0;
    this.state[2] = (this.state[2]! + c) >>> 0;
    this.state[3] = (this.state[3]! + d) >>> 0;
    this.state[4] = (this.state[4]! + e) >>> 0;
    this.state[5] = (this.state[5]! + f) >>> 0;
    this.state[6] = (this.state[6]! + g) >>> 0;
    this.state[7] = (this.state[7]! + h) >>> 0;
  }
}

export function sha256Hex(data: Uint8Array | string): string {
  const bytes = typeof data === 'string' ? utf8Bytes(data) : data;
  return new Sha256().update(bytes).digestHex();
}

export type Sha256ChunkReader = (
  uri: string,
  offset: number,
  length: number,
) => Promise<Uint8Array>;

export const defaultSha256ChunkReader: Sha256ChunkReader = async (
  uri,
  offset,
  length,
) => {
  const file = new File(uri);
  if (!file.exists) {
    throw new Error('Private copy is missing or unreadable');
  }
  let handle: FileHandle | null = null;
  try {
    handle = file.open(FileMode.ReadOnly);
    handle.offset = offset;
    return await handle.readBytes(length);
  } finally {
    handle?.close();
  }
};

export const SHA256_CHUNK_SIZE = 64 * 1024;

/**
 * Hashes a file incrementally in chunks so large files are never loaded whole.
 * The reader is injectable for deterministic tests.
 */
export async function hashFileSha256(
  uri: string,
  reader: Sha256ChunkReader = defaultSha256ChunkReader,
  chunkSize: number = SHA256_CHUNK_SIZE,
): Promise<string> {
  if (!Number.isFinite(chunkSize) || chunkSize <= 0) {
    throw new Error('Chunk size must be a positive number');
  }
  const hasher = new Sha256();
  let offset = 0;
  for (;;) {
    const chunk = await reader(uri, offset, chunkSize);
    if (!chunk || chunk.length === 0) {
      break;
    }
    hasher.update(chunk);
    offset += chunk.length;
  }
  return hasher.digestHex();
}

export function shortFingerprint(sha256: string, length = 8): string {
  return sha256.slice(0, Math.max(1, length));
}

const SHA256_PATTERN = /^[0-9a-f]{64}$/;

export function isValidSha256(value: string): boolean {
  return SHA256_PATTERN.test(value);
}

export async function verifyFileSha256(
  uri: string,
  expectedSha256: string,
  reader: Sha256ChunkReader = defaultSha256ChunkReader,
): Promise<boolean> {
  if (!isValidSha256(expectedSha256)) {
    return false;
  }
  const actual = await hashFileSha256(uri, reader);
  return actual === expectedSha256;
}
