import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { GluestackUIProvider } from '../components/ui/gluestack-ui-provider';
import {
  STATEMENT_MAX_CHARS,
  buildStatementFromAnswers,
  createDefaultCaseRecord,
  validateComplaintForm,
} from '../schemas/case';
import { ComplaintFormScreen } from '../screens/ComplaintFormScreen';
import { useCaseStore } from '../store/caseStore';
import { useConsentStore } from '../store/consentStore';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockLoadCase = jest.fn<() => Promise<ReturnType<typeof createDefaultCaseRecord> | null>>();
const mockPersistCaseToVault = jest.fn<(record: unknown) => Promise<boolean>>();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));

jest.mock('../services/vaultService', () => ({
  getVaultStore: async () => ({ loadCase: mockLoadCase }),
  persistCaseToVault: (record: unknown) => mockPersistCaseToVault(record),
}));

const completeAnswers = {
  whoContacted: 'A former classmate',
  platform: 'Instagram',
  whenStarted: 'in November 2026',
  whatWasSaid: 'Sent repeated abusive messages and shared my photo',
  whatTheyWant: 'The messages to stop and the photo to be removed',
  whatSaved: 'Six screenshots and one chat export',
};

describe('complaint form schema and statement builder', () => {
  it('reports plain completeness errors for every unanswered field', () => {
    const errors = validateComplaintForm(createDefaultCaseRecord());
    expect(errors).toMatchObject({
      whoContacted: 'who_required',
      platform: 'platform_required',
      whenStarted: 'when_required',
      whatWasSaid: 'said_required',
      whatTheyWant: 'want_required',
      whatSaved: 'saved_required',
    });
    expect(errors.name).toBeUndefined();
  });

  it('builds an editable statement in English and Urdu within the 3,400 cap', () => {
    const english = buildStatementFromAnswers(completeAnswers, 'en');
    expect(english).toContain('A former classmate');
    expect(english).toContain('Instagram');
    expect(english.length).toBeLessThanOrEqual(STATEMENT_MAX_CHARS);

    const urdu = buildStatementFromAnswers(completeAnswers, 'ur');
    expect(urdu).toContain('کے ذریعے');
    expect(urdu.length).toBeLessThanOrEqual(STATEMENT_MAX_CHARS);
  });

  it('clamps an overlong statement to the official limit', () => {
    const longAnswers = {
      ...completeAnswers,
      whatWasSaid: 'a '.repeat(2000),
    };
    expect(buildStatementFromAnswers(longAnswers, 'en').length).toBe(STATEMENT_MAX_CHARS);
    const record = {
      ...createDefaultCaseRecord(),
      statement: 'x'.repeat(STATEMENT_MAX_CHARS + 1),
    };
    expect(validateComplaintForm(record).statement).toBe('statement_too_long');
  });
});

describe('ComplaintFormScreen', () => {
  beforeEach(() => {
    useConsentStore.getState().reset();
    useCaseStore.getState().reset();
    mockLoadCase.mockReset();
    mockPersistCaseToVault.mockReset();
    mockPersistCaseToVault.mockResolvedValue(true);
    mockLoadCase.mockResolvedValue(null);
  });

  it('validates required answers inline before building a statement', async () => {
    await render(
      <GluestackUIProvider mode="light">
        <ComplaintFormScreen />
      </GluestackUIProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('complaint-who-input')).toBeOnTheScreen());
    await fireEvent.press(screen.getByTestId('complaint-generate'));

    expect(screen.getByTestId('complaint-error-whoContacted')).toHaveTextContent(
      'Say who contacted you.',
    );
    expect(screen.getByTestId('complaint-error-platform')).toBeOnTheScreen();
    expect(screen.getByTestId('complaint-error-whatWasSaid')).toBeOnTheScreen();
    expect(screen.getByTestId('complaint-statement-input').props.value).toBe('');
  });

  it('builds, edits, counts and saves a draft with the full answers', async () => {
    await render(
      <GluestackUIProvider mode="light">
        <ComplaintFormScreen />
      </GluestackUIProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('complaint-said-input')).toBeOnTheScreen());

    await fireEvent.changeText(screen.getByTestId('complaint-name-input'), 'Instagram messages');
    await fireEvent.changeText(screen.getByTestId('complaint-who-input'), completeAnswers.whoContacted);
    await fireEvent.changeText(screen.getByTestId('complaint-platform-input'), completeAnswers.platform);
    await fireEvent.changeText(screen.getByTestId('complaint-when-input'), completeAnswers.whenStarted);
    await fireEvent.changeText(screen.getByTestId('complaint-said-input'), completeAnswers.whatWasSaid);
    await fireEvent.changeText(screen.getByTestId('complaint-want-input'), completeAnswers.whatTheyWant);
    await fireEvent.changeText(screen.getByTestId('complaint-saved-input'), completeAnswers.whatSaved);
    await fireEvent.press(screen.getByTestId('complaint-generate'));

    const statementField = screen.getByTestId('complaint-statement-input');
    expect(String(statementField.props.value)).toContain('A former classmate');
    expect(screen.getByTestId('complaint-progress')).toHaveTextContent('Questions answered: 6 / 6');
    expect(screen.getByTestId('complaint-counter')).toHaveTextContent(
      `Characters: ${String(statementField.props.value).length} / 3400`,
    );

    await fireEvent.changeText(statementField, 'My own edited statement.');
    await fireEvent.press(screen.getByTestId('complaint-save'));

    await waitFor(() => expect(mockPersistCaseToVault).toHaveBeenCalled());
    const saved = mockPersistCaseToVault.mock.calls[0]?.[0] as {
      name: string;
      statement: string;
      answers: typeof completeAnswers;
    };
    expect(saved.name).toBe('Instagram messages');
    expect(saved.statement).toBe('My own edited statement.');
    expect(saved.answers.whatWasSaid).toBe(completeAnswers.whatWasSaid);
    expect(screen.getByTestId('complaint-notice')).toHaveTextContent(
      'Draft saved in your encrypted vault on this phone.',
    );
  });

  it('hydrates saved progress from the vault and supports Urdu labels', async () => {
    useConsentStore.setState({ language: 'ur' });
    mockLoadCase.mockResolvedValue({
      ...createDefaultCaseRecord('2026-12-20T10:00:00.000Z'),
      name: 'Saved case',
      statement: 'Saved statement',
      answers: completeAnswers,
    });

    await render(
      <GluestackUIProvider mode="light">
        <ComplaintFormScreen />
      </GluestackUIProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId('complaint-name-input').props.value).toBe('Saved case'),
    );
    expect(screen.getByTestId('complaint-title')).toHaveTextContent('شکایت کا بیان');
    expect(screen.getByTestId('complaint-generate')).toHaveTextContent('جوابات سے بیان بنائیں');
    expect(screen.getByTestId('complaint-said-input').props.value).toBe(completeAnswers.whatWasSaid);
  });
});
