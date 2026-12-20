import { beforeEach, describe, expect, it } from '@jest/globals';

import { CONSENT_VERSION, consentRecordSchema } from '../schemas/consent';
import { canStartConsent, useConsentStore } from '../store/consentStore';

describe('consent store and schema', () => {
  beforeEach(() => {
    useConsentStore.getState().reset();
  });

  it('requires both acknowledgements before consent is valid', () => {
    const state = useConsentStore.getState();
    expect(canStartConsent(state)).toBe(false);

    state.setNotLegalAdvice(true);
    expect(canStartConsent(useConsentStore.getState())).toBe(false);
    expect(useConsentStore.getState().acceptConsent()).toBeNull();

    useConsentStore.getState().setNotPolice(true);
    expect(canStartConsent(useConsentStore.getState())).toBe(true);

    const record = useConsentStore.getState().acceptConsent('2026-12-20T10:00:00.000Z');
    expect(record).toEqual({
      version: CONSENT_VERSION,
      acceptedAt: '2026-12-20T10:00:00.000Z',
      language: 'en',
      notLegalAdvice: true,
      notPolice: true,
    });
    expect(useConsentStore.getState().consent).toEqual(record);
  });

  it('rejects a consent record that is missing an acknowledgement', () => {
    const parsed = consentRecordSchema.safeParse({
      version: CONSENT_VERSION,
      acceptedAt: '2026-12-20T10:00:00.000Z',
      language: 'en',
      notLegalAdvice: true,
      notPolice: false,
    });
    expect(parsed.success).toBe(false);
  });

  it('keeps the selected language in the accepted consent record', () => {
    const store = useConsentStore.getState();
    store.setLanguage('ur');
    store.setNotLegalAdvice(true);
    store.setNotPolice(true);

    const record = useConsentStore.getState().acceptConsent();
    expect(record?.language).toBe('ur');
    expect(record?.version).toBe(CONSENT_VERSION);
  });
});
