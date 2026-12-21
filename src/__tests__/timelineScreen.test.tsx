import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { GluestackUIProvider } from '../components/ui/gluestack-ui-provider';
import type { ArtifactDraft } from '../schemas/intake';
import { TimelineScreen } from '../screens/TimelineScreen';
import { resetTimelineForTests } from '../services/timelineService';
import { useConsentStore } from '../store/consentStore';
import { useIntakeStore } from '../store/intakeStore';

const mockPush = jest.fn();
const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));

jest.mock('../services/vaultService', () => ({
  getVaultDatabase: async () => null,
}));

function makeDraft(): ArtifactDraft {
  return {
    id: 'art_1',
    sourceType: 'chat_export',
    sourceMethod: 'document_picker',
    fileName: 'chat.txt',
    mimeType: 'text/plain',
    sizeBytes: 2048,
    localUri: 'file:///private/evidence/intake/chat.txt',
    importedAt: '2026-12-20T10:00:00.000Z',
    status: 'ready',
    sha256: 'a'.repeat(64),
  };
}

async function renderTimeline() {
  return render(
    <GluestackUIProvider mode="light">
      <TimelineScreen />
    </GluestackUIProvider>,
  );
}

describe('TimelineScreen', () => {
  beforeEach(() => {
    resetTimelineForTests();
    useIntakeStore.getState().clear();
    useConsentStore.getState().reset();
    mockPush.mockClear();
    mockReplace.mockClear();
  });

  it('shows saved artifacts in the undated group and falls back to session timeline', async () => {
    useIntakeStore.getState().addItem(makeDraft());

    await renderTimeline();

    await waitFor(() => {
      expect(screen.getByTestId('timeline-event-art_1')).toBeOnTheScreen();
    });
    expect(screen.getByTestId('timeline-undated-heading')).toBeOnTheScreen();
    expect(screen.getByTestId('timeline-session-note')).toBeOnTheScreen();
    expect(screen.getByText('chat.txt')).toBeOnTheScreen();
  });

  it('adds a dated manual event and shows it under the dated heading', async () => {
    useIntakeStore.getState().addItem(makeDraft());
    await renderTimeline();
    await waitFor(() => {
      expect(screen.getByTestId('timeline-event-art_1')).toBeOnTheScreen();
    });

    await fireEvent.changeText(screen.getByTestId('timeline-manual-title-input'), 'Threat received');
    await fireEvent.changeText(
      screen.getByTestId('timeline-manual-description-input'),
      'Late night message',
    );
    await fireEvent.changeText(screen.getByTestId('timeline-manual-date-input'), '2026-12-19');
    await fireEvent.press(screen.getByTestId('timeline-save-event'));

    await waitFor(() => {
      expect(screen.getByTestId('timeline-dated-heading')).toBeOnTheScreen();
    });
    expect(screen.getByText('Threat received')).toBeOnTheScreen();
    expect(screen.getByTestId('timeline-notice')).toHaveTextContent('Manual event added.');
  });

  it('rejects an invalid date with a readable error', async () => {
    await renderTimeline();
    await waitFor(() => {
      expect(screen.getByTestId('timeline-empty')).toBeOnTheScreen();
    });

    await fireEvent.changeText(screen.getByTestId('timeline-manual-title-input'), 'Threat received');
    await fireEvent.changeText(screen.getByTestId('timeline-manual-date-input'), '2026-02-30');
    await fireEvent.press(screen.getByTestId('timeline-save-event'));

    await waitFor(() => {
      expect(screen.getByTestId('timeline-error')).toHaveTextContent(
        'Use a real date in YYYY-MM-DD format or leave it empty.',
      );
    });
  });

  it('adds a tag, filters by that tag, and searches local text', async () => {
    useIntakeStore.getState().addItem(makeDraft());
    await renderTimeline();
    await waitFor(() => {
      expect(screen.getByTestId('timeline-event-art_1')).toBeOnTheScreen();
    });

    await fireEvent.changeText(screen.getByTestId('timeline-tag-input-art_1'), 'whatsapp');
    await fireEvent.press(screen.getByTestId('timeline-tag-add-art_1'));
    await waitFor(() => {
      expect(screen.getByTestId('timeline-tag-filter-whatsapp')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByTestId('timeline-tag-filter-whatsapp'));
    await waitFor(() => {
      expect(screen.getByTestId('timeline-event-art_1')).toBeOnTheScreen();
    });
    expect(screen.queryByTestId('timeline-tag-filter-all')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('timeline-tag-filter-all'));
    await waitFor(() => {
      expect(screen.getByTestId('timeline-event-art_1')).toBeOnTheScreen();
    });

    await fireEvent.changeText(screen.getByTestId('timeline-manual-title-input'), 'Lawyer call');
    await fireEvent.press(screen.getByTestId('timeline-save-event'));
    await waitFor(() => {
      expect(screen.getByText('Lawyer call')).toBeOnTheScreen();
    });

    await fireEvent.changeText(screen.getByTestId('timeline-search-input'), 'lawyer');
    await fireEvent.press(screen.getByTestId('timeline-search-button'));
    await waitFor(() => {
      expect(screen.queryByTestId('timeline-event-art_1')).toBeNull();
    });
    expect(screen.getByText('Lawyer call')).toBeOnTheScreen();
  });

  it('navigates back to home', async () => {
    await renderTimeline();
    await fireEvent.press(screen.getByTestId('timeline-back-home'));
    expect(mockReplace).toHaveBeenCalledWith('/home');
  });
});
