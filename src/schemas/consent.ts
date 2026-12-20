import { z } from 'zod';

export const CONSENT_VERSION = '1.0';

export const languageSchema = z.enum(['en', 'ur']);
export type Language = z.infer<typeof languageSchema>;

export const consentAcknowledgementsSchema = z.object({
  notLegalAdvice: z.literal(true),
  notPolice: z.literal(true),
});

export const consentRecordSchema = consentAcknowledgementsSchema.extend({
  version: z.string().min(1),
  acceptedAt: z.iso.datetime(),
  language: languageSchema,
});

export type ConsentRecord = z.infer<typeof consentRecordSchema>;
