import { z } from 'zod';

import { parserSummarySchema } from './parsers';
import { privacyTierSchema, redactionBoxesSchema } from './privacy';

export const MAX_INTAKE_FILES = 10;
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const intakeSourceTypes = [
  'screenshot_photo',
  'chat_export',
  'link',
  'audio',
  'video',
  'document',
  'manual_note',
] as const;
export type IntakeSourceType = (typeof intakeSourceTypes)[number];

export const intakeSourceMethods = [
  'camera',
  'gallery',
  'document_picker',
  'share_sheet',
  'recorder',
  'manual',
] as const;
export type IntakeSourceMethod = (typeof intakeSourceMethods)[number];

export const artifactStatuses = ['ready', 'failed'] as const;
export type ArtifactStatus = (typeof artifactStatuses)[number];

export const sha256Schema = z
  .string()
  .regex(/^[0-9a-f]{64}$/, 'sha256 must be 64 lowercase hex characters');

export const artifactDraftSchema = z.object({
  id: z.string().min(1),
  sourceType: z.enum(intakeSourceTypes),
  sourceMethod: z.enum(intakeSourceMethods),
  fileName: z.string().min(1),
  mimeType: z.string().min(1),
  sizeBytes: z.number().int().positive(),
  localUri: z.string().min(1),
  importedAt: z.iso.datetime(),
  status: z.enum(artifactStatuses),
  sha256: sha256Schema,
  parserSummary: parserSummarySchema.nullable().optional(),
  privacyTier: privacyTierSchema.optional(),
  quality: z.enum(['low', 'medium', 'high']).nullable().optional(),
  qualityReason: z.string().max(300).nullable().optional(),
  description: z.string().max(500).optional(),
  redactionBoxes: redactionBoxesSchema.optional(),
  /** Searchable text derived on-device (chat text, PDF text, manual/link text). */
  textContent: z.string().max(2_000_000).optional(),
});

export type ArtifactDraft = z.infer<typeof artifactDraftSchema>;
