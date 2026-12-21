import { z } from 'zod';

export const whatsAppChatSummarySchema = z.object({
  format: z.literal('whatsapp_txt'),
  messageCount: z.number().int().nonnegative(),
  senders: z.array(z.string().min(1)),
  firstMessageAt: z.iso.datetime().nullable(),
  lastMessageAt: z.iso.datetime().nullable(),
});

export const pdfTextSummarySchema = z.object({
  format: z.literal('pdf_text'),
  pageCount: z.number().int().nonnegative(),
  hasTextLayer: z.boolean(),
  extractedText: z.string(),
});

export const imageMetadataSummarySchema = z.object({
  format: z.literal('image_metadata'),
  width: z.number().int().positive().nullable(),
  height: z.number().int().positive().nullable(),
  takenAt: z.iso.datetime().nullable(),
  mimeType: z.string().min(1),
});

export const parserSummarySchema = z.discriminatedUnion('format', [
  whatsAppChatSummarySchema,
  pdfTextSummarySchema,
  imageMetadataSummarySchema,
]);

export type WhatsAppChatSummary = z.infer<typeof whatsAppChatSummarySchema>;
export type PdfTextSummary = z.infer<typeof pdfTextSummarySchema>;
export type ImageMetadataSummary = z.infer<typeof imageMetadataSummarySchema>;
export type ParserSummary = z.infer<typeof parserSummarySchema>;
