import { Directory, File, Paths } from 'expo-file-system';

import {
  artifactDraftSchema,
  type ArtifactDraft,
  type IntakeSourceMethod,
  type IntakeSourceType,
} from '../schemas/intake';
import {
  fileExtension,
  precheckIntakeCandidate,
  rejectionMessage,
  type IntakeRejectionCode,
} from './intakeGuards';
import {
  defaultSha256ChunkReader,
  hashFileSha256,
  verifyFileSha256,
  type Sha256ChunkReader,
} from './sha256';
import type { ParserSummary } from '../schemas/parsers';
import {
  extractSearchableText,
  parseArtifactPrivateCopy,
} from './parsers/artifactParser';

export type IntakeServiceErrorCode =
  | IntakeRejectionCode
  | 'copy_failed'
  | 'hash_failed';

export class IntakeError extends Error {
  readonly code: IntakeServiceErrorCode;

  constructor(code: IntakeServiceErrorCode, message: string) {
    super(message);
    this.name = 'IntakeError';
    this.code = code;
  }
}

export interface PickedIntakeFile {
  uri: string;
  fileName: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
}

export interface IntakeFileSystem {
  createDestination(storedFileName: string): string;
  getSize(uri: string): number | null;
  copy(sourceUri: string, destinationUri: string): Promise<void>;
  remove(uri: string): void;
  readChunk?: Sha256ChunkReader;
  writeText?: (destinationUri: string, content: string) => Promise<void>;
}

const INTAKE_FOLDER_PARTS = ['evidence', 'intake'] as const;

function getIntakeDirectory(): Directory {
  const directory = new Directory(Paths.document, ...INTAKE_FOLDER_PARTS);
  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }
  return directory;
}

export const defaultIntakeFileSystem: IntakeFileSystem = {
  createDestination(storedFileName) {
    const directory = getIntakeDirectory();
    return new File(directory, storedFileName).uri;
  },
  getSize(uri) {
    try {
      const file = new File(uri);
      return file.exists ? file.size : null;
    } catch {
      return null;
    }
  },
  async copy(sourceUri, destinationUri) {
    const source = new File(sourceUri);
    if (!source.exists) {
      throw new Error('Source file is missing or unreadable');
    }
    const destination = new File(destinationUri);
    await source.copy(destination, { overwrite: false });
  },
  remove(uri) {
    try {
      const file = new File(uri);
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Removing a partial copy is best-effort; the draft is never recorded.
    }
  },
  readChunk: defaultSha256ChunkReader,
  async writeText(destinationUri, content) {
    const file = new File(destinationUri);
    file.write(content);
  },
};

async function readAllPrivateBytes(
  uri: string,
  fileSystem: IntakeFileSystem,
): Promise<Uint8Array> {
  const reader = fileSystem.readChunk ?? defaultSha256ChunkReader;
  const chunks: Uint8Array[] = [];
  const chunkSize = 64 * 1024;
  let offset = 0;
  for (;;) {
    const chunk = await reader(uri, offset, chunkSize);
    if (chunk.length === 0) break;
    chunks.push(chunk);
    offset += chunk.length;
    if (chunk.length < chunkSize) break;
    if (offset > 10 * 1024 * 1024) break;
  }
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const chunk of chunks) {
    out.set(chunk, cursor);
    cursor += chunk.length;
  }
  return out;
}

let fallbackSequence = 0;

export function createIntakeId(now = Date.now()): string {
  fallbackSequence += 1;
  const random = Math.random().toString(36).slice(2, 8);
  return `art_${now.toString(36)}_${fallbackSequence.toString(36)}_${random}`;
}

export function buildStoredFileName(
  originalFileName: string,
  importedAt: string,
  id: string,
): string {
  const extension = fileExtension(originalFileName);
  const stamp = importedAt.replace(/[^0-9]/g, '').slice(0, 14) || '00000000000000';
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'draft';
  return extension ? `${stamp}-${safeId}.${extension}` : `${stamp}-${safeId}`;
}

export interface CopyPickedFileInput {
  file: PickedIntakeFile;
  sourceType: IntakeSourceType;
  sourceMethod: IntakeSourceMethod;
  existingCount: number;
  now?: string;
  id?: string;
  fileSystem?: IntakeFileSystem;
  hashReader?: Sha256ChunkReader;
  parser?: (input: {
    uri: string;
    sourceType: IntakeSourceType;
    fileName: string;
    mimeType: string;
  }) => Promise<ParserSummary | null>;
}

/**
 * Copies a picked/captured file into the app-private evidence folder.
 * The original URI is only read; it is never modified or deleted.
 * Returns a validated draft only after the private copy exists and is non-empty.
 */
export async function copyPickedFileToPrivateStorage(
  input: CopyPickedFileInput,
): Promise<ArtifactDraft> {
  const fileSystem = input.fileSystem ?? defaultIntakeFileSystem;
  const importedAt = input.now ?? new Date().toISOString();
  const id = input.id ?? createIntakeId();
  const originalFileName = input.file.fileName.trim() || 'evidence';
  const reportedSize =
    input.file.sizeBytes ?? fileSystem.getSize(input.file.uri);

  const precheck = precheckIntakeCandidate({
    sourceType: input.sourceType,
    fileName: originalFileName,
    mimeType: input.file.mimeType,
    sizeBytes: reportedSize,
    existingCount: input.existingCount,
  });
  if (!precheck.ok) {
    throw new IntakeError(precheck.code, precheck.message);
  }

  const storedFileName = buildStoredFileName(originalFileName, importedAt, id);
  let destinationUri = '';
  try {
    destinationUri = fileSystem.createDestination(storedFileName);
    await fileSystem.copy(input.file.uri, destinationUri);
  } catch {
    if (destinationUri) {
      fileSystem.remove(destinationUri);
    }
    throw new IntakeError(
      'copy_failed',
      'The file could not be copied into private storage. Check free space and try again.',
    );
  }

  const copiedSize = fileSystem.getSize(destinationUri);
  if (copiedSize === null || copiedSize <= 0) {
    fileSystem.remove(destinationUri);
    throw new IntakeError(
      'copy_failed',
      'The copied file could not be read. Try choosing it again.',
    );
  }
  if (copiedSize > precheck.sizeBytes) {
    const recheck = precheckIntakeCandidate({
      sourceType: input.sourceType,
      fileName: originalFileName,
      mimeType: precheck.mimeType,
      sizeBytes: copiedSize,
      existingCount: input.existingCount,
    });
    if (!recheck.ok) {
      fileSystem.remove(destinationUri);
      throw new IntakeError(recheck.code, rejectionMessage(recheck.code));
    }
  }

  let sha256: string;
  try {
    const reader =
      input.hashReader ?? fileSystem.readChunk ?? defaultSha256ChunkReader;
    sha256 = await hashFileSha256(destinationUri, reader);
  } catch {
    fileSystem.remove(destinationUri);
    throw new IntakeError(
      'hash_failed',
      'The private copy could not be hashed. Try again.',
    );
  }

  let parserSummary: ParserSummary | null = null;
  try {
    const parser = input.parser ?? parseArtifactPrivateCopy;
    parserSummary = await parser({
      uri: destinationUri,
      sourceType: input.sourceType,
      fileName: originalFileName,
      mimeType: precheck.mimeType,
    });
  } catch {
    parserSummary = null;
  }

  let textContent: string | undefined;
  if (input.sourceType === 'chat_export') {
    try {
      const bytes = await readAllPrivateBytes(destinationUri, fileSystem);
      const extracted = extractSearchableText({
        bytes,
        sourceType: 'chat_export',
        fileName: originalFileName,
        mimeType: precheck.mimeType,
      });
      if (extracted.trim().length > 0) {
        textContent = extracted;
      }
    } catch {
      textContent = undefined;
    }
  }

  const draft = artifactDraftSchema.safeParse({
    id,
    sourceType: input.sourceType,
    sourceMethod: input.sourceMethod,
    fileName: originalFileName,
    mimeType: precheck.mimeType,
    sizeBytes: copiedSize,
    localUri: destinationUri,
    importedAt,
    status: 'ready',
    sha256,
    ...(parserSummary ? { parserSummary } : {}),
    ...(textContent ? { textContent } : {}),
  });
  if (!draft.success) {
    fileSystem.remove(destinationUri);
    throw new IntakeError(
      'copy_failed',
      'The drafted item could not be saved. Try again.',
    );
  }
  return draft.data;
}

/** Re-verifies a saved private copy against its recorded SHA-256 digest. */
export async function recheckPrivateCopySha256(
  draft: Pick<ArtifactDraft, 'localUri' | 'sha256'>,
  reader: Sha256ChunkReader = defaultSha256ChunkReader,
): Promise<boolean> {
  try {
    return await verifyFileSha256(draft.localUri, draft.sha256, reader);
  } catch {
    return false;
  }
}

export function deletePrivateCopy(
  localUri: string,
  fileSystem: IntakeFileSystem = defaultIntakeFileSystem,
): void {
  fileSystem.remove(localUri);
}

export interface CreateTextArtifactInput {
  sourceType: 'link' | 'manual_note';
  text: string;
  existingCount: number;
  now?: string;
  id?: string;
  fileSystem?: IntakeFileSystem;
}

/**
 * Saves a user-written link/profile record or manual note as a private text
 * file with a SHA-256 checksum, under the same count and size guardrails.
 */
export async function createTextArtifact(input: CreateTextArtifactInput): Promise<ArtifactDraft> {
  const fileSystem = input.fileSystem ?? defaultIntakeFileSystem;
  const text = input.text.trim();
  if (text.length === 0) {
    throw new IntakeError('empty_file', 'Write something before saving.');
  }
  const importedAt = input.now ?? new Date().toISOString();
  const id = input.id ?? createIntakeId();
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > 10 * 1024 * 1024) {
    throw new IntakeError('too_large', 'That note is larger than 10 MB.');
  }
  const precheck = precheckIntakeCandidate({
    sourceType: input.sourceType,
    fileName: `${input.sourceType}.txt`,
    mimeType: 'text/plain',
    sizeBytes: bytes.length,
    existingCount: input.existingCount,
  });
  if (!precheck.ok) {
    throw new IntakeError(precheck.code, precheck.message);
  }

  const stamp = importedAt.replace(/[^0-9]/g, '').slice(0, 12) || 'record';
  const prefix = input.sourceType === 'link' ? 'link-record' : 'manual-note';
  const originalFileName = `${prefix}-${stamp}.txt`;
  const storedFileName = buildStoredFileName(originalFileName, importedAt, id);
  let destinationUri = '';
  try {
    destinationUri = fileSystem.createDestination(storedFileName);
    const writer = fileSystem.writeText ?? defaultIntakeFileSystem.writeText!;
    await writer(destinationUri, text);
  } catch {
    if (destinationUri) {
      fileSystem.remove(destinationUri);
    }
    throw new IntakeError('copy_failed', 'The note could not be saved. Try again.');
  }
  const copiedSize = fileSystem.getSize(destinationUri);
  if (copiedSize === null || copiedSize <= 0) {
    fileSystem.remove(destinationUri);
    throw new IntakeError('copy_failed', 'The saved note could not be read. Try again.');
  }
  let sha256: string;
  try {
    const reader = fileSystem.readChunk ?? defaultSha256ChunkReader;
    sha256 = await hashFileSha256(destinationUri, reader);
  } catch {
    fileSystem.remove(destinationUri);
    throw new IntakeError('hash_failed', 'The saved note could not be hashed. Try again.');
  }
  const draft = artifactDraftSchema.safeParse({
    id,
    sourceType: input.sourceType,
    sourceMethod: 'manual',
    fileName: originalFileName,
    mimeType: 'text/plain',
    sizeBytes: copiedSize,
    localUri: destinationUri,
    importedAt,
    status: 'ready',
    sha256,
    textContent: text.slice(0, 10_000),
  });
  if (!draft.success) {
    fileSystem.remove(destinationUri);
    throw new IntakeError('copy_failed', 'The note could not be saved. Try again.');
  }
  return draft.data;
}
