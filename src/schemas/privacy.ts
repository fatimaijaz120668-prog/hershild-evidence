import { z } from 'zod';

export const privacyTiers = ['T0', 'T1', 'T2', 'T3', 'T4'] as const;
export type PrivacyTier = (typeof privacyTiers)[number];
export const privacyTierSchema = z.enum(privacyTiers);

export const DEFAULT_PRIVACY_TIER: PrivacyTier = 'T1';

/** Relative redaction box coordinates (0..1) on the image. */
export const redactionBoxSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  width: z.number().positive().max(1),
  height: z.number().positive().max(1),
});

export type RedactionBox = z.infer<typeof redactionBoxSchema>;

export const redactionBoxesSchema = z.array(redactionBoxSchema).max(20);
