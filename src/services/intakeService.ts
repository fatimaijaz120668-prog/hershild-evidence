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

export type IntakeServiceErrorCode = IntakeRejectionCode | 'copy_failed';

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
};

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

export function deletePrivateCopy(
  localUri: string,
  fileSystem: IntakeFileSystem = defaultIntakeFileSystem,
): void {
  fileSystem.remove(localUri);
}
