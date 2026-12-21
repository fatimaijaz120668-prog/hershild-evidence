import { z } from 'zod';

import type { Language } from './consent';

export const STATEMENT_MAX_CHARS = 3400;
export const CASE_NAME_MAX_CHARS = 80;
export const COMPLAINT_FIELD_MAX_CHARS = 2000;

export const DEFAULT_CASE_ID = 'case_default';

export const complaintFormFieldNames = [
  'whoContacted',
  'platform',
  'whenStarted',
  'whatWasSaid',
  'whatTheyWant',
  'whatSaved',
] as const;

export type ComplaintFormFieldName = (typeof complaintFormFieldNames)[number];

/**
 * Draft shape saved while the user is still filling the form. Answers may be
 * empty so progress survives navigation; completeness is checked separately.
 */
export const complaintFormAnswersSchema = z.object({
  whoContacted: z.string().max(300),
  platform: z.string().max(200),
  whenStarted: z.string().max(200),
  whatWasSaid: z.string().max(COMPLAINT_FIELD_MAX_CHARS),
  whatTheyWant: z.string().max(1000),
  whatSaved: z.string().max(1000),
});

export type ComplaintFormAnswers = z.infer<typeof complaintFormAnswersSchema>;

export const emptyComplaintAnswers: ComplaintFormAnswers = {
  whoContacted: '',
  platform: '',
  whenStarted: '',
  whatWasSaid: '',
  whatTheyWant: '',
  whatSaved: '',
};

export const caseRecordSchema = z.object({
  id: z.string().min(1),
  name: z
    .string()
    .trim()
    .max(CASE_NAME_MAX_CHARS, 'Case name is too long'),
  statement: z
    .string()
    .max(STATEMENT_MAX_CHARS, 'Statement is longer than the 3,400-character limit'),
  answers: complaintFormAnswersSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type CaseRecord = z.infer<typeof caseRecordSchema>;

export type ComplaintFormErrorCode =
  | 'name_required'
  | 'name_too_long'
  | 'statement_too_long'
  | 'who_required'
  | 'platform_required'
  | 'when_required'
  | 'said_required'
  | 'want_required'
  | 'saved_required';

export type ComplaintFormErrors = Partial<
  Record<'name' | ComplaintFormFieldName | 'statement', ComplaintFormErrorCode>
>;

export function createDefaultCaseRecord(now = new Date().toISOString()): CaseRecord {
  return {
    id: DEFAULT_CASE_ID,
    name: 'My case',
    statement: '',
    answers: { ...emptyComplaintAnswers },
    createdAt: now,
    updatedAt: now,
  };
}

export function countAnsweredQuestions(answers: ComplaintFormAnswers): number {
  return complaintFormFieldNames.filter((field) => answers[field].trim().length > 0).length;
}

/** Plain-language completeness check used before building the statement. */
export function validateComplaintForm(caseRecord: CaseRecord): ComplaintFormErrors {
  const errors: ComplaintFormErrors = {};
  const name = caseRecord.name.trim();
  if (!name) {
    errors.name = 'name_required';
  } else if (name.length > CASE_NAME_MAX_CHARS) {
    errors.name = 'name_too_long';
  }
  if (caseRecord.statement.length > STATEMENT_MAX_CHARS) {
    errors.statement = 'statement_too_long';
  }
  const { answers } = caseRecord;
  if (!answers.whoContacted.trim()) {
    errors.whoContacted = 'who_required';
  }
  if (!answers.platform.trim()) {
    errors.platform = 'platform_required';
  }
  if (!answers.whenStarted.trim()) {
    errors.whenStarted = 'when_required';
  }
  if (answers.whatWasSaid.trim().length < 3) {
    errors.whatWasSaid = 'said_required';
  }
  if (!answers.whatTheyWant.trim()) {
    errors.whatTheyWant = 'want_required';
  }
  if (!answers.whatSaved.trim()) {
    errors.whatSaved = 'saved_required';
  }
  return errors;
}

export function clampStatement(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= STATEMENT_MAX_CHARS) {
    return trimmed;
  }
  return trimmed.slice(0, STATEMENT_MAX_CHARS);
}

/**
 * Builds a plain first-person draft from the structured answers. The user can
 * edit the result; it is never sent anywhere automatically.
 */
export function buildStatementFromAnswers(
  answers: ComplaintFormAnswers,
  language: Language,
): string {
  const who = answers.whoContacted.trim();
  const platform = answers.platform.trim();
  const when = answers.whenStarted.trim();
  const said = answers.whatWasSaid.trim();
  const want = answers.whatTheyWant.trim();
  const saved = answers.whatSaved.trim();

  if (language === 'ur') {
    const text = [
      'میں آن لائن ہراسانی کے بارے میں شکایت تیار کر رہا/رہی ہوں۔',
      `${who} نے ${platform} کے ذریعے مجھ سے رابطہ کیا۔`,
      `یہ ${when} شروع ہوا۔`,
      `جو کچھ ہوا: ${said}`,
      `میں چاہتا/چاہتی ہوں کہ: ${want}`,
      `میرے پاس محفوظ شواہد: ${saved}`,
    ].join('\n\n');
    return clampStatement(text);
  }

  const text = [
    'I am preparing a complaint about online harassment.',
    `${who} contacted me on ${platform}.`,
    `It started ${when}.`,
    `What happened: ${said}`,
    `What I want: ${want}`,
    `Evidence I have saved: ${saved}`,
  ].join('\n\n');
  return clampStatement(text);
}
