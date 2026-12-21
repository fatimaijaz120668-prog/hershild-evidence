import { z } from 'zod';

export const MANUAL_EVENT_TITLE_MAX = 120;
export const MANUAL_EVENT_DESCRIPTION_MAX = 2000;
export const TAG_NAME_MAX = 32;

export const tagNameSchema = z
  .string()
  .trim()
  .min(1, 'Tag name is required')
  .max(TAG_NAME_MAX, 'Tag name is too long')
  .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), {
    message: 'Tag name contains control characters',
  });

export const manualEventInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Title is required')
    .max(MANUAL_EVENT_TITLE_MAX, 'Title is too long'),
  description: z
    .string()
    .trim()
    .max(MANUAL_EVENT_DESCRIPTION_MAX, 'Description is too long'),
  eventTime: z.iso.datetime().nullable(),
});

export type ManualEventInput = z.infer<typeof manualEventInputSchema>;

export const manualEventFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Title is required')
    .max(MANUAL_EVENT_TITLE_MAX, 'Title is too long'),
  description: z
    .string()
    .trim()
    .max(MANUAL_EVENT_DESCRIPTION_MAX, 'Description is too long'),
  eventDate: z.string().trim().max(40),
});

export type ManualEventFormInput = z.infer<typeof manualEventFormSchema>;

export const timelineEventSchema = z.object({
  id: z.string().min(1),
  artifactId: z.string().min(1).nullable(),
  title: z.string().min(1),
  description: z.string().nullable(),
  eventTime: z.iso.datetime().nullable(),
  manual: z.boolean(),
  createdAt: z.iso.datetime(),
  tags: z.array(z.string()).default([]),
  fileName: z.string().nullable().optional(),
});

export type TimelineEvent = z.infer<typeof timelineEventSchema>;
