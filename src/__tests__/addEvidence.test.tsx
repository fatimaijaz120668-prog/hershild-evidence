import React from 'react';
import { Alert, type AlertButton } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { GluestackUIProvider } from '../components/ui/gluestack-ui-provider';
import { AddEvidenceScreen } from '../screens/AddEvidenceScreen';
import type { ArtifactDraft } from '../schemas/intake';
import { IntakePickerError } from '../services/intakePickers';
import {
  IntakeError,
  type PickedIntakeFile,
} from '../services/intakeService';
import { useConsentStore } from '../store/consentStore';
import { useIntakeStore } from '../store/intakeStore';

const mockReplace = jest.fn();
const mockPush = jest.fn();
type DocumentKind = 'chat_export' | 'document' | 'audio' | 'video';
type CopyPickedInput = {
  file: PickedIntakeFile;
  sourceType: 'screenshot_photo' | 'chat_export' | 'document' | 'audio' | 'video';
  sourceMethod: 'camera' | 'gallery' | 'document_picker' | 'share_sheet';
  existingCount: number;
};
type TextArtifactInput = {
  sourceType: 'link' | 'manual_note';
  text: string;
  existingCount: number;
};
const mockCapture = jest.fn<() => Promise<PickedIntakeFile | null>>();
const mockPickGallery = jest.fn<() => Promise<PickedIntakeFile | null>>();
const mockPickDocument = jest.fn<(kind: DocumentKind) => Promise<PickedIntakeFile[] | null>>();
const mockPickAudio = jest.fn<() => Promise<PickedIntakeFile[] | null>>();
const mockPickVideo = jest.fn<() => Promise<PickedIntakeFile[] | null>>();
const mockCopy = jest.fn<(input: CopyPickedInput) => Promise<ArtifactDraft>>();
const mockCreateText = jest.fn<(input: TextArtifactInput) => Promise<ArtifactDraft>>();
const mockDelete = jest.fn<(uri: string) => void>();
const mockResetShareIntent = jest.fn();
let mockHasShareIntent = false;
let mockShareIntent: {
  files: Array<{
    path: string;
    fileName: string;
    mimeType: string;
    size: number | null;
    width: number | null;
    height: number | null;
    duration: number | null;
  }> | null;
  text: string | null;
  webUrl: string | null;
  type: 'media' | 'file' | 'text' | 'weburl' | null;
} = { files: null, text: null, webUrl: null, type: null };

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
}));

jest.mock('expo-share-intent', () => ({
  useShareIntentContext: () => ({
    isReady: true,
    hasShareIntent: mockHasShareIntent,
    shareIntent: mockShareIntent,
    resetShareIntent: mockResetShareIntent,
    error: null,
  }),
  ShareIntentProvider: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('../services/intakePickers', () => {
  class MockIntakePickerError extends Error {
    code: string;
    constructor(code: string, message: string) {
      super(message);
      this.name = 'IntakePickerError';
      this.code = code;
    }
  }
  return {
    IntakePickerError: MockIntakePickerError,
    capturePhotoWithCamera: () => mockCapture(),
    pickImageFromGallery: () => mockPickGallery(),
    pickDocumentFiles: (kind: DocumentKind) => mockPickDocument(kind),
    pickAudioFiles: () => mockPickAudio(),
    pickVideoFiles: () => mockPickVideo(),
  };
});

jest.mock('../services/intakeService', () => {
  class MockIntakeError extends Error {
    code: string;
    constructor(code: string, message: string) {
      super(message);
      this.name = 'IntakeError';
      this.code = code;
    }
  }
  return {
    IntakeError: MockIntakeError,
    copyPickedFileToPrivateStorage: (input: CopyPickedInput) => mockCopy(input),
    createTextArtifact: (input: TextArtifactInput) => mockCreateText(input),
    deletePrivateCopy: (uri: string) => mockDelete(uri),
  };
});

function makeDraft(id: string, fileName = 'screenshot.png'): ArtifactDraft {
  return {
    id,
    sourceType: 'screenshot_photo',
    sourceMethod: 'gallery',
    fileName,
    mimeType: 'image/png',
    sizeBytes: 2048,
    localUri: `file:///private/evidence/intake/${id}.png`,
    importedAt: '2026-12-20T10:00:00.000Z',
    status: 'ready',
    sha256: id.padEnd(64, '0').slice(0, 64).replace(/[^0-9a-f]/g, 'a'),
  };
}

async function renderScreen() {
  return render(
    <GluestackUIProvider mode="light">
      <AddEvidenceScreen />
    </GluestackUIProvider>,
  );
}

describe('AddEvidenceScreen', () => {
  beforeEach(() => {
    useIntakeStore.getState().clear();
    useConsentStore.getState().reset();
    mockReplace.mockClear();
    mockPush.mockClear();
    mockCapture.mockReset();
    mockPickGallery.mockReset();
    mockPickDocument.mockReset();
    mockPickAudio.mockReset();
    mockPickVideo.mockReset();
    mockCopy.mockReset();
    mockCreateText.mockReset();
    mockDelete.mockReset();
    mockResetShareIntent.mockClear();
    mockHasShareIntent = false;
    mockShareIntent = { files: null, text: null, webUrl: null, type: null };
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('lists all seven intake paths with visible text labels and the empty state', async () => {
    await renderScreen();

    expect(screen.getByTestId('path-screenshot-photo')).toBeOnTheScreen();
    expect(screen.getByTestId('path-chat-export')).toBeOnTheScreen();
    expect(screen.getByTestId('path-link-profile')).toBeOnTheScreen();
    expect(screen.getByTestId('path-audio')).toBeOnTheScreen();
    expect(screen.getByTestId('path-video')).toBeOnTheScreen();
    expect(screen.getByTestId('path-document')).toBeOnTheScreen();
    expect(screen.getByTestId('path-manual-note')).toBeOnTheScreen();
    expect(screen.getByTestId('intake-empty')).toBeOnTheScreen();
    expect(screen.getByTestId('intake-count')).toHaveTextContent('Saved files: 0 / 10');
    expect(screen.queryAllByText('Planned for a later step')).toHaveLength(0);
    expect(screen.getByTestId('intake-save-link')).toBeOnTheScreen();
    expect(screen.getByTestId('intake-save-note')).toBeOnTheScreen();
    expect(screen.getByTestId('intake-choose-audio')).toBeOnTheScreen();
    expect(screen.getByTestId('intake-choose-video')).toBeOnTheScreen();
  });

  it('copies a chosen screenshot into private storage and lists it', async () => {
    const picked: PickedIntakeFile = {
      uri: 'content://gallery/shot.png',
      fileName: 'shot.png',
      mimeType: 'image/png',
      sizeBytes: 2048,
    };
    const draft = makeDraft('art_1', 'shot.png');
    mockPickGallery.mockResolvedValueOnce(picked);
    mockCopy.mockResolvedValueOnce(draft);

    await renderScreen();
    await fireEvent.press(screen.getByTestId('intake-choose-photo'));

    await waitFor(() => {
      expect(mockCopy).toHaveBeenCalledWith({
        file: picked,
        sourceType: 'screenshot_photo',
        sourceMethod: 'gallery',
        existingCount: 0,
      });
    });
    await waitFor(() => {
      expect(screen.getByTestId('intake-count')).toHaveTextContent('Saved files: 1 / 10');
    });
    expect(screen.getByTestId('intake-item-art_1')).toBeOnTheScreen();
    expect(screen.getByText('shot.png')).toBeOnTheScreen();
    expect(screen.getByTestId('intake-notice')).toHaveTextContent('Added 1');
    expect(useIntakeStore.getState().items).toHaveLength(1);
  });

  it('uses the camera path for taking a photo', async () => {
    const picked: PickedIntakeFile = {
      uri: 'content://camera/photo.jpg',
      fileName: 'photo.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 4096,
    };
    mockCapture.mockResolvedValueOnce(picked);
    mockCopy.mockResolvedValueOnce({
      ...makeDraft('art_camera', 'photo.jpg'),
      sourceMethod: 'camera',
      mimeType: 'image/jpeg',
    });

    await renderScreen();
    await fireEvent.press(screen.getByTestId('intake-take-photo'));

    await waitFor(() => {
      expect(mockCopy).toHaveBeenCalledWith({
        file: picked,
        sourceType: 'screenshot_photo',
        sourceMethod: 'camera',
        existingCount: 0,
      });
    });
  });

  it('imports multiple chat export files in one picker result', async () => {
    const files: PickedIntakeFile[] = [
      { uri: 'content://docs/chat.txt', fileName: 'chat.txt', mimeType: 'text/plain', sizeBytes: 1024 },
      { uri: 'content://docs/chat.zip', fileName: 'chat.zip', mimeType: 'application/zip', sizeBytes: 2048 },
    ];
    mockPickDocument.mockResolvedValueOnce(files);
    mockCopy
      .mockResolvedValueOnce({
        ...makeDraft('art_chat_1', 'chat.txt'),
        sourceType: 'chat_export',
        sourceMethod: 'document_picker',
        mimeType: 'text/plain',
      })
      .mockResolvedValueOnce({
        ...makeDraft('art_chat_2', 'chat.zip'),
        sourceType: 'chat_export',
        sourceMethod: 'document_picker',
        mimeType: 'application/zip',
      });

    await renderScreen();
    await fireEvent.press(screen.getByTestId('intake-chat-export'));

    await waitFor(() => {
      expect(screen.getByTestId('intake-count')).toHaveTextContent('Saved files: 2 / 10');
    });
    expect(mockPickDocument).toHaveBeenCalledWith('chat_export');
    expect(mockCopy).toHaveBeenNthCalledWith(1, {
      file: files[0]!,
      sourceType: 'chat_export',
      sourceMethod: 'document_picker',
      existingCount: 0,
    });
    expect(mockCopy).toHaveBeenNthCalledWith(2, {
      file: files[1]!,
      sourceType: 'chat_export',
      sourceMethod: 'document_picker',
      existingCount: 1,
    });
    expect(screen.getByTestId('intake-notice')).toHaveTextContent('Added 2');
  });

  it('leaves state unchanged when the picker is cancelled', async () => {
    mockPickGallery.mockResolvedValueOnce(null);

    await renderScreen();
    await fireEvent.press(screen.getByTestId('intake-choose-photo'));
    await waitFor(() => {
      expect(mockPickGallery).toHaveBeenCalledTimes(1);
    });

    expect(mockCopy).not.toHaveBeenCalled();
    expect(screen.queryByTestId('intake-error')).toBeNull();
    expect(screen.getByTestId('intake-count')).toHaveTextContent('Saved files: 0 / 10');
    expect(useIntakeStore.getState().items).toHaveLength(0);
  });

  it('shows the parser insight on an item when a summary exists', async () => {
    useIntakeStore.getState().addItem({
      ...makeDraft('art_insight', 'shot.png'),
      parserSummary: {
        format: 'image_metadata',
        width: 1080,
        height: 2400,
        takenAt: null,
        mimeType: 'image/png',
      },
    });

    await renderScreen();

    expect(screen.getByTestId('intake-insight-art_insight')).toHaveTextContent(
      'Image: 1080 × 2400',
    );
  });

  it('shows a readable permission-denied message without crashing', async () => {
    mockPickGallery.mockRejectedValueOnce(
      new IntakePickerError('permission_denied', 'denied'),
    );

    await renderScreen();
    await fireEvent.press(screen.getByTestId('intake-choose-photo'));

    await waitFor(() => {
      expect(screen.getByTestId('intake-error')).toHaveTextContent(
        'Permission was denied. Allow access in Android settings or choose another option.',
      );
    });
    expect(useIntakeStore.getState().items).toHaveLength(0);
  });

  it('shows the 10 MB limit error when the copy service rejects an oversized file', async () => {
    mockPickDocument.mockResolvedValueOnce([
      { uri: 'content://docs/huge.pdf', fileName: 'huge.pdf', mimeType: 'application/pdf', sizeBytes: 20 * 1024 * 1024 },
    ]);
    mockCopy.mockRejectedValueOnce(new IntakeError('too_large', 'too big'));

    await renderScreen();
    await fireEvent.press(screen.getByTestId('intake-choose-document'));

    await waitFor(() => {
      expect(screen.getByTestId('intake-error')).toHaveTextContent(
        'That file is larger than 10 MB. Choose a smaller file.',
      );
    });
    expect(screen.getByTestId('intake-count')).toHaveTextContent('Saved files: 0 / 10');
    expect(useIntakeStore.getState().items).toHaveLength(0);
  });

  it('shows an honest notice when a file with the same digest is already saved', async () => {
    const idA = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
    useIntakeStore.getState().addItem({ ...makeDraft('art_existing', 'existing.png'), sha256: idA });
    const picked: PickedIntakeFile = {
      uri: 'content://gallery/copy.png',
      fileName: 'copy.png',
      mimeType: 'image/png',
      sizeBytes: 2048,
    };
    mockPickGallery.mockResolvedValueOnce(picked);
    mockCopy.mockResolvedValueOnce({ ...makeDraft('art_copy', 'copy.png'), sha256: idA });

    await renderScreen();
    await fireEvent.press(screen.getByTestId('intake-choose-photo'));

    await waitFor(() => {
      expect(screen.getByTestId('intake-notice')).toHaveTextContent(
        'This file is already saved, so a duplicate was not added.',
      );
    });
    expect(useIntakeStore.getState().items).toHaveLength(1);
    expect(mockDelete).toHaveBeenCalledWith('file:///private/evidence/intake/art_copy.png');
  });

  it('requires confirmation before removing a draft and private copy', async () => {
    const draft = makeDraft('art_1', 'shot.png');
    useIntakeStore.getState().addItem(draft);
    let alertButtons: AlertButton[] = [];
    const alertSpy = jest
      .spyOn(Alert, 'alert')
      .mockImplementation((...args: Parameters<typeof Alert.alert>) => {
        alertButtons = (args[2] as AlertButton[] | undefined) ?? [];
      });

    await renderScreen();
    await fireEvent.press(screen.getByTestId('intake-remove-art_1'));

    expect(alertSpy).toHaveBeenCalledTimes(1);
    expect(alertSpy.mock.calls[0]?.[0]).toBe('Remove item?');
    expect(alertSpy.mock.calls[0]?.[1]).toContain('shot.png');
    expect(useIntakeStore.getState().items).toHaveLength(1);
    expect(mockDelete).not.toHaveBeenCalled();

    await act(async () => {
      const destructive = alertButtons.find((button) => button.style === 'destructive');
      destructive?.onPress?.();
    });

    expect(useIntakeStore.getState().items).toHaveLength(0);
    expect(mockDelete).toHaveBeenCalledWith(draft.localUri);
    await waitFor(() => {
      expect(screen.getByTestId('intake-count')).toHaveTextContent('Saved files: 0 / 10');
    });
  });

  it('auto-imports a shared image through the share-sheet path', async () => {
    const sharedPath = 'file:///cache/shared.png';
    mockHasShareIntent = true;
    mockShareIntent = {
      files: [
        {
          path: sharedPath,
          fileName: 'shared.png',
          mimeType: 'image/png',
          size: 2048,
          width: null,
          height: null,
          duration: null,
        },
      ],
      text: null,
      webUrl: null,
      type: 'media',
    };
    mockCopy.mockResolvedValueOnce({
      ...makeDraft('art_shared', 'shared.png'),
      sourceMethod: 'share_sheet',
    });

    await renderScreen();

    await waitFor(() => {
      expect(mockCopy).toHaveBeenCalledWith({
        file: {
          uri: sharedPath,
          fileName: 'shared.png',
          mimeType: 'image/png',
          sizeBytes: 2048,
        },
        sourceType: 'screenshot_photo',
        sourceMethod: 'share_sheet',
        existingCount: 0,
      });
    });
    await waitFor(() => {
      expect(screen.getByTestId('intake-count')).toHaveTextContent('Saved files: 1 / 10');
    });
    expect(screen.getByTestId('intake-notice')).toHaveTextContent('Added 1');
    expect(mockResetShareIntent).toHaveBeenCalledTimes(1);
    expect(useIntakeStore.getState().items).toHaveLength(1);
  });

  it('shows a readable message for shared text and resets the intent', async () => {
    mockHasShareIntent = true;
    mockShareIntent = {
      files: null,
      text: 'Look at https://example.com',
      webUrl: 'https://example.com',
      type: 'weburl',
    };

    await renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId('intake-error')).toHaveTextContent(
        'Shared text or links cannot be saved yet. Use this screen to add screenshots, chat exports or PDFs.',
      );
    });
    expect(mockCopy).not.toHaveBeenCalled();
    expect(mockResetShareIntent).toHaveBeenCalledTimes(1);
  });

  it('rejects an unsupported shared file without copying it', async () => {
    mockHasShareIntent = true;
    mockShareIntent = {
      files: [
        {
          path: 'content://docs/clip.mp4',
          fileName: 'clip.mp4',
          mimeType: 'video/mp4',
          size: 8192,
          width: null,
          height: null,
          duration: null,
        },
      ],
      text: null,
      webUrl: null,
      type: 'file',
    };

    await renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId('intake-error')).toHaveTextContent(
        'That file type is not supported here. Choose an image, a .txt/.zip chat export or a PDF.',
      );
    });
    expect(mockCopy).not.toHaveBeenCalled();
    expect(mockResetShareIntent).toHaveBeenCalledTimes(1);
  });

  it('navigates back to home', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByTestId('intake-back-home'));
    expect(mockReplace).toHaveBeenCalledWith('/home');
  });

  it('saves a manual note and a link record with quality labels', async () => {
    mockCreateText
      .mockResolvedValueOnce({
        ...makeDraft('art_note', 'manual-note-202612220800.txt'),
        sourceType: 'manual_note',
        sourceMethod: 'manual',
        mimeType: 'text/plain',
      })
      .mockResolvedValueOnce({
        ...makeDraft('art_link', 'link-record-202612220801.txt'),
        sourceType: 'link',
        sourceMethod: 'manual',
        mimeType: 'text/plain',
      });

    await renderScreen();
    await fireEvent.changeText(
      screen.getByTestId('intake-note-input'),
      'He messaged me late at night',
    );
    await fireEvent.press(screen.getByTestId('intake-save-note'));
    await waitFor(() => expect(mockCreateText).toHaveBeenCalledTimes(1));
    expect(mockCreateText).toHaveBeenCalledWith({
      sourceType: 'manual_note',
      text: 'He messaged me late at night',
      existingCount: 0,
    });
    await waitFor(() =>
      expect(screen.getByTestId('intake-quality-art_note')).toHaveTextContent(/^Quality: Medium/),
    );

    await fireEvent.changeText(screen.getByTestId('intake-link-input'), 'https://example.com/profile');
    await fireEvent.press(screen.getByTestId('intake-save-link'));
    await waitFor(() => expect(mockCreateText).toHaveBeenCalledTimes(2));
    expect(useIntakeStore.getState().items).toHaveLength(2);
    expect(screen.getByTestId('intake-quality-art_link')).toHaveTextContent(/^Quality: Low/);
  });

  it('imports audio and video files through the pickers', async () => {
    const audioFile: PickedIntakeFile = {
      uri: 'content://docs/voice.m4a',
      fileName: 'voice.m4a',
      mimeType: 'audio/mp4',
      sizeBytes: 4096,
    };
    const videoFile: PickedIntakeFile = {
      uri: 'content://docs/clip.mp4',
      fileName: 'clip.mp4',
      mimeType: 'video/mp4',
      sizeBytes: 8192,
    };
    mockPickAudio.mockResolvedValueOnce([audioFile]);
    mockPickVideo.mockResolvedValueOnce([videoFile]);
    mockCopy
      .mockResolvedValueOnce({
        ...makeDraft('art_audio', 'voice.m4a'),
        sourceType: 'audio',
        sourceMethod: 'document_picker',
        mimeType: 'audio/mp4',
      })
      .mockResolvedValueOnce({
        ...makeDraft('art_video', 'clip.mp4'),
        sourceType: 'video',
        sourceMethod: 'document_picker',
        mimeType: 'video/mp4',
      });

    await renderScreen();
    await fireEvent.press(screen.getByTestId('intake-choose-audio'));
    await waitFor(() =>
      expect(mockCopy).toHaveBeenCalledWith({
        file: audioFile,
        sourceType: 'audio',
        sourceMethod: 'document_picker',
        existingCount: 0,
      }),
    );
    await waitFor(() => expect(useIntakeStore.getState().items).toHaveLength(1));

    await fireEvent.press(screen.getByTestId('intake-choose-video'));
    await waitFor(() =>
      expect(mockCopy).toHaveBeenCalledWith({
        file: videoFile,
        sourceType: 'video',
        sourceMethod: 'document_picker',
        existingCount: 1,
      }),
    );
    await waitFor(() => expect(useIntakeStore.getState().items).toHaveLength(2));
  });
});
