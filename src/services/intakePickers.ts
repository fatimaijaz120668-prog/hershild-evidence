import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import type { PickedIntakeFile } from './intakeService';

export type IntakePickerErrorCode = 'permission_denied' | 'picker_failed';

export class IntakePickerError extends Error {
  readonly code: IntakePickerErrorCode;

  constructor(code: IntakePickerErrorCode, message: string) {
    super(message);
    this.name = 'IntakePickerError';
    this.code = code;
  }
}

function fallbackFileName(uri: string, mimeType?: string | null, prefix = 'photo'): string {
  const withoutQuery = (uri.split('?')[0] ?? uri).split('#')[0] ?? uri;
  const segment = withoutQuery.split('/').pop() ?? '';
  if (segment && segment.includes('.')) {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  }
  const subtype = mimeType?.split('/')[1]?.split(';')[0]?.trim();
  const extension = subtype === 'jpeg' ? 'jpg' : subtype || 'jpg';
  return `${prefix}.${extension}`;
}

function fromImageAsset(asset: ImagePicker.ImagePickerAsset): PickedIntakeFile {
  return {
    uri: asset.uri,
    fileName: asset.fileName ?? fallbackFileName(asset.uri, asset.mimeType),
    mimeType: asset.mimeType ?? null,
    sizeBytes: asset.fileSize ?? null,
  };
}

export async function capturePhotoWithCamera(): Promise<PickedIntakeFile | null> {
  try {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new IntakePickerError(
        'permission_denied',
        'Camera permission was denied. Allow camera access in Android settings or choose a photo instead.',
      );
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 1,
    });
    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }
    return fromImageAsset(result.assets[0]!);
  } catch (error) {
    if (error instanceof IntakePickerError) {
      throw error;
    }
    throw new IntakePickerError(
      'picker_failed',
      'The camera could not open. Try again or choose a photo instead.',
    );
  }
}

export async function pickImageFromGallery(): Promise<PickedIntakeFile | null> {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      throw new IntakePickerError(
        'permission_denied',
        'Photo access was denied. Allow photo access in Android settings or take a photo instead.',
      );
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 1,
      selectionLimit: 1,
    });
    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }
    return fromImageAsset(result.assets[0]!);
  } catch (error) {
    if (error instanceof IntakePickerError) {
      throw error;
    }
    throw new IntakePickerError(
      'picker_failed',
      'The photo picker could not open. Try again.',
    );
  }
}

export type DocumentIntakeKind = 'chat_export' | 'document' | 'audio' | 'video';

const DOCUMENT_TYPES: Record<DocumentIntakeKind, string[]> = {
  chat_export: [
    'text/plain',
    'application/zip',
    'application/x-zip-compressed',
    'application/octet-stream',
  ],
  document: ['application/pdf'],
  audio: ['audio/*'],
  video: ['video/*'],
};

export async function pickDocumentFiles(
  kind: DocumentIntakeKind,
): Promise<PickedIntakeFile[] | null> {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: DOCUMENT_TYPES[kind],
      multiple: kind === 'chat_export',
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }
    return result.assets.map((asset) => ({
      uri: asset.uri,
      fileName: asset.name,
      mimeType: asset.mimeType ?? null,
      sizeBytes: asset.size ?? null,
    }));
  } catch {
    throw new IntakePickerError(
      'picker_failed',
      'The document picker could not open. Try again.',
    );
  }
}

/** Imports an audio file with the document picker. Recording is not enabled. */
export function pickAudioFiles(): Promise<PickedIntakeFile[] | null> {
  return pickDocumentFiles('audio');
}

/** Imports a video file with the document picker. Recording is not enabled. */
export function pickVideoFiles(): Promise<PickedIntakeFile[] | null> {
  return pickDocumentFiles('video');
}
