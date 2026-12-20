import type { Language } from '../schemas/consent';

export interface AppStrings {
  title: string;
  tagline: string;
  consentHeading: string;
  consentIntro: string;
  notLegalAdvice: string;
  notPolice: string;
  startOffline: string;
  languageToggle: string;
  helplinesHeading: string;
  errorSave: string;
  offlineBadge: string;
}

export const strings: Record<Language, AppStrings> = {
  en: {
    title: 'HerShield Evidence',
    tagline: 'Your evidence. Your phone. Your next step.',
    consentHeading: 'Before you start',
    consentIntro:
      'HerShield Evidence works fully offline on your phone. Nothing is uploaded, no account is needed, and your original files are never changed.',
    notLegalAdvice: 'I understand this app does not give legal advice.',
    notPolice:
      'I understand this app is not the police and does not file a complaint or guarantee safety.',
    startOffline: 'Start offline',
    languageToggle: 'اردو',
    helplinesHeading: 'Helplines',
    errorSave: 'Both acknowledgements are required before you start.',
    offlineBadge: 'Offline • Private • No account',
  },
  ur: {
    title: 'ہرشیلڈ ایویڈنس',
    tagline: 'آپ کے شواہد۔ آپ کا فون۔ آپ کا اگلا قدم۔',
    consentHeading: 'شروع کرنے سے پہلے',
    consentIntro:
      'ہرشیلڈ ایویڈنس مکمل طور پر آپ کے فون پر آف لائن کام کرتی ہے۔ کچھ بھی اپ لوڈ نہیں ہوتا، کسی اکاؤنٹ کی ضرورت نہیں، اور اصل فائلیں کبھی تبدیل نہیں ہوتیں۔',
    notLegalAdvice: 'میں سمجھتا/سمجھتی ہوں کہ یہ ایپ قانونی مشورہ نہیں دیتی۔',
    notPolice:
      'میں سمجھتا/سمجھتی ہوں کہ یہ ایپ پولیس نہیں ہے اور نہ ہی شکایت درج کرتی ہے یا تحفظ کی ضمانت دیتی ہے۔',
    startOffline: 'آف لائن شروع کریں',
    languageToggle: 'English',
    helplinesHeading: 'ہیلپ لائنز',
    errorSave: 'شروع کرنے سے پہلے دونوں اقرار ضروری ہیں۔',
    offlineBadge: 'آف لائن • نجی • بغیر اکاؤنٹ',
  },
};
