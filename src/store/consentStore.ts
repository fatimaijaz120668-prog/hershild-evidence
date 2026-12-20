import { create } from 'zustand';

import {
  CONSENT_VERSION,
  consentRecordSchema,
  type ConsentRecord,
  type Language,
} from '../schemas/consent';

export interface ConsentState {
  language: Language;
  notLegalAdvice: boolean;
  notPolice: boolean;
  consent: ConsentRecord | null;
  setLanguage: (language: Language) => void;
  setNotLegalAdvice: (accepted: boolean) => void;
  setNotPolice: (accepted: boolean) => void;
  acceptConsent: (now?: string) => ConsentRecord | null;
  reset: () => void;
}

const initialState = {
  language: 'en' as Language,
  notLegalAdvice: false,
  notPolice: false,
  consent: null,
};

export const useConsentStore = create<ConsentState>((set, get) => ({
  ...initialState,
  setLanguage: (language) => set({ language }),
  setNotLegalAdvice: (notLegalAdvice) => set({ notLegalAdvice }),
  setNotPolice: (notPolice) => set({ notPolice }),
  acceptConsent: (now = new Date().toISOString()) => {
    const { language, notLegalAdvice, notPolice } = get();
    const parsed = consentRecordSchema.safeParse({
      version: CONSENT_VERSION,
      acceptedAt: now,
      language,
      notLegalAdvice,
      notPolice,
    });
    if (!parsed.success) {
      return null;
    }
    set({ consent: parsed.data });
    return parsed.data;
  },
  reset: () => set(initialState),
}));

export function canStartConsent(
  state: Pick<ConsentState, 'notLegalAdvice' | 'notPolice'>,
): boolean {
  return state.notLegalAdvice && state.notPolice;
}
