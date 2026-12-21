import { gcm } from '@noble/ciphers/aes.js';

import { base64ToBytes, bytesToBase64 } from './base64';
import { sha256Hex } from './sha256';

export const T3_KEY_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const T3_KEY_BYTES = 32;
export const T3_NONCE_BYTES = 12;
const T3_MAGIC = new Uint8Array([0x48, 0x53, 0x48, 0x49, 0x45, 0x4c, 0x44, 0x31]); // HSHIELD1

export class T3CryptoError extends Error {
  readonly code: 'key_expired' | 'invalid_key' | 'invalid_payload' | 'decrypt_failed';

  constructor(code: T3CryptoError['code'], message: string) {
    super(message);
    this.name = 'T3CryptoError';
    this.code = code;
  }
}

export interface T3KeyMetadata {
  artifactId: string;
  keyId: string;
  keyBase64: string;
  createdAt: string;
  keyExpiresAt: string;
}

export type RandomBytesSource = (length: number) => Uint8Array | Promise<Uint8Array>;

async function randomBytesAsync(source: RandomBytesSource, length: number): Promise<Uint8Array> {
  const bytes = await source(length);
  if (!(bytes instanceof Uint8Array) || bytes.length !== length) {
    throw new T3CryptoError('invalid_key', 'Secure random bytes could not be generated.');
  }
  return bytes;
}

export function isT3KeyExpired(
  keyExpiresAt: string,
  now = new Date().toISOString(),
): boolean {
  const expiry = Date.parse(keyExpiresAt);
  const current = Date.parse(now);
  if (Number.isNaN(expiry) || Number.isNaN(current)) {
    return true;
  }
  return current >= expiry;
}

/**
 * Creates a fresh AES-256 key for one T3 artifact. The key expires after
 * T3_KEY_TTL_MS and must be shared separately from the bundle.
 */
export async function generateT3Key(input: {
  artifactId: string;
  now?: string;
  ttlMs?: number;
  randomBytes: RandomBytesSource;
}): Promise<T3KeyMetadata> {
  const now = input.now ?? new Date().toISOString();
  const ttlMs = input.ttlMs ?? T3_KEY_TTL_MS;
  const key = await randomBytesAsync(input.randomBytes, T3_KEY_BYTES);
  const keyBase64 = bytesToBase64(key);
  const keyId = `key_${sha256Hex(key).slice(0, 16)}`;
  return {
    artifactId: input.artifactId,
    keyId,
    keyBase64,
    createdAt: now,
    keyExpiresAt: new Date(Date.parse(now) + ttlMs).toISOString(),
  };
}

function decodeKey(keyBase64: string): Uint8Array {
  try {
    const key = base64ToBytes(keyBase64);
    if (key.length !== T3_KEY_BYTES) {
      throw new Error('wrong length');
    }
    return key;
  } catch {
    throw new T3CryptoError('invalid_key', 'The T3 key is not a valid 256-bit key.');
  }
}

/** AES-256-GCM encryption with a 12-byte nonce and magic header. */
export function encryptT3Bytes(
  plaintext: Uint8Array,
  keyBase64: string,
  nonce: Uint8Array,
): Uint8Array {
  const key = decodeKey(keyBase64);
  if (nonce.length !== T3_NONCE_BYTES) {
    throw new T3CryptoError('invalid_payload', 'The T3 nonce must be 12 bytes.');
  }
  const ciphertext = gcm(key, nonce).encrypt(plaintext);
  const output = new Uint8Array(T3_MAGIC.length + T3_NONCE_BYTES + ciphertext.length);
  output.set(T3_MAGIC, 0);
  output.set(nonce, T3_MAGIC.length);
  output.set(ciphertext, T3_MAGIC.length + T3_NONCE_BYTES);
  return output;
}

export async function createT3EncryptedPayload(input: {
  plaintext: Uint8Array;
  keyBase64: string;
  randomBytes: RandomBytesSource;
}): Promise<Uint8Array> {
  const nonce = await randomBytesAsync(input.randomBytes, T3_NONCE_BYTES);
  return encryptT3Bytes(input.plaintext, input.keyBase64, nonce);
}

/** Refuses expired keys before trying to decrypt. */
export function decryptT3Bytes(
  encrypted: Uint8Array,
  keyBase64: string,
  keyExpiresAt: string,
  now = new Date().toISOString(),
): Uint8Array {
  if (isT3KeyExpired(keyExpiresAt, now)) {
    throw new T3CryptoError('key_expired', 'The T3 key has expired.');
  }
  const key = decodeKey(keyBase64);
  if (encrypted.length < T3_MAGIC.length + T3_NONCE_BYTES + 16) {
    throw new T3CryptoError('invalid_payload', 'The encrypted T3 file is incomplete.');
  }
  for (let index = 0; index < T3_MAGIC.length; index += 1) {
    if (encrypted[index] !== T3_MAGIC[index]) {
      throw new T3CryptoError('invalid_payload', 'The encrypted T3 file has an unknown format.');
    }
  }
  const nonce = encrypted.slice(T3_MAGIC.length, T3_MAGIC.length + T3_NONCE_BYTES);
  const ciphertext = encrypted.slice(T3_MAGIC.length + T3_NONCE_BYTES);
  try {
    return gcm(key, nonce).decrypt(ciphertext);
  } catch {
    throw new T3CryptoError('decrypt_failed', 'The T3 file could not be decrypted with this key.');
  }
}
