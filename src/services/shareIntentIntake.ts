import type { ShareIntent } from 'expo-share-intent';

import type { IntakeSourceType } from '../schemas/intake';
import { fileExtension } from './intakeGuards';
import type { PickedIntakeFile } from './intakeService';

export interface SharedIntakeEntry {
  file: PickedIntakeFile;
  sourceType: IntakeSourceType;
}

export interface SharedIntakeSelection {
  accepted: SharedIntakeEntry[];
  unsupportedCount: number;
  hasText: boolean;
}

const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'heic',
  'heif',
  'bmp',
]);

function fileNameFromPath(path: string): string {
  const cleaned = path.split('?')[0]?.split('#')[0] ?? path;
  const segment = cleaned.split('/').pop() ?? '';
  if (!segment) {
    return 'shared-file';
  }
  try {
    return decodeURIComponent(segment) || 'shared-file';
  } catch {
    return segment;
  }
}

export function classifySharedFile(
  file: Pick<PickedIntakeFile, 'fileName' | 'mimeType'>,
): IntakeSourceType | null {
  const mime = (file.mimeType ?? '').toLowerCase();
  const extension = fileExtension(file.fileName);
  if (mime.startsWith('image/') || IMAGE_EXTENSIONS.has(extension)) {
    return 'screenshot_photo';
  }
  if (mime === 'application/pdf' || extension === 'pdf') {
    return 'document';
  }
  if (
    mime === 'text/plain' ||
    mime === 'application/zip' ||
    mime === 'application/x-zip-compressed' ||
    extension === 'txt' ||
    extension === 'zip'
  ) {
    return 'chat_export';
  }
  return null;
}

export function shareIntentToIntakeSelection(
  shareIntent: Pick<ShareIntent, 'files' | 'text' | 'webUrl'>,
): SharedIntakeSelection {
  const accepted: SharedIntakeEntry[] = [];
  let unsupportedCount = 0;

  for (const shared of shareIntent.files ?? []) {
    const path = shared.path;
    if (!path) {
      continue;
    }
    const file: PickedIntakeFile = {
      uri: path,
      fileName: shared.fileName?.trim() || fileNameFromPath(path),
      mimeType: shared.mimeType ?? null,
      sizeBytes: typeof shared.size === 'number' ? shared.size : null,
    };
    const sourceType = classifySharedFile(file);
    if (!sourceType) {
      unsupportedCount += 1;
      continue;
    }
    accepted.push({ file, sourceType });
  }

  return {
    accepted,
    unsupportedCount,
    hasText: Boolean(shareIntent.text || shareIntent.webUrl),
  };
}

export function sharedIntakeKey(
  shareIntent: Pick<ShareIntent, 'files' | 'text' | 'webUrl' | 'type'>,
): string {
  const files = (shareIntent.files ?? [])
    .map((file) => `${file.path}|${file.fileName}|${file.mimeType}|${file.size ?? ''}`)
    .join(',');
  return `${shareIntent.type ?? ''}#${shareIntent.text ?? ''}#${shareIntent.webUrl ?? ''}#${files}`;
}
