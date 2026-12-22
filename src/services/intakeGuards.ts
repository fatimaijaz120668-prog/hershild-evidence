import {
  MAX_FILE_SIZE_BYTES,
  MAX_INTAKE_FILES,
  type IntakeSourceType,
} from '../schemas/intake';

export type IntakeRejectionCode =
  | 'empty_file'
  | 'too_large'
  | 'too_many_files'
  | 'unsupported_type';

export interface IntakePreCheckInput {
  sourceType: IntakeSourceType;
  fileName: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  existingCount: number;
}

export type IntakePreCheckResult =
  | { ok: true; mimeType: string; sizeBytes: number }
  | { ok: false; code: IntakeRejectionCode; message: string };

const IMAGE_EXTENSION_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  heif: 'image/heif',
  bmp: 'image/bmp',
};

const AUDIO_EXTENSION_MIME: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  opus: 'audio/opus',
  amr: 'audio/amr',
};

const VIDEO_EXTENSION_MIME: Record<string, string> = {
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  '3gp': 'video/3gpp',
};

const EXTENSION_MIME: Record<string, string> = {
  ...IMAGE_EXTENSION_MIME,
  ...AUDIO_EXTENSION_MIME,
  ...VIDEO_EXTENSION_MIME,
  txt: 'text/plain',
  zip: 'application/zip',
  pdf: 'application/pdf',
};

const CHAT_EXPORT_MIME_TYPES = new Set([
  'text/plain',
  'application/zip',
  'application/x-zip-compressed',
  'application/octet-stream',
]);

const CHAT_EXPORT_EXTENSIONS = new Set(['txt', 'zip']);

const REJECTION_MESSAGES: Record<IntakeRejectionCode, string> = {
  empty_file: 'That file is empty or could not be read. Choose another file.',
  too_large: 'That file is larger than 10 MB. Choose a smaller file.',
  too_many_files: 'You have reached the 10-file limit. Remove an item before adding more.',
  unsupported_type:
    'That file type is not supported here. Choose an image, a .txt/.zip chat export or a PDF.',
};

export function rejectionMessage(code: IntakeRejectionCode): string {
  return REJECTION_MESSAGES[code];
}

export function fileExtension(fileName: string): string {
  const trimmed = fileName.trim().toLowerCase();
  const dotIndex = trimmed.lastIndexOf('.');
  if (dotIndex <= 0 || dotIndex === trimmed.length - 1) {
    return '';
  }
  return trimmed.slice(dotIndex + 1);
}

export function inferMimeType(
  fileName: string,
  providedMimeType?: string | null,
): string {
  const normalizedProvided = providedMimeType?.trim().toLowerCase();
  if (normalizedProvided && normalizedProvided !== 'application/octet-stream') {
    return normalizedProvided;
  }
  const extension = fileExtension(fileName);
  const inferred = EXTENSION_MIME[extension];
  if (inferred) {
    return inferred;
  }
  if (normalizedProvided) {
    return normalizedProvided;
  }
  return 'application/octet-stream';
}

export function isSupportedForSource(
  sourceType: IntakeSourceType,
  mimeType: string,
  fileName: string,
): boolean {
  const extension = fileExtension(fileName);
  switch (sourceType) {
    case 'screenshot_photo':
      return mimeType.startsWith('image/') || extension in IMAGE_EXTENSION_MIME;
    case 'chat_export':
      return (
        CHAT_EXPORT_MIME_TYPES.has(mimeType) &&
        (CHAT_EXPORT_EXTENSIONS.has(extension) ||
          mimeType === 'text/plain' ||
          mimeType === 'application/zip' ||
          mimeType === 'application/x-zip-compressed')
      );
    case 'document':
      return mimeType === 'application/pdf' || extension === 'pdf';
    case 'audio':
      return mimeType.startsWith('audio/') || extension in AUDIO_EXTENSION_MIME;
    case 'video':
      return mimeType.startsWith('video/') || extension in VIDEO_EXTENSION_MIME;
    case 'link':
    case 'manual_note':
      return mimeType === 'text/plain' || extension === 'txt';
    default:
      return false;
  }
}

export function precheckIntakeCandidate(
  input: IntakePreCheckInput,
): IntakePreCheckResult {
  if (input.existingCount >= MAX_INTAKE_FILES) {
    return {
      ok: false,
      code: 'too_many_files',
      message: REJECTION_MESSAGES.too_many_files,
    };
  }

  if (
    input.sizeBytes === undefined ||
    input.sizeBytes === null ||
    !Number.isFinite(input.sizeBytes) ||
    input.sizeBytes <= 0
  ) {
    return {
      ok: false,
      code: 'empty_file',
      message: REJECTION_MESSAGES.empty_file,
    };
  }

  if (input.sizeBytes > MAX_FILE_SIZE_BYTES) {
    return {
      ok: false,
      code: 'too_large',
      message: REJECTION_MESSAGES.too_large,
    };
  }

  const mimeType = inferMimeType(input.fileName, input.mimeType);
  if (!isSupportedForSource(input.sourceType, mimeType, input.fileName)) {
    return {
      ok: false,
      code: 'unsupported_type',
      message: REJECTION_MESSAGES.unsupported_type,
    };
  }

  return { ok: true, mimeType, sizeBytes: Math.trunc(input.sizeBytes) };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '0 B';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
