import React from 'react';
import { Alert, type AlertButton } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { GluestackUIProvider } from '../components/ui/gluestack-ui-provider';
import type { ArtifactDraft } from '../schemas/intake';
import { PrivacyScreen } from '../screens/PrivacyScreen';
import { useCaseStore } from '../store/caseStore';
import { useConsentStore } from '../store/consentStore';
import { useIntakeStore } from '../store/intakeStore';

const mockReplace = jest.fn();
const mockDeleteArtifact = jest.fn<() => Promise<unknown>>();
const mockDeleteCase = jest.fn<() => Promise<boolean>>();
const mockDeleteAll = jest.fn<() => Promise<unknown>>();
const mockListAudit = jest.fn<() => Promise<unknown[]>>();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: mockReplace }),
}));

jest.mock('../services/deletionService', () => ({
  deleteArtifactCompletely: () => mockDeleteArtifact(),
  deleteCaseCompletely: () => mockDeleteCase(),
  deleteAllUserData: () => mockDeleteAll(),
}));

jest.mock('../services/vaultService', () => ({
  getVaultStore: async () => ({ listAudit: () => mockListAudit() }),
}));

function makeDraft(index: number): ArtifactDraft {
  return {
    id: `art_${index}`,
    sourceType: 'screenshot_photo',
    sourceMethod: 'gallery',
    fileName: `shot-${index}.png`,
    mimeType: 'image/png',
    sizeBytes: 2048,
    localUri: `file:///private/evidence/intake/shot-${index}.png`,
    importedAt: '2026-12-20T10:00:00.000Z',
    status: 'ready',
    sha256: String(index).padStart(64, 'b'),
  };
}

async function renderScreen() {
  return render(
    <GluestackUIProvider mode="light">
      <PrivacyScreen />
    </GluestackUIProvider>,
  );
}

describe('PrivacyScreen', () => {
  beforeEach(() => {
    useConsentStore.getState().reset();
    useIntakeStore.getState().clear();
    useCaseStore.getState().reset();
    mockReplace.mockClear();
    mockDeleteArtifact.mockReset();
    mockDeleteCase.mockReset();
    mockDeleteAll.mockReset();
    mockListAudit.mockReset();
    mockListAudit.mockResolvedValue([
      {
        id: 'aud_1',
        action: 'exported',
        entityId: null,
        at: '2026-12-22T08:00:00.000Z',
        detail: null,
      },
    ]);
  });

  it('shows offline safety cards with emergency, counselling and reporting roles', async () => {
    await renderScreen();

    expect(screen.getByTestId('safety-card-emergency-police')).toBeOnTheScreen();
    expect(screen.getByTestId('safety-card-role-emergency-police')).toHaveTextContent(
      'Emergency response',
    );
    expect(screen.getByTestId('safety-card-role-support-pcsw')).toHaveTextContent(
      'Counselling and support',
    );
    expect(screen.getByTestId('safety-card-role-support-drf')).toHaveTextContent(
      'Counselling and support',
    );
    expect(screen.getByTestId('safety-card-role-report-nccia')).toHaveTextContent(
      'Reporting channel',
    );
    expect(screen.getByTestId('safety-disclaimer')).toHaveTextContent(
      /^Calling a helpline does not guarantee safety or a result\./, 
    );
  });

  it('loads and displays the local action log', async () => {
    await renderScreen();

    await waitFor(() => expect(screen.getByTestId('privacy-audit-entry-aud_1')).toBeOnTheScreen());
    expect(screen.getByTestId('privacy-audit-entry-aud_1')).toHaveTextContent(
      /Created export bundle$/,
    );
  });

  it('requires confirmation naming the file before deleting one item', async () => {
    useIntakeStore.getState().addItem(makeDraft(1));
    let alertButtons: AlertButton[] = [];
    let alertMessage = '';
    const alertSpy = jest
      .spyOn(Alert, 'alert')
      .mockImplementation((title, message, buttons) => {
        alertMessage = `${title} ${message ?? ''}`;
        alertButtons = (buttons as AlertButton[] | undefined) ?? [];
      });
    mockDeleteArtifact.mockResolvedValue({ artifactId: 'art_1', fileRemoved: true, vaultPurged: true });

    await renderScreen();
    await fireEvent.press(screen.getByTestId('privacy-delete-item-button-art_1'));

    expect(alertMessage).toContain('shot-1.png');
    expect(alertMessage).toContain('private file');
    expect(mockDeleteArtifact).not.toHaveBeenCalled();
    await act(async () => {
      alertButtons.find((button) => button.style === 'destructive')?.onPress?.();
    });
    await waitFor(() => expect(mockDeleteArtifact).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.getByTestId('privacy-notice')).toHaveTextContent(
        'The item and its private copy were deleted.',
      ),
    );
    alertSpy.mockRestore();
  });

  it('deletes the case after confirmation and resets to onboarding on delete-all', async () => {
    useCaseStore.getState().setCaseRecord({
      ...useCaseStore.getState().caseRecord,
      name: 'Instagram case',
      statement: 'Private statement',
    });
    let alertButtons: AlertButton[] = [];
    const alertSpy = jest
      .spyOn(Alert, 'alert')
      .mockImplementation((_title, _message, buttons) => {
        alertButtons = (buttons as AlertButton[] | undefined) ?? [];
      });
    mockDeleteCase.mockResolvedValue(true);
    mockDeleteAll.mockResolvedValue({});

    await renderScreen();
    await fireEvent.press(screen.getByTestId('privacy-delete-case'));
    expect(alertSpy.mock.calls[0]?.[1]).toContain('Instagram case');
    await act(async () => {
      alertButtons.find((button) => button.style === 'destructive')?.onPress?.();
    });
    await waitFor(() => expect(mockDeleteCase).toHaveBeenCalledTimes(1));

    await fireEvent.press(screen.getByTestId('privacy-delete-all'));
    expect(alertSpy.mock.calls[1]?.[1]).toContain('vault key and consent');
    await act(async () => {
      alertButtons.find((button) => button.style === 'destructive')?.onPress?.();
    });
    await waitFor(() => expect(mockDeleteAll).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'));
    alertSpy.mockRestore();
  });
});
