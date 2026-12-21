import type { Language } from '../schemas/consent';
import type { CaseRecord } from '../schemas/case';
import type { TimelineEvent } from '../schemas/timeline';
import { LEGAL_NOTES_CORPUS } from '../constants/legalNotes';

export type PdfDocumentName =
  | 'statement.pdf'
  | 'timeline.pdf'
  | 'evidence-index.pdf'
  | 'legal-notes.pdf';

export interface PdfEvidenceItem {
  fileName: string;
  sourceType: string;
  privacyTier: string;
  quality: string | null;
  sha256: string;
  description: string;
  eventTime: string | null;
}

export interface PdfTemplateInput {
  caseRecord: CaseRecord;
  events: TimelineEvent[];
  evidence: PdfEvidenceItem[];
  generatedAt: string;
  language: Language;
  fontBase64?: string | null;
}

export interface PdfDocumentSpec {
  name: PdfDocumentName;
  title: string;
  html: string;
  fallbackTitle: string;
  fallbackText: string;
}

const LABELS: Record<
  Language,
  {
    appName: string;
    generated: string;
    caseName: string;
    answersHeading: string;
    statementHeading: string;
    who: string;
    platform: string;
    when: string;
    said: string;
    want: string;
    saved: string;
    timelineHeading: string;
    dated: string;
    undated: string;
    noEvents: string;
    indexHeading: string;
    file: string;
    source: string;
    tier: string;
    quality: string;
    hash: string;
    date: string;
    description: string;
    noEvidence: string;
    legalNotes: string;
    notSet: string;
  }
> = {
  en: {
    appName: 'HerShield Evidence',
    generated: 'Generated',
    caseName: 'Case',
    answersHeading: 'Your answers',
    statementHeading: 'Complaint statement',
    who: 'Who contacted you',
    platform: 'Platform',
    when: 'When it started',
    said: 'What was said or shared',
    want: 'What you want',
    saved: 'Evidence saved',
    timelineHeading: 'Timeline',
    dated: 'Dated events',
    undated: 'Undated / needs date',
    noEvents: 'No timeline events.',
    indexHeading: 'Evidence index',
    file: 'File',
    source: 'Source',
    tier: 'Privacy tier',
    quality: 'Quality',
    hash: 'SHA-256',
    date: 'Date',
    description: 'Description',
    noEvidence: 'No evidence items saved.',
    legalNotes: 'Legal notes',
    notSet: 'Not set',
  },
  ur: {
    appName: 'ہرشیلڈ ایویڈنس',
    generated: 'تیار کردہ',
    caseName: 'کیس',
    answersHeading: 'آپ کے جوابات',
    statementHeading: 'شکایت کا بیان',
    who: 'کس نے رابطہ کیا',
    platform: 'پلیٹ فارم',
    when: 'کب شروع ہوا',
    said: 'کیا کہا یا شیئر کیا گیا',
    want: 'آپ کیا چاہتے/چاہتی ہیں',
    saved: 'محفوظ شواہد',
    timelineHeading: 'ٹائم لائن',
    dated: 'تاریخ والے واقعات',
    undated: 'بغیر تاریخ / تاریخ درکار',
    noEvents: 'ٹائم لائن میں کوئی واقعہ نہیں۔',
    indexHeading: 'شواہد کی فہرست',
    file: 'فائل',
    source: 'ذریعہ',
    tier: 'پرائیویسی لیول',
    quality: 'معیار',
    hash: 'SHA-256',
    date: 'تاریخ',
    description: 'تفصیل',
    noEvidence: 'کوئی ثبوت محفوظ نہیں۔',
    legalNotes: 'قانونی نوٹس',
    notSet: 'درج نہیں',
  },
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function displayDate(value: string | null, notSet: string): string {
  if (!value) {
    return notSet;
  }
  return value.length >= 10 ? value.slice(0, 10) : value;
}

function wrapHtmlDocument(
  title: string,
  language: Language,
  body: string,
  fontBase64?: string | null,
): string {
  const isUrdu = language === 'ur';
  const fontFace =
    isUrdu && fontBase64
      ? `@font-face { font-family: 'HerShieldNastaliq'; src: url(data:font/ttf;base64,${fontBase64}) format('truetype'); font-weight: 100 900; }`
      : '';
  const fontFamily = isUrdu
    ? "'HerShieldNastaliq', 'Noto Nastaliq Urdu', serif"
    : "Helvetica, Arial, 'Noto Sans', sans-serif";
  return `<!DOCTYPE html>
<html lang="${isUrdu ? 'ur' : 'en'}" dir="${isUrdu ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
${fontFace}
@page { margin: 18mm 15mm; }
body { font-family: ${fontFamily}; font-size: ${isUrdu ? '13pt' : '11pt'}; line-height: ${isUrdu ? '2' : '1.45'}; color: #1b1f24; text-align: ${isUrdu ? 'right' : 'left'}; }
h1 { font-size: ${isUrdu ? '20pt' : '20px'}; margin: 0 0 8px; color: #1f4e79; }
h2 { font-size: ${isUrdu ? '15pt' : '14px'}; margin: 18px 0 6px; color: #1f4e79; }
p { margin: 4px 0 8px; white-space: pre-wrap; }
.meta { color: #5b6470; font-size: ${isUrdu ? '10pt' : '9px'}; margin-bottom: 14px; }
.card { border: 1px solid #d6dce4; border-radius: 6px; padding: 10px 12px; margin: 8px 0; }
table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: ${isUrdu ? '10pt' : '9px'}; }
th, td { border: 1px solid #d6dce4; padding: 6px; vertical-align: top; text-align: ${isUrdu ? 'right' : 'left'}; word-break: break-word; }
th { background: #eef2f6; }
.hash { font-family: 'Courier New', monospace; font-size: ${isUrdu ? '8pt' : '8px'}; direction: ltr; unicode-bidi: embed; }
.label { font-weight: 700; }
.disclaimer { border: 2px solid #a12626; background: #fff6f6; padding: 10px 12px; border-radius: 6px; }
</style>
</head>
<body>
${body}
</body>
</html>`;
}

function header(title: string, input: PdfTemplateInput): string {
  const labels = LABELS[input.language];
  return `<h1>${escapeHtml(title)}</h1>
<div class="meta">${escapeHtml(labels.appName)} — ${escapeHtml(labels.generated)}: ${escapeHtml(
    input.generatedAt,
  )}</div>`;
}

export function buildStatementHtml(input: PdfTemplateInput): string {
  const labels = LABELS[input.language];
  const { answers } = input.caseRecord;
  const field = (label: string, value: string) =>
    `<p><span class="label">${escapeHtml(label)}:</span> ${escapeHtml(value || labels.notSet)}</p>`;
  const body = `
${header(labels.statementHeading, input)}
<div class="card">
  <p><span class="label">${escapeHtml(labels.caseName)}:</span> ${escapeHtml(
    input.caseRecord.name || labels.notSet,
  )}</p>
  <p><span class="label">${escapeHtml(labels.generated)}:</span> ${escapeHtml(input.generatedAt)}</p>
</div>
<h2>${escapeHtml(labels.answersHeading)}</h2>
${field(labels.who, answers.whoContacted)}
${field(labels.platform, answers.platform)}
${field(labels.when, answers.whenStarted)}
${field(labels.said, answers.whatWasSaid)}
${field(labels.want, answers.whatTheyWant)}
${field(labels.saved, answers.whatSaved)}
<h2>${escapeHtml(labels.statementHeading)}</h2>
<div class="card"><p>${escapeHtml(input.caseRecord.statement || labels.notSet)}</p></div>
`;
  return wrapHtmlDocument(`${labels.statementHeading} — ${input.caseRecord.name}`, input.language, body, input.fontBase64);
}

export function buildTimelineHtml(input: PdfTemplateInput): string {
  const labels = LABELS[input.language];
  const sorted = [...input.events].sort((a, b) => {
    const aTime = a.eventTime ?? a.createdAt;
    const bTime = b.eventTime ?? b.createdAt;
    if (aTime !== bTime) return aTime > bTime ? -1 : 1;
    return a.id.localeCompare(b.id);
  });
  const dated = sorted.filter((event) => event.eventTime);
  const undated = sorted.filter((event) => !event.eventTime);
  const eventHtml = (event: TimelineEvent) => `
<div class="card">
  <p><span class="label">${escapeHtml(event.title)}</span></p>
  <p>${escapeHtml(labels.date)}: ${escapeHtml(
    displayDate(event.eventTime, labels.undated),
  )}${event.tags.length > 0 ? ` — ${escapeHtml(event.tags.join(', '))}` : ''}</p>
  ${event.description ? `<p>${escapeHtml(event.description)}</p>` : ''}
</div>`;
  const body = `
${header(labels.timelineHeading, input)}
<p><span class="label">${escapeHtml(labels.caseName)}:</span> ${escapeHtml(
    input.caseRecord.name || labels.notSet,
  )}</p>
${
  sorted.length === 0
    ? `<p>${escapeHtml(labels.noEvents)}</p>`
    : `<h2>${escapeHtml(labels.dated)} (${dated.length})</h2>
${dated.map(eventHtml).join('\n')}
<h2>${escapeHtml(labels.undated)} (${undated.length})</h2>
${undated.map(eventHtml).join('\n')}`
}
`;
  return wrapHtmlDocument(labels.timelineHeading, input.language, body, input.fontBase64);
}

export function buildEvidenceIndexHtml(input: PdfTemplateInput): string {
  const labels = LABELS[input.language];
  const rows = input.evidence
    .map(
      (item) => `<tr>
  <td>${escapeHtml(item.fileName)}</td>
  <td>${escapeHtml(item.sourceType)}</td>
  <td>${escapeHtml(item.privacyTier)}</td>
  <td>${escapeHtml(item.quality ?? labels.notSet)}</td>
  <td>${escapeHtml(displayDate(item.eventTime, labels.notSet))}</td>
  <td class="hash">${escapeHtml(item.sha256)}</td>
  <td>${escapeHtml(item.description || labels.notSet)}</td>
</tr>`,
    )
    .join('\n');
  const body = `
${header(labels.indexHeading, input)}
<p><span class="label">${escapeHtml(labels.caseName)}:</span> ${escapeHtml(
    input.caseRecord.name || labels.notSet,
  )}</p>
${
  input.evidence.length === 0
    ? `<p>${escapeHtml(labels.noEvidence)}</p>`
    : `<table>
<thead><tr>
  <th>${escapeHtml(labels.file)}</th>
  <th>${escapeHtml(labels.source)}</th>
  <th>${escapeHtml(labels.tier)}</th>
  <th>${escapeHtml(labels.quality)}</th>
  <th>${escapeHtml(labels.date)}</th>
  <th>${escapeHtml(labels.hash)}</th>
  <th>${escapeHtml(labels.description)}</th>
</tr></thead>
<tbody>${rows}</tbody>
</table>`
}
`;
  return wrapHtmlDocument(labels.indexHeading, input.language, body, input.fontBase64);
}

export function buildLegalNotesHtml(input: PdfTemplateInput): string {
  const labels = LABELS[input.language];
  const corpus = LEGAL_NOTES_CORPUS[input.language];
  const sections = corpus.sections
    .map(
      (section) => `<h2>${escapeHtml(section.heading)}</h2>
<p>${escapeHtml(section.body)}</p>
<p class="meta">${escapeHtml(section.citation)}</p>`,
    )
    .join('\n');
  const body = `
${header(corpus.title, input)}
<div class="disclaimer">
  <p><span class="label">${escapeHtml(corpus.disclaimerHeading)}</span></p>
  <p>${escapeHtml(corpus.disclaimer)}</p>
</div>
${sections}
<h2>${escapeHtml(corpus.helpHeading)}</h2>
<p>${escapeHtml(corpus.helpBody)}</p>
<p class="meta">${escapeHtml(corpus.sourceNote)}</p>
`;
  return wrapHtmlDocument(corpus.title, input.language, body, input.fontBase64);
}

function toFallbackText(title: string, parts: string[]): string {
  return [title, ...parts.filter((part) => part.trim().length > 0)].join('\n\n');
}

/**
 * Builds the four local PDF documents as HTML specs. Passing `fontBase64`
 * embeds the open-license Noto Nastaliq Urdu font for Urdu documents.
 */
export function buildCasePdfDocuments(input: PdfTemplateInput): PdfDocumentSpec[] {
  const labels = LABELS[input.language];
  const { answers } = input.caseRecord;
  const statementFallback = toFallbackText(labels.statementHeading, [
    `${labels.caseName}: ${input.caseRecord.name}`,
    `${labels.who}: ${answers.whoContacted}`,
    `${labels.platform}: ${answers.platform}`,
    `${labels.when}: ${answers.whenStarted}`,
    `${labels.said}: ${answers.whatWasSaid}`,
    `${labels.want}: ${answers.whatTheyWant}`,
    `${labels.saved}: ${answers.whatSaved}`,
    `${labels.statementHeading}: ${input.caseRecord.statement}`,
  ]);
  const timelineFallback = toFallbackText(labels.timelineHeading, [
    ...(input.events.length === 0
      ? [labels.noEvents]
      : input.events.map(
          (event) =>
            `${event.eventTime ?? labels.undated} — ${event.title}${
              event.description ? `: ${event.description}` : ''
            }`,
        )),
  ]);
  const indexFallback = toFallbackText(labels.indexHeading, [
    ...(input.evidence.length === 0
      ? [labels.noEvidence]
      : input.evidence.map(
          (item) =>
            `${item.fileName} | ${item.sourceType} | ${item.privacyTier} | ${
              item.quality ?? labels.notSet
            } | ${item.sha256}`,
        )),
  ]);
  const corpus = LEGAL_NOTES_CORPUS[input.language];
  const legalFallback = toFallbackText(corpus.title, [
    `${corpus.disclaimerHeading}: ${corpus.disclaimer}`,
    ...corpus.sections.map(
      (section) => `${section.heading}\n${section.body}\n${section.citation}`,
    ),
    `${corpus.helpHeading}: ${corpus.helpBody}`,
    corpus.sourceNote,
  ]);

  return [
    {
      name: 'statement.pdf',
      title: labels.statementHeading,
      html: buildStatementHtml(input),
      fallbackTitle: labels.statementHeading,
      fallbackText: statementFallback,
    },
    {
      name: 'timeline.pdf',
      title: labels.timelineHeading,
      html: buildTimelineHtml(input),
      fallbackTitle: labels.timelineHeading,
      fallbackText: timelineFallback,
    },
    {
      name: 'evidence-index.pdf',
      title: labels.indexHeading,
      html: buildEvidenceIndexHtml(input),
      fallbackTitle: labels.indexHeading,
      fallbackText: indexFallback,
    },
    {
      name: 'legal-notes.pdf',
      title: labels.legalNotes,
      html: buildLegalNotesHtml(input),
      fallbackTitle: labels.legalNotes,
      fallbackText: legalFallback,
    },
  ];
}
