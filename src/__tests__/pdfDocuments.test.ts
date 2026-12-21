import { describe, expect, it, jest } from '@jest/globals';

import { createDefaultCaseRecord } from '../schemas/case';
import type { TimelineEvent } from '../schemas/timeline';
import { bytesToBase64 } from '../services/base64';
import { buildMinimalPdf, countPdfPages, isPdfBytes } from '../services/pdfMinimal';
import { renderCasePdfDocuments } from '../services/pdfService';
import { buildCasePdfDocuments, type PdfTemplateInput } from '../services/pdfTemplates';

function makeCase() {
  return {
    ...createDefaultCaseRecord('2026-12-20T10:00:00.000Z'),
    name: 'Instagram <script>alert(1)</script> case',
    statement: 'Repeated abusive messages were sent to me at night.',
    answers: {
      whoContacted: 'A former classmate',
      platform: 'Instagram',
      whenStarted: 'in November 2026',
      whatWasSaid: 'Sent abusive messages and shared my photo',
      whatTheyWant: 'The messages to stop and the photo to be removed',
      whatSaved: 'Six screenshots and one chat export',
    },
  };
}

const events: TimelineEvent[] = [
  {
    id: 'evt_1',
    artifactId: 'art_1',
    title: 'shot-1.png',
    description: null,
    eventTime: null,
    manual: false,
    createdAt: '2026-12-20T10:00:00.000Z',
    tags: ['instagram'],
    fileName: 'shot-1.png',
  },
  {
    id: 'evt_2',
    artifactId: null,
    title: 'Messages started',
    description: 'First abusive message arrived late at night.',
    eventTime: '2026-11-20T00:00:00.000Z',
    manual: true,
    createdAt: '2026-12-21T10:00:00.000Z',
    tags: [],
    fileName: null,
  },
];

function makeInput(language: 'en' | 'ur', fontBase64?: string): PdfTemplateInput {
  return {
    caseRecord: makeCase(),
    events,
    evidence: [
      {
        fileName: 'chat.txt',
        sourceType: 'chat_export',
        privacyTier: 'T1',
        quality: 'high',
        sha256: 'a'.repeat(64),
        description: 'WhatsApp export',
        eventTime: '2026-11-20T00:00:00.000Z',
      },
    ],
    generatedAt: '2026-12-21T12:00:00.000Z',
    language,
    fontBase64,
  };
}

describe('PDF templates', () => {
  it('builds the four required documents with exact file names', () => {
    const docs = buildCasePdfDocuments(makeInput('en'));
    expect(docs.map((doc) => doc.name)).toEqual([
      'statement.pdf',
      'timeline.pdf',
      'evidence-index.pdf',
      'legal-notes.pdf',
    ]);
  });

  it('uses case answers, timeline, evidence index fields and legal disclaimers', () => {
    const docs = buildCasePdfDocuments(makeInput('en'));
    const statement = docs.find((doc) => doc.name === 'statement.pdf')?.html ?? '';
    expect(statement).toContain('A former classmate');
    expect(statement).toContain('Repeated abusive messages were sent to me at night.');
    expect(statement).toContain('&lt;script&gt;');
    expect(statement).not.toContain('<script>');

    const timeline = docs.find((doc) => doc.name === 'timeline.pdf')?.html ?? '';
    expect(timeline).toContain('Messages started');
    expect(timeline).toContain('shot-1.png');
    expect(timeline).toContain('Undated / needs date');
    expect(timeline).toContain('instagram');

    const index = docs.find((doc) => doc.name === 'evidence-index.pdf')?.html ?? '';
    expect(index).toContain('chat.txt');
    expect(index).toContain('T1');
    expect(index).toContain('a'.repeat(64));
    expect(index).toContain('WhatsApp export');

    const legal = docs.find((doc) => doc.name === 'legal-notes.pdf')?.html ?? '';
    expect(legal).toContain('Not legal advice');
    expect(legal).toContain('Pakistan Penal Code');
    expect(legal).toContain('Prevention of Electronic Crimes Act, 2016');
    expect(legal).toContain('1799');
    expect(legal).not.toMatch(/guaranteed safety/i);
  });

  it('configures Urdu direction and embedded Nastaliq font without network links', () => {
    const fontBase64 = bytesToBase64(new Uint8Array([1, 2, 3, 4]));
    const docs = buildCasePdfDocuments(makeInput('ur', fontBase64));
    for (const doc of docs) {
      expect(doc.html).toContain('dir="rtl"');
      expect(doc.html).toContain("font-family: 'HerShieldNastaliq'");
      expect(doc.html).toContain(`data:font/ttf;base64,${fontBase64}`);
      expect(doc.html).not.toMatch(/https?:\/\//);
      expect(doc.html).not.toMatch(/\bfetch\(|XMLHttpRequest/);
    }
    expect(docs.find((doc) => doc.name === 'legal-notes.pdf')?.html).toContain(
      'یہ قانونی مشورہ نہیں',
    );
  });

  it('renders safe empty-state text when case data is missing', () => {
    const emptyInput: PdfTemplateInput = {
      ...makeInput('en'),
      caseRecord: createDefaultCaseRecord(),
      events: [],
      evidence: [],
    };
    const docs = buildCasePdfDocuments(emptyInput);
    const timeline = docs.find((doc) => doc.name === 'timeline.pdf')?.html ?? '';
    expect(timeline).toContain('No timeline events.');
    const index = docs.find((doc) => doc.name === 'evidence-index.pdf')?.html ?? '';
    expect(index).toContain('No evidence items saved.');
  });
});

describe('PDF rendering service', () => {
  it('produces valid PDF bytes and page counts with an injectable HTML renderer', async () => {
    const renderHtml = jest.fn(async (html: string) =>
      buildMinimalPdf('Rendered', html.includes('Not legal advice') ? 'Legal notes' : 'Document'),
    );
    const docs = await renderCasePdfDocuments(makeInput('en'), {
      renderHtml,
      loadFontBase64: async () => null,
    });

    expect(renderHtml).toHaveBeenCalledTimes(4);
    expect(docs).toHaveLength(4);
    for (const doc of docs) {
      expect(doc.renderer).toBe('html');
      expect(isPdfBytes(doc.bytes)).toBe(true);
      expect(countPdfPages(doc.bytes)).toBeGreaterThanOrEqual(1);
    }
  });

  it('falls back to a pure-JS PDF when native printing fails', async () => {
    const docs = await renderCasePdfDocuments(makeInput('en'), {
      renderHtml: async () => {
        throw new Error('print service unavailable');
      },
      loadFontBase64: async () => null,
    });
    expect(docs.every((doc) => doc.renderer === 'fallback')).toBe(true);
    expect(docs.every((doc) => isPdfBytes(doc.bytes))).toBe(true);
    expect(countPdfPages(docs[0]?.bytes ?? new Uint8Array())).toBeGreaterThanOrEqual(1);
  });

  it('embeds the Urdu font in rendered HTML when the font loader returns base64', async () => {
    const fontBase64 = bytesToBase64(new Uint8Array([9, 8, 7]));
    const seen: string[] = [];
    const docs = await renderCasePdfDocuments(makeInput('ur'), {
      loadFontBase64: async () => fontBase64,
      renderHtml: async (html) => {
        seen.push(html);
        return buildMinimalPdf('Urdu', 'fallback body');
      },
    });
    expect(docs).toHaveLength(4);
    expect(seen.every((html) => html.includes(fontBase64) && html.includes('dir="rtl"'))).toBe(true);
  });

  it('creates multi-page fallback PDFs for long text', () => {
    const bytes = buildMinimalPdf('Long document', 'line\n'.repeat(120));
    expect(isPdfBytes(bytes)).toBe(true);
    expect(countPdfPages(bytes)).toBeGreaterThan(1);
  });
});
