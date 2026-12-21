import type { Language } from '../schemas/consent';

export interface LegalNoteSection {
  heading: string;
  body: string;
  citation: string;
}

export interface LegalNotesCorpus {
  title: string;
  disclaimerHeading: string;
  disclaimer: string;
  sections: LegalNoteSection[];
  helpHeading: string;
  helpBody: string;
  sourceNote: string;
}

export const LEGAL_NOTES_CORPUS: Record<Language, LegalNotesCorpus> = {
  en: {
    title: 'Legal notes and sources',
    disclaimerHeading: 'Not legal advice',
    disclaimer:
      'This page gives general information only. It is not legal advice and it does not replace a lawyer, the police or a support service. Laws change and every situation is different. Ask a qualified lawyer about your own case.',
    sections: [
      {
        heading: 'Pakistan Penal Code, 1860 — sections 354-A and 509',
        body:
          'These provisions deal with certain acts that outrage or insult the modesty of a woman, including spoken words, gestures and messages. Whether a message falls under these provisions depends on the facts.',
        citation: 'Pakistan Penal Code, 1860 (Act XLV of 1860), sections 354-A and 509.',
      },
      {
        heading: 'Prevention of Electronic Crimes Act, 2016 — sections 24 to 27',
        body:
          'PECA 2016 sets out offences for online conduct such as spoofing, unauthorised use of identity information, unauthorised access to an information system, and unauthorised copying or transmission of data. The FIA Cyber Crime Wing and the courts apply these provisions.',
        citation:
          'Prevention of Electronic Crimes Act, 2016 (Act XL of 2016), sections 24, 25, 26 and 27.',
      },
      {
        heading: 'Protection Against Harassment of Women at the Workplace Act, 2010',
        body:
          'This Act provides a procedure for complaints of harassment at the workplace. It applies when the conduct is connected to employment and may be used alongside other laws.',
        citation: 'Protection Against Harassment of Women at the Workplace Act, 2010 (Act IV of 2010).',
      },
      {
        heading: 'How this evidence bundle helps',
        body:
          'The bundle lists each saved file with its SHA-256 digest, the date and time recorded by this app, and the privacy tier you chose. The hashes show whether a file changed after export. They do not prove that the content is true and they are not a legal decision. Keep the original files on your phone as well.',
        citation: 'HerShield Evidence manifest and hashes.txt; verify.html checks SHA-256 offline.',
      },
    ],
    helpHeading: 'Where to get help in Pakistan',
    helpBody:
      'Police: 15. Rescue: 1122. Punjab Commission on the Status of Women (PCSW) Helpline: 1043. Digital Rights Foundation (DRF) Helpline: 0800-39393. National Cyber Crime Investigation Agency (NCCIA) Helpline: 1799. HerShield Evidence does not file a complaint and does not guarantee safety.',
    sourceNote:
      'Source note: section names are taken from the official Acts published by the Government of Pakistan. This fixed list is bundled offline and is not updated automatically.',
  },
  ur: {
    title: 'قانونی نوٹس اور حوالے',
    disclaimerHeading: 'یہ قانونی مشورہ نہیں',
    disclaimer:
      'یہ صفحہ صرف عمومی معلومات دیتا ہے۔ یہ قانونی مشورہ نہیں ہے اور نہ ہی یہ کسی وکیل، پولیس یا معاون سروس کا متبادل ہے۔ قوانین بدلتے رہتے ہیں اور ہر صورتحال مختلف ہوتی ہے۔ اپنے کیس کے بارے میں مستند وکیل سے پوچھیں۔',
    sections: [
      {
        heading: 'پاکستان پینل کوڈ، 1860 — دفعات 354-A اور 509',
        body:
          'یہ دفعات عورت کی حیا کو مجروح کرنے والے مخصوص افعال سے متعلق ہیں، جن میں الفاظ، اشارے اور پیغامات شامل ہو سکتے ہیں۔ یہ بات حقائق پر منحصر ہے کہ کوئی پیغام ان دفعات میں آتا ہے یا نہیں۔',
        citation: 'Pakistan Penal Code, 1860 (Act XLV of 1860), sections 354-A and 509.',
      },
      {
        heading: 'پریوینشن آف الیکٹرانک کرائمز ایکٹ، 2016 — دفعات 24 تا 27',
        body:
          'PECA 2016 آن لائن رویے کے جرائم بیان کرتا ہے، مثلاً کسی کی شناخت جعلی بنانا، شناختی معلومات کا غیر مجاز استعمال، معلوماتی نظام تک غیر مجاز رسائی، اور ڈیٹا کی غیر مجاز کاپی یا ترسیل۔ یہ دفعات FIA سائبر کرائم ونگ اور عدالتیں لاگو کرتی ہیں۔',
        citation:
          'Prevention of Electronic Crimes Act, 2016 (Act XL of 2016), sections 24, 25, 26 and 27.',
      },
      {
        heading: 'ورک پلیس پر خواتین کو ہراسانی سے تحفظ کا ایکٹ، 2010',
        body:
          'یہ ایکٹ کام کی جگہ پر ہراسانی کی شکایت کا طریقہ کار دیتا ہے۔ یہ اس وقت لاگو ہوتا ہے جب رویہ ملازمت سے جڑا ہو اور دیگر قوانین کے ساتھ بھی استعمال ہو سکتا ہے۔',
        citation: 'Protection Against Harassment of Women at the Workplace Act, 2010 (Act IV of 2010).',
      },
      {
        heading: 'یہ شواہد کا بنڈل کیسے مدد دیتا ہے',
        body:
          'بنڈل ہر محفوظ فائل کے ساتھ اس کا SHA-256 ہیش، ایپ میں ریکارڈ شدہ تاریخ اور وقت، اور آپ کا منتخب کردہ پرائیویسی لیول دکھاتا ہے۔ ہیش بتاتے ہیں کہ فائل ایکسپورٹ کے بعد بدلی یا نہیں۔ یہ ثابت نہیں کرتے کہ مواد سچ ہے اور یہ قانونی فیصلہ نہیں۔ اصل فائلیں اپنے فون پر بھی رکھیں۔',
        citation: 'HerShield Evidence manifest and hashes.txt; verify.html checks SHA-256 offline.',
      },
    ],
    helpHeading: 'پاکستان میں مدد کہاں سے لیں',
    helpBody:
      'پولیس: 15۔ ریسکیو: 1122۔ پنجاب کمیشن آن دی اسٹیٹس آف ویمن (PCSW) ہیلپ لائن: 1043۔ ڈیجیٹل رائٹس فاؤنڈیشن (DRF) ہیلپ لائن: 0800-39393۔ نیشنل سائبر کرائم انویسٹی گیشن ایجنسی (NCCIA) ہیلپ لائن: 1799۔ ہرشیلڈ ایویڈنس شکایت درج نہیں کرتی اور تحفظ کی ضمانت نہیں دیتی۔',
    sourceNote:
      'ماخذ نوٹ: دفعات کے نام حکومت پاکستان کے سرکاری ایکٹس سے لیے گئے ہیں۔ یہ مقررہ فہرست آف لائن بنڈل میں شامل ہے اور خودکار طور پر اپ ڈیٹ نہیں ہوتی۔',
  },
};
