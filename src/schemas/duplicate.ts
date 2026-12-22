import { z } from 'zod';

export const duplicateLinkSchema = z.object({
  id: z.string().min(1),
  artifactId: z.string().min(1),
  fileName: z.string().min(1),
  sourceType: z.string().min(1),
  sourceMethod: z.string().min(1),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  importedAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
});

export type DuplicateLink = z.infer<typeof duplicateLinkSchema>;
