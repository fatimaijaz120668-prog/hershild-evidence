import { File } from 'expo-file-system';

import { bytesToBase64 } from './base64';

export const DEFAULT_OTS_CALENDAR_URL = 'https://a.pool.opentimestamps.org';
export const OTS_DIGEST_PATTERN = /^[0-9a-f]{64}$/;
const DEFAULT_TIMEOUT_MS = 15_000;

export type OtsNotCreatedReason =
  | 'opt-in-required'
  | 'invalid-digest'
  | 'offline'
  | 'unreachable'
  | 'http-error'
  | 'empty-proof';

export type OtsAnchorResult =
  | {
      status: 'created';
      digestHex: string;
      calendarUrl: string;
      createdAt: string;
      proofSizeBytes: number;
      proofBase64: string;
    }
  | {
      status: 'not-created';
      digestHex: string;
      calendarUrl: string;
      reason: OtsNotCreatedReason;
    };

export interface OtsFetchResponse {
  ok: boolean;
  status?: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export type OtsFetch = (
  url: string,
  init: {
    method: string;
    headers: Record<string, string>;
    body: string;
    signal?: AbortSignal;
  },
) => Promise<OtsFetchResponse>;

export interface RequestOtsAnchorInput {
  digestHex: string;
  /** Explicit user opt-in. Without it no network request is made. */
  optedIn: boolean;
  calendarUrl?: string;
  fetchImpl?: OtsFetch;
  now?: string;
  timeoutMs?: number;
}

function normalizeCalendarUrl(url: string): string {
  return url.replace(/\/+$/, '');
}

/**
 * Sends ONLY the SHA-256 digest to an OpenTimestamps calendar over HTTPS.
 * Never includes file bytes, file names or account data. No account is
 * required. Network failures are reported honestly as "not created".
 */
export async function requestOtsAnchor(
  input: RequestOtsAnchorInput,
): Promise<OtsAnchorResult> {
  const calendarUrl = normalizeCalendarUrl(input.calendarUrl ?? DEFAULT_OTS_CALENDAR_URL);
  const digestHex = input.digestHex.trim().toLowerCase();
  const base = { digestHex, calendarUrl };
  if (!input.optedIn) {
    return { ...base, status: 'not-created', reason: 'opt-in-required' };
  }
  if (!OTS_DIGEST_PATTERN.test(digestHex)) {
    return { ...base, status: 'not-created', reason: 'invalid-digest' };
  }
  const fetchImpl: OtsFetch | undefined =
    input.fetchImpl ?? (typeof fetch === 'function' ? (fetch as unknown as OtsFetch) : undefined);
  if (!fetchImpl) {
    return { ...base, status: 'not-created', reason: 'offline' };
  }

  let timer: ReturnType<typeof setTimeout> | null = null;
  const controller =
    typeof AbortController === 'function' ? new AbortController() : null;
  try {
    const request = fetchImpl(`${calendarUrl}/digest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain',
        Accept: 'application/octet-stream',
      },
      body: digestHex,
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (controller) {
      timer = setTimeout(() => controller.abort(), input.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    }
    const response = await request;
    if (!response.ok) {
      return { ...base, status: 'not-created', reason: 'http-error' };
    }
    const proof = new Uint8Array(await response.arrayBuffer());
    if (proof.length === 0) {
      return { ...base, status: 'not-created', reason: 'empty-proof' };
    }
    return {
      ...base,
      status: 'created',
      createdAt: input.now ?? new Date().toISOString(),
      proofSizeBytes: proof.length,
      proofBase64: bytesToBase64(proof),
    };
  } catch (caught) {
    const name = (caught as { name?: string } | null)?.name;
    if (name === 'AbortError' || name === 'TimeoutError') {
      return { ...base, status: 'not-created', reason: 'unreachable' };
    }
    return { ...base, status: 'not-created', reason: 'offline' };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface WriteOtsProofInput {
  bundleUri: string;
  digestHex: string;
  calendarUrl: string;
  createdAt: string;
  proofBytes: Uint8Array;
  writeFile?: (uri: string, content: Uint8Array | string) => Promise<void>;
}

async function defaultWriteFile(uri: string, content: Uint8Array | string): Promise<void> {
  const file = new File(uri);
  if (file.exists) {
    file.delete();
  }
  await file.write(content);
}

/** Stores the OTS proof and anchor metadata beside the exported bundle. */
export async function writeOtsProofBesideBundle(
  input: WriteOtsProofInput,
): Promise<{ proofUri: string; metadataUri: string }> {
  const writer = input.writeFile ?? defaultWriteFile;
  const proofUri = `${input.bundleUri}.ots`;
  const metadataUri = `${input.bundleUri}.anchor.json`;
  await writer(proofUri, input.proofBytes);
  await writer(
    metadataUri,
    JSON.stringify(
      {
        schemaVersion: '1.0',
        service: 'OpenTimestamps',
        calendarUrl: input.calendarUrl,
        digestSha256: input.digestHex,
        anchoredAt: input.createdAt,
        proofFile: 'complaint-bundle.zip.ots',
        note: 'Only the SHA-256 digest of complaint-bundle.zip was sent. No file content was uploaded.',
      },
      null,
      2,
    ),
  );
  return { proofUri, metadataUri };
}
