import { describe, expect, it, jest } from '@jest/globals';

import { base64ToBytes } from '../services/base64';
import {
  DEFAULT_OTS_CALENDAR_URL,
  OTS_DIGEST_PATTERN,
  requestOtsAnchor,
  writeOtsProofBesideBundle,
  type OtsFetch,
} from '../services/otsService';

const DIGEST = 'a'.repeat(64);

describe('optional OpenTimestamps anchor', () => {
  it('does nothing without explicit opt-in', async () => {
    const fetchImpl = jest.fn<OtsFetch>();
    const result = await requestOtsAnchor({
      digestHex: DIGEST,
      optedIn: false,
      fetchImpl,
    });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(result).toMatchObject({ status: 'not-created', reason: 'opt-in-required' });
  });

  it('rejects an invalid digest before any network call', async () => {
    const fetchImpl = jest.fn<OtsFetch>();
    const result = await requestOtsAnchor({
      digestHex: 'not-a-digest',
      optedIn: true,
      fetchImpl,
    });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(result).toMatchObject({ status: 'not-created', reason: 'invalid-digest' });
  });

  it('posts only the SHA-256 digest to the calendar and returns the proof', async () => {
    const proofBytes = Uint8Array.from([0x00, 0x4f, 0x54, 0x53, 0x01]);
    const fetchImpl = jest.fn<OtsFetch>(async () => ({
      ok: true,
      status: 200,
      arrayBuffer: async () => proofBytes.buffer.slice(0) as ArrayBuffer,
    }));

    const result = await requestOtsAnchor({
      digestHex: DIGEST,
      optedIn: true,
      fetchImpl,
      now: '2026-12-22T10:00:00.000Z',
    });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe(`${DEFAULT_OTS_CALENDAR_URL}/digest`);
    expect(init.method).toBe('POST');
    expect(init.body).toBe(DIGEST);
    expect(init.body).toMatch(OTS_DIGEST_PATTERN);
    expect(init.body).not.toContain('http');
    expect(init.body).not.toContain('fileName');
    expect(init.headers['Content-Type']).toBe('text/plain');
    expect(result.status).toBe('created');
    if (result.status === 'created') {
      expect(result.digestHex).toBe(DIGEST);
      expect(result.proofSizeBytes).toBe(proofBytes.length);
      expect(Array.from(base64ToBytes(result.proofBase64))).toEqual(Array.from(proofBytes));
      expect(result.createdAt).toBe('2026-12-22T10:00:00.000Z');
    }
  });

  it('fails safely when offline, when the calendar errors or returns an empty proof', async () => {
    const offline = await requestOtsAnchor({
      digestHex: DIGEST,
      optedIn: true,
      fetchImpl: async () => {
        throw new TypeError('Network request failed');
      },
    });
    expect(offline).toMatchObject({ status: 'not-created', reason: 'offline' });

    const httpError = await requestOtsAnchor({
      digestHex: DIGEST,
      optedIn: true,
      fetchImpl: async () => ({
        ok: false,
        status: 503,
        arrayBuffer: async () => new ArrayBuffer(0),
      }),
    });
    expect(httpError).toMatchObject({ status: 'not-created', reason: 'http-error' });

    const empty = await requestOtsAnchor({
      digestHex: DIGEST,
      optedIn: true,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        arrayBuffer: async () => new ArrayBuffer(0),
      }),
    });
    expect(empty).toMatchObject({ status: 'not-created', reason: 'empty-proof' });

    const aborted = await requestOtsAnchor({
      digestHex: DIGEST,
      optedIn: true,
      fetchImpl: async () => {
        const error = new Error('aborted');
        error.name = 'AbortError';
        throw error;
      },
    });
    expect(aborted).toMatchObject({ status: 'not-created', reason: 'unreachable' });
  });

  it('stores the proof and anchor metadata beside the bundle with digest only', async () => {
    const writes: Array<{ uri: string; content: Uint8Array | string }> = [];
    const proof = Uint8Array.from([1, 2, 3]);
    const uris = await writeOtsProofBesideBundle({
      bundleUri: 'file:///private/exports/bundle-1/complaint-bundle.zip',
      digestHex: DIGEST,
      calendarUrl: DEFAULT_OTS_CALENDAR_URL,
      createdAt: '2026-12-22T10:00:00.000Z',
      proofBytes: proof,
      writeFile: async (uri, content) => {
        writes.push({ uri, content });
      },
    });

    expect(uris).toEqual({
      proofUri: 'file:///private/exports/bundle-1/complaint-bundle.zip.ots',
      metadataUri: 'file:///private/exports/bundle-1/complaint-bundle.zip.anchor.json',
    });
    expect(writes).toHaveLength(2);
    expect(writes[0]?.content).toEqual(proof);
    const metadata = JSON.parse(String(writes[1]?.content)) as Record<string, unknown>;
    expect(metadata.digestSha256).toBe(DIGEST);
    expect(metadata.calendarUrl).toBe(DEFAULT_OTS_CALENDAR_URL);
    expect(String(metadata.note)).toContain('No file content was uploaded');
  });
});
