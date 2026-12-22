import type { ArtifactDraft, IntakeSourceType } from '../schemas/intake';
import type { ParserSummary } from '../schemas/parsers';

export type ArtifactQuality = 'low' | 'medium' | 'high';

export interface QualityGrade {
  quality: ArtifactQuality;
  reason: string;
}

export interface QualityInput {
  sourceType: IntakeSourceType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  parserSummary?: ParserSummary | null;
}

/**
 * Assigns an honest quality label with a plain reason. It is not a truth
 * score: it only describes how easy the item is to verify and compare.
 */
export function gradeArtifactQuality(input: QualityInput): QualityGrade {
  switch (input.sourceType) {
    case 'chat_export':
      if (input.parserSummary?.format === 'whatsapp_txt' && input.parserSummary.messageCount > 0) {
        return {
          quality: 'high',
          reason:
            'Original chat export with a checksum and parsed message facts (senders, count and dates).',
        };
      }
      return {
        quality: 'medium',
        reason: 'Chat export file has a checksum, but no message facts could be parsed.',
      };
    case 'document':
      if (input.parserSummary?.format === 'pdf_text' && input.parserSummary.hasTextLayer) {
        return {
          quality: 'high',
          reason: 'PDF with a readable text layer and a checksum.',
        };
      }
      return {
        quality: 'medium',
        reason: 'PDF without a readable text layer may be a scan; keep the original too.',
      };
    case 'screenshot_photo':
      return {
        quality: 'low',
        reason: 'Screenshots are easier to alter; keep the original chat export too.',
      };
    case 'audio':
      return {
        quality: 'medium',
        reason: 'Audio import with a checksum; the content is not transcribed.',
      };
    case 'video':
      return {
        quality: 'medium',
        reason: 'Video import with a checksum; the content is not transcribed.',
      };
    case 'link':
      return {
        quality: 'low',
        reason: 'Link or profile record written by you; capture screenshots too.',
      };
    case 'manual_note':
      return {
        quality: 'medium',
        reason: 'Your own note with a checksum; it is context, not original proof.',
      };
    default:
      return {
        quality: 'low',
        reason: 'Quality could not be graded for this file.',
      };
  }
}

export function withDefaultQuality<T extends ArtifactDraft>(
  draft: T,
): T & { quality: ArtifactQuality; qualityReason: string } {
  const grade = gradeArtifactQuality({
    sourceType: draft.sourceType,
    fileName: draft.fileName,
    mimeType: draft.mimeType,
    sizeBytes: draft.sizeBytes,
    parserSummary: draft.parserSummary ?? null,
  });
  return { ...draft, quality: grade.quality, qualityReason: grade.reason };
}

/** Text written to FTS: explicit extracted text, else PDF text layer text. */
export function searchableTextFor(draft: Pick<ArtifactDraft, 'textContent' | 'parserSummary'>): string {
  if (draft.textContent && draft.textContent.trim().length > 0) {
    return draft.textContent.slice(0, 10_000);
  }
  if (draft.parserSummary?.format === 'pdf_text') {
    return draft.parserSummary.extractedText.slice(0, 10_000);
  }
  return '';
}
