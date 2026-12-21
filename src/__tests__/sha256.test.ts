import { describe, expect, it } from '@jest/globals';

import {
  Sha256,
  hashFileSha256,
  isValidSha256,
  sha256Hex,
  shortFingerprint,
  verifyFileSha256,
  type Sha256ChunkReader,
} from '../services/sha256';

function chunkedReader(bytes: Uint8Array, maxChunk: number): {
  reader: Sha256ChunkReader;
  calls: number[];
} {
  const calls: number[] = [];
  const reader: Sha256ChunkReader = async (_uri, offset, length) => {
    calls.push(length);
    const end = Math.min(offset + Math.min(length, maxChunk), bytes.length);
    return bytes.subarray(offset, end);
  };
  return { reader, calls };
}

describe('SHA-256 hashing', () => {
  it('matches known NIST SHA-256 vectors', () => {
    expect(sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(
      sha256Hex(
        'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq',
      ),
    ).toBe('248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
  });

  it('hashes multibyte UTF-8 text', () => {
    expect(sha256Hex('ہرشیلڈ')).toBe(
      '3c763706c0bbd0b0b961993460ac89cf82c2e8dc32a4a6bb5ab99f3fbefbd485',
    );
    expect(isValidSha256(sha256Hex('ہرشیلڈ'))).toBe(true);
  });

  it('produces the same digest when data is fed in many small chunks', async () => {
    const bytes = Uint8Array.from({ length: 300_000 }, (_, index) => index % 257);
    const expected = sha256Hex(bytes);
    const { reader, calls } = chunkedReader(bytes, 4096);

    await expect(hashFileSha256('file:///private/a.bin', reader, 4096)).resolves.toBe(
      expected,
    );
    expect(calls.length).toBeGreaterThan(10);
  });

  it('handles block-boundary lengths through the incremental API', () => {
    for (const length of [55, 56, 57, 63, 64, 65, 127, 128, 129]) {
      const bytes = Uint8Array.from({ length }, (_, index) => (index * 7) % 256);
      const hasher = new Sha256();
      hasher.update(bytes.subarray(0, Math.floor(length / 2)));
      hasher.update(bytes.subarray(Math.floor(length / 2)));
      expect(hasher.digestHex()).toBe(sha256Hex(bytes));
    }
  });

  it('verifies a matching digest and rejects modified bytes', async () => {
    const bytes = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]);
    const expected = sha256Hex(bytes);
    const { reader } = chunkedReader(bytes, 3);

    await expect(verifyFileSha256('file:///private/a.bin', expected, reader)).resolves.toBe(true);
    await expect(verifyFileSha256('file:///private/a.bin', '0'.repeat(64), reader)).resolves.toBe(
      false,
    );
    await expect(verifyFileSha256('file:///private/a.bin', 'not-a-hash', reader)).resolves.toBe(
      false,
    );
  });

  it('rejects a finalized hasher reuse and exposes a short fingerprint', () => {
    const hasher = new Sha256().update(Uint8Array.from([1, 2, 3]));
    hasher.digestHex();
    expect(() => hasher.update(Uint8Array.from([4]))).toThrow();
    expect(shortFingerprint('abcdef0123456789'.repeat(4))).toBe('abcdef01');
  });
});
