import React from 'react';
import { StyleSheet } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { OnboardingScreen } from '../screens/OnboardingScreen';
import { useConsentStore } from '../store/consentStore';
import { paperTheme } from '../theme/paperTheme';
import { CONSENT_VERSION } from '../schemas/consent';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

async function renderOnboarding() {
  return render(
    <PaperProvider theme={paperTheme}>
      <OnboardingScreen />
    </PaperProvider>,
  );
}

describe('OnboardingScreen consent gate', () => {
  beforeEach(() => {
    useConsentStore.getState().reset();
    mockReplace.mockClear();
  });

  it('keeps Start offline disabled until both acknowledgements are accepted', async () => {
    await renderOnboarding();

    expect(screen.getByTestId('start-offline-button')).toBeDisabled();

    await fireEvent.press(screen.getByTestId('ack-not-legal-advice'));
    expect(screen.getByTestId('ack-not-legal-advice')).toBeChecked();
    expect(screen.getByTestId('start-offline-button')).toBeDisabled();

    await fireEvent.press(screen.getByTestId('ack-not-police'));
    expect(screen.getByTestId('start-offline-button')).toBeEnabled();
  });

  it('stores the consent version and navigates home when both are accepted', async () => {
    await renderOnboarding();

    await fireEvent.press(screen.getByTestId('ack-not-legal-advice'));
    await fireEvent.press(screen.getByTestId('ack-not-police'));
    await fireEvent.press(screen.getByTestId('start-offline-button'));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/home');
    });

    const consent = useConsentStore.getState().consent;
    expect(consent).not.toBeNull();
    expect(consent?.version).toBe(CONSENT_VERSION);
    expect(consent?.notLegalAdvice).toBe(true);
    expect(consent?.notPolice).toBe(true);
    expect(consent?.acceptedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('does not save consent when both acknowledgements are not accepted', async () => {
    await renderOnboarding();

    await fireEvent.press(screen.getByTestId('start-offline-button'));

    expect(mockReplace).not.toHaveBeenCalled();
    expect(useConsentStore.getState().consent).toBeNull();
  });

  it('toggles Urdu language and RTL direction with translated labels', async () => {
    await renderOnboarding();

    expect(screen.getByTestId('onboarding-title')).toHaveTextContent('HerShield Evidence');

    await fireEvent.press(screen.getByTestId('language-toggle'));

    expect(useConsentStore.getState().language).toBe('ur');
    expect(screen.getByTestId('onboarding-title')).toHaveTextContent('ہرشیلڈ ایویڈنس');
    expect(screen.getByTestId('language-toggle')).toHaveTextContent('English');

    const titleStyle = screen.getByTestId('onboarding-title').props.style;
    const flatStyle = StyleSheet.flatten(titleStyle);
    expect(flatStyle.writingDirection).toBe('rtl');
    expect(flatStyle.textAlign).toBe('right');
  });
});
