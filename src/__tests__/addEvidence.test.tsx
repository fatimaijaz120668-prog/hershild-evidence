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
type DocumentKind = 'chat_export' | 'document';
type CopyPickedInput = {
  file: PickedIntakeFile;
  sourceType: 'screenshot_photo' | 'chat_export' | 'document';
  sourceMethod: 'camera' | 'gallery' | 'document_picker';
  existingCount: number;
};
const mockCapture = jest.fn<() => Promise<PickedIntakeFile | null>>();
const mockPickGallery = jest.fn<() => Promise<PickedIntakeFile | null>>();
const mockPickDocument = jest.fn<(kind: DocumentKind) => Promise<PickedIntakeFile[] | null>>();
const mockCopy = jest.fn<(input: CopyPickedInput) => Promise<ArtifactDraft>>();
const mockDelete = jest.fn<(uri: string) => void>();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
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
    mockCopy.mockReset();
    mockDelete.mockReset();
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
    expect(screen.getAllByText('Planned for a later step')).toHaveLength(4);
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

  it('navigates back to home', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByTestId('intake-back-home'));
    expect(mockReplace).toHaveBeenCalledWith('/home');
  });
});
