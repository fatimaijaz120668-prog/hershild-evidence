import type { Language } from '../schemas/consent';

export type IntakeMessageCode =
  | 'permission_denied'
  | 'picker_failed'
  | 'empty_file'
  | 'too_large'
  | 'too_many_files'
  | 'unsupported_type'
  | 'copy_failed'
  | 'hash_failed'
  | 'generic';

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
  homeTitle: string;
  homeSubtitle: string;
  homeAddEvidence: string;
  homeSavedCountPrefix: string;
  homeEmptyHint: string;
  addEvidenceTitle: string;
  addEvidenceIntro: string;
  addEvidencePrivateNote: string;
  savedCountPrefix: string;
  addEvidenceLimits: string;
  addEvidenceEmpty: string;
  backHome: string;
  takePhoto: string;
  choosePhoto: string;
  pathScreenshotPhoto: string;
  pathChatExport: string;
  pathChatExportHint: string;
  importChatExport: string;
  pathLink: string;
  pathAudio: string;
  pathVideo: string;
  pathDocument: string;
  pathDocumentHint: string;
  chooseDocument: string;
  pathManualNote: string;
  pathPlanned: string;
  remove: string;
  removeTitle: string;
  removeConfirmBody: string;
  cancel: string;
  addedNoticePrefix: string;
  shareSheetTitle: string;
  shareSheetTextUnsupported: string;
  shareSheetUnsupportedFiles: string;
  duplicateNotice: string;
  fingerprintPrefix: string;
  intakeErrors: Record<IntakeMessageCode, string>;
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
    homeTitle: 'Your evidence',
    homeSubtitle: 'Review what is saved privately on this phone and add new evidence.',
    homeAddEvidence: 'Add evidence',
    homeSavedCountPrefix: 'Saved privately',
    homeEmptyHint: 'No evidence items saved yet. Add your first item.',
    addEvidenceTitle: 'Add evidence',
    addEvidenceIntro:
      'Choose screenshots, photos, chat exports or documents to copy into private storage on this phone. Original files are not changed.',
    addEvidencePrivateNote:
      'Selected files are copied only into this app’s private storage on this phone. Hashing and encryption arrive in later steps.',
    savedCountPrefix: 'Saved files',
    addEvidenceLimits: 'Limit: 10 files, up to 10 MB each.',
    addEvidenceEmpty: 'No files added yet.',
    backHome: 'Back to home',
    takePhoto: 'Take photo',
    choosePhoto: 'Choose screenshot or photo',
    pathScreenshotPhoto: 'Screenshot or photo',
    pathChatExport: 'Chat export',
    pathChatExportHint: 'WhatsApp or other chat export as .txt or .zip',
    importChatExport: 'Choose chat export',
    pathLink: 'Link or profile',
    pathAudio: 'Audio note or recording',
    pathVideo: 'Video',
    pathDocument: 'Document, PDF or scan',
    pathDocumentHint: 'Choose a PDF file',
    chooseDocument: 'Choose PDF',
    pathManualNote: 'Manual note',
    pathPlanned: 'Planned for a later step',
    remove: 'Remove',
    removeTitle: 'Remove item?',
    removeConfirmBody: 'This deletes the private copy of "{name}".',
    cancel: 'Cancel',
    addedNoticePrefix: 'Added',
    shareSheetTitle: 'Shared to HerShield',
    shareSheetTextUnsupported:
      'Shared text or links cannot be saved yet. Use this screen to add screenshots, chat exports or PDFs.',
    shareSheetUnsupportedFiles:
      'Some shared files were skipped because their type is not supported here.',
    duplicateNotice: 'This file is already saved, so a duplicate was not added.',
    fingerprintPrefix: 'SHA-256',
    intakeErrors: {
      permission_denied:
        'Permission was denied. Allow access in Android settings or choose another option.',
      picker_failed: 'The picker could not open. Try again.',
      empty_file: 'That file is empty or could not be read. Choose another file.',
      too_large: 'That file is larger than 10 MB. Choose a smaller file.',
      too_many_files:
        'You have reached the 10-file limit. Remove an item before adding more.',
      unsupported_type:
        'That file type is not supported here. Choose an image, a .txt/.zip chat export or a PDF.',
      copy_failed:
        'The file could not be copied into private storage. Check free space and try again.',
      hash_failed:
        'The private copy could not be hashed. Try again.',
      generic: 'Something went wrong. Try again.',
    },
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
    homeTitle: 'آپ کے شواہد',
    homeSubtitle: 'اس فون پر نجی طور پر محفوظ شواہد دیکھیں اور نیا ثبوت شامل کریں۔',
    homeAddEvidence: 'ثبوت شامل کریں',
    homeSavedCountPrefix: 'نجی طور پر محفوظ',
    homeEmptyHint: 'ابھی کوئی ثبوت محفوظ نہیں۔ پہلا ثبوت شامل کریں۔',
    addEvidenceTitle: 'ثبوت شامل کریں',
    addEvidenceIntro:
      'اسکرین شاٹ، تصویر، چیٹ ایکسپورٹ یا دستاویز منتخب کریں تاکہ اس فون کی نجی اسٹوریج میں کاپی ہو سکے۔ اصل فائلیں نہیں بدلتیں۔',
    addEvidencePrivateNote:
      'منتخب فائلیں صرف اسی ایپ کی نجی اسٹوریج میں کاپی ہوتی ہیں۔ ہیشنگ اور انکرپشن اگلے مراحل میں آئیں گے۔',
    savedCountPrefix: 'محفوظ شدہ فائلیں',
    addEvidenceLimits: 'حد: 10 فائلیں، ہر فائل زیادہ سے زیادہ 10 MB۔',
    addEvidenceEmpty: 'ابھی کوئی فائل شامل نہیں کی گئی۔',
    backHome: 'ہوم پر واپس جائیں',
    takePhoto: 'تصویر لیں',
    choosePhoto: 'اسکرین شاٹ یا تصویر منتخب کریں',
    pathScreenshotPhoto: 'اسکرین شاٹ یا تصویر',
    pathChatExport: 'چیٹ ایکسپورٹ',
    pathChatExportHint: 'واٹس ایپ یا دوسری چیٹ کا .txt یا .zip ایکسپورٹ',
    importChatExport: 'چیٹ ایکسپورٹ منتخب کریں',
    pathLink: 'لنک یا پروفائل',
    pathAudio: 'آڈیو نوٹ یا ریکارڈنگ',
    pathVideo: 'ویڈیو',
    pathDocument: 'دستاویز، PDF یا اسکین',
    pathDocumentHint: 'PDF فائل منتخب کریں',
    chooseDocument: 'PDF منتخب کریں',
    pathManualNote: 'دستی نوٹ',
    pathPlanned: 'بعد کے مرحلے کے لیے منصوبہ',
    remove: 'ہٹائیں',
    removeTitle: 'آئٹم ہٹائیں؟',
    removeConfirmBody: 'یہ "{name}" کی نجی کاپی حذف کر دے گا۔',
    cancel: 'منسوخ کریں',
    addedNoticePrefix: 'شامل کیا گیا',
    shareSheetTitle: 'ہرشیلڈ کو شیئر کیا گیا',
    shareSheetTextUnsupported:
      'شیئر کردہ متن یا لنک ابھی محفوظ نہیں ہو سکتے۔ یہاں سے اسکرین شاٹ، چیٹ ایکسپورٹ یا PDF شامل کریں۔',
    shareSheetUnsupportedFiles:
      'کچھ شیئر کردہ فائلیں چھوڑ دی گئیں کیونکہ یہ قسم یہاں سپورٹ نہیں کرتی۔',
    duplicateNotice: 'یہ فائل پہلے ہی محفوظ ہے، اس لیے دہری کاپی شامل نہیں کی گئی۔',
    fingerprintPrefix: 'SHA-256',
    intakeErrors: {
      permission_denied:
        'اجازت سے انکار کیا گیا۔ اینڈرائیڈ سیٹنگز میں اجازت دیں یا دوسرا آپشن منتخب کریں۔',
      picker_failed: 'پکر نہیں کھل سکا۔ دوبارہ کوشش کریں۔',
      empty_file: 'یہ فائل خالی ہے یا پڑھی نہیں جا سکی۔ دوسری فائل منتخب کریں۔',
      too_large: 'یہ فائل 10 MB سے بڑی ہے۔ چھوٹی فائل منتخب کریں۔',
      too_many_files: '10 فائلوں کی حد پوری ہو گئی ہے۔ مزید شامل کرنے سے پہلے کوئی آئٹم ہٹائیں۔',
      unsupported_type:
        'اس جگہ یہ فائل قسم سپورٹ نہیں کرتی۔ تصویر، .txt/.zip چیٹ ایکسپورٹ یا PDF منتخب کریں۔',
      copy_failed:
        'فائل نجی اسٹوریج میں کاپی نہیں ہو سکی۔ جگہ چیک کریں اور دوبارہ کوشش کریں۔',
      hash_failed:
        'نجی کاپی کا ہیش نہیں بن سکا۔ دوبارہ کوشش کریں۔',
      generic: 'کچھ غلط ہو گیا۔ دوبارہ کوشش کریں۔',
    },
  },
};
