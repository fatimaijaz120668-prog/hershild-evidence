import React from 'react';
import { render } from '@testing-library/react-native';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { ShareIntentListener } from '../components/ShareIntentListener';
import { useConsentStore } from '../store/consentStore';

const mockPush = jest.fn();
let mockPathname = '/home';
let mockHasShareIntent = false;

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => mockPathname,
}));

jest.mock('expo-share-intent', () => ({
  useShareIntentContext: () => ({ hasShareIntent: mockHasShareIntent }),
}));

describe('ShareIntentListener', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockPathname = '/home';
    mockHasShareIntent = false;
    useConsentStore.getState().reset();
  });

  it('does not bypass onboarding when there is no consent', async () => {
    mockHasShareIntent = true;
    await render(<ShareIntentListener />);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('opens Add evidence for a pending share once consent exists', async () => {
    useConsentStore.getState().setNotLegalAdvice(true);
    useConsentStore.getState().setNotPolice(true);
    useConsentStore.getState().acceptConsent('2026-12-20T12:00:00.000Z');
    mockHasShareIntent = true;

    await render(<ShareIntentListener />);
    expect(mockPush).toHaveBeenCalledWith('/add-evidence');
  });

  it('does not push again when already on Add evidence', async () => {
    useConsentStore.getState().setNotLegalAdvice(true);
    useConsentStore.getState().setNotPolice(true);
    useConsentStore.getState().acceptConsent('2026-12-20T12:00:00.000Z');
    mockHasShareIntent = true;
    mockPathname = '/add-evidence';

    await render(<ShareIntentListener />);
    expect(mockPush).not.toHaveBeenCalled();
  });
});
