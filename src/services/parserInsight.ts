import type { ParserSummary } from '../schemas/parsers';
import type { AppStrings } from '../i18n/strings';

function dateOnly(iso: string | null): string {
  return iso ? iso.slice(0, 10) : '?';
}

export function formatParserInsight(
  summary: ParserSummary | null | undefined,
  t: Pick<
    AppStrings,
    | 'insightWhatsApp'
    | 'insightWhatsAppRange'
    | 'insightPdfText'
    | 'insightPdfNoText'
    | 'insightImage'
    | 'insightImageDated'
  >,
): string | null {
  if (!summary) {
    return null;
  }
  if (summary.format === 'whatsapp_txt') {
    if (summary.firstMessageAt && summary.lastMessageAt) {
      return t.insightWhatsAppRange
        .replace('{count}', String(summary.messageCount))
        .replace('{senders}', String(summary.senders.length))
        .replace('{first}', dateOnly(summary.firstMessageAt))
        .replace('{last}', dateOnly(summary.lastMessageAt));
    }
    return t.insightWhatsApp
      .replace('{count}', String(summary.messageCount))
      .replace('{senders}', String(summary.senders.length));
  }
  if (summary.format === 'pdf_text') {
    const template = summary.hasTextLayer ? t.insightPdfText : t.insightPdfNoText;
    return template.replace('{pages}', String(summary.pageCount));
  }
  const width = summary.width === null ? '?' : String(summary.width);
  const height = summary.height === null ? '?' : String(summary.height);
  if (summary.takenAt) {
    return t.insightImageDated
      .replace('{width}', width)
      .replace('{height}', height)
      .replace('{date}', dateOnly(summary.takenAt));
  }
  return t.insightImage.replace('{width}', width).replace('{height}', height);
}
