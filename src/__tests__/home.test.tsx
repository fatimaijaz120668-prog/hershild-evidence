import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { GluestackUIProvider } from '../components/ui/gluestack-ui-provider';
import type { ArtifactDraft } from '../schemas/intake';
import { HomeScreen } from '../screens/HomeScreen';
import { useConsentStore } from '../store/consentStore';
import { useIntakeStore } from '../store/intakeStore';

const mockPush = jest.fn();
const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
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
    sha256: String(index).padStart(64, 'a'),
  };
}

describe('HomeScreen', () => {
  beforeEach(() => {
    useIntakeStore.getState().clear();
    useConsentStore.getState().reset();
    mockPush.mockClear();
    mockReplace.mockClear();
  });

  it('shows the empty state and opens Add evidence from the CTA', async () => {
    await render(
      <GluestackUIProvider mode="light">
        <HomeScreen />
      </GluestackUIProvider>,
    );

    expect(screen.getByTestId('home-evidence-count')).toHaveTextContent(
      'Saved privately: 0 / 10',
    );
    expect(screen.getByTestId('home-empty-hint')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('home-add-evidence'));
    expect(mockPush).toHaveBeenCalledWith('/add-evidence');
  });

  it('shows the saved evidence count and item names from the intake store', async () => {
    useIntakeStore.getState().addItem(makeDraft(1));
    useIntakeStore.getState().addItem(makeDraft(2));

    await render(
      <GluestackUIProvider mode="light">
        <HomeScreen />
      </GluestackUIProvider>,
    );

    expect(screen.getByTestId('home-evidence-count')).toHaveTextContent(
      'Saved privately: 2 / 10',
    );
    expect(screen.queryByTestId('home-empty-hint')).toBeNull();
    expect(screen.getByTestId('home-item-art_1')).toBeOnTheScreen();
    expect(screen.getByTestId('home-item-art_2')).toBeOnTheScreen();
  });
});
