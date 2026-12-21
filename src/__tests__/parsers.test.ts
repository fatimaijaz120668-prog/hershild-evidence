import { describe, expect, it } from '@jest/globals';
import { strToU8, zipSync, zlibSync } from 'fflate';

import {
  parseArtifactBytes,
  parseArtifactPrivateCopy,
} from '../services/parsers/artifactParser';
import { encodeUtf8 } from '../services/parsers/bytes';
import { parseImageMetadataBytes } from '../services/parsers/imageMetadataParser';
import { parsePdfBytes } from '../services/parsers/pdfParser';
import {
  parseWhatsAppBytes,
  parseWhatsAppExportText,
  parseWhatsAppZipBytes,
} from '../services/parsers/whatsappParser';
import { formatParserInsight } from '../services/parserInsight';
import { strings } from '../i18n/strings';

function bytesFromLatin1(text: string): Uint8Array {
  const bytes = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index += 1) {
    bytes[index] = text.charCodeAt(index) & 0xff;
  }
  return bytes;
}

function makePdf(options: {
  pageCount?: number;
  streamContent?: string;
  compressed?: boolean;
  encrypted?: boolean;
}): Uint8Array {
  const pageCount = options.pageCount ?? 1;
  const pages = Array.from(
    { length: pageCount },
    (_, index) => `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${4 + index} 0 R >>`,
  ).join('\n');
  const content = options.streamContent ?? 'BT /F1 12 Tf (Hello PDF) Tj ET';
  const streamBytes = options.compressed
    ? zlibSync(encodeUtf8(content))
    : encodeUtf8(content);
  const header = `%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [] /Count ${pageCount} >>\nendobj\n3 0 obj\n${pages}\nendobj\n4 0 obj\n<< /Length ${streamBytes.length}${options.compressed ? ' /Filter /FlateDecode' : ''} >>\nstream\n`;
  const footer = `\nendstream\nendobj\n${
    options.encrypted ? '5 0 obj\n<< /Filter /Standard /V 1 /R 2 >>\nendobj\n/Encrypt 5 0 R\n' : ''
  }trailer\n<< /Root 1 0 R >>\n%%EOF`;
  const headBytes = bytesFromLatin1(header);
  const footerBytes = bytesFromLatin1(footer);
  const combined = new Uint8Array(headBytes.length + streamBytes.length + footerBytes.length);
  combined.set(headBytes, 0);
  combined.set(streamBytes, headBytes.length);
  combined.set(footerBytes, headBytes.length + streamBytes.length);
  return combined;
}

function makePng(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(33);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  bytes.set([0, 0, 0, 13], 8);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width, false);
  view.setUint32(20, height, false);
  return bytes;
}

function makeJpegWithExif(width: number, height: number, date: string | null): Uint8Array {
  const exifParts: number[] = [];
  if (date) {
    const tiff = new Uint8Array(60);
    // Little-endian TIFF with two IFD entries: DateTimeOriginal (0x9003)
    tiff.set([0x49, 0x49, 42, 0, 8, 0, 0, 0], 0);
    tiff.set([2, 0], 8); // count
    // entry 1: 0x0132 DateTime, ASCII at offset 38
    tiff.set([0x32, 0x01, 2, 0, 20, 0, 0, 0, 38, 0, 0, 0], 10);
    // entry 2: 0x9003 DateTimeOriginal, ASCII at offset 38
    tiff.set([0x03, 0x90, 2, 0, 20, 0, 0, 0, 38, 0, 0, 0], 22);
    const encoded = `${date}\0`;
    for (let index = 0; index < encoded.length; index += 1) {
      tiff[38 + index] = encoded.charCodeAt(index);
    }
    exifParts.push(0xff, 0xe1, 0x00, 0x00, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, ...tiff);
    const length = exifParts.length - 2;
    exifParts[2] = (length >> 8) & 0xff;
    exifParts[3] = length & 0xff;
  }
  const sof = [
    0xff, 0xc0, 0x00, 0x11, 0x08,
    (height >> 8) & 0xff, height & 0xff,
    (width >> 8) & 0xff, width & 0xff,
    0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
  ];
  return Uint8Array.from([0xff, 0xd8, ...exifParts, ...sof, 0xff, 0xd9]);
}

const WHATSAPP_TEXT = [
  '12/20/26, 9:15 PM - Ali: Hello there',
  'second line of the same message',
  '12/20/26, 9:20 PM - Sara: Reply text',
  '12/20/26, 9:25 PM - Ali: Another line',
].join('\n');

describe('deterministic parsers', () => {
  it('parses WhatsApp .txt exports with counts, senders and date range', () => {
    const summary = parseWhatsAppExportText(WHATSAPP_TEXT);

    expect(summary).toEqual({
      format: 'whatsapp_txt',
      messageCount: 3,
      senders: ['Ali', 'Sara'],
      firstMessageAt: '2026-12-20T21:15:00.000Z',
      lastMessageAt: '2026-12-20T21:25:00.000Z',
    });
    expect(parseWhatsAppExportText(WHATSAPP_TEXT)).toEqual(summary);
    expect(parseWhatsAppExportText('Just some random notes')).toBeNull();
  });

  it('parses bracketed day-first WhatsApp lines and returns null for corrupt zips', () => {
    const bracketed = '[20/12/2026, 09:05] Bilal: First\n[20/12/2026, 10:05] Bilal: Second';
    expect(parseWhatsAppExportText(bracketed)).toMatchObject({
      messageCount: 2,
      senders: ['Bilal'],
      firstMessageAt: '2026-12-20T09:05:00.000Z',
    });

    const zip = zipSync({ 'WhatsApp Chat.txt': strToU8(WHATSAPP_TEXT), 'README.txt': strToU8('ignore') });
    expect(parseWhatsAppZipBytes(zip)?.messageCount).toBe(3);
    expect(parseWhatsAppBytes(zip, { fileName: 'chat.zip' })).toMatchObject({
      format: 'whatsapp_txt',
      messageCount: 3,
    });
    expect(parseWhatsAppZipBytes(Uint8Array.from([0x50, 0x4b, 3, 4, 0, 0]))).toBeNull();
  });

  it('detects PDF pages, text layers, compressed streams, scanned and encrypted PDFs', () => {
    const simple = parsePdfBytes(makePdf({ pageCount: 2, streamContent: 'BT (Hello) Tj [(W) -10 (orld)] TJ ET' }));
    expect(simple).toMatchObject({
      format: 'pdf_text',
      pageCount: 2,
      hasTextLayer: true,
    });
    expect(simple?.extractedText).toContain('Hello');
    expect(simple?.extractedText).toContain('World');

    const compressed = parsePdfBytes(makePdf({ compressed: true, streamContent: 'BT (Compressed text) Tj ET' }));
    expect(compressed).toMatchObject({ pageCount: 1, hasTextLayer: true });
    expect(compressed?.extractedText).toContain('Compressed text');

    const scanned = parsePdfBytes(makePdf({ streamContent: '' }));
    expect(scanned).toEqual({
      format: 'pdf_text',
      pageCount: 1,
      hasTextLayer: false,
      extractedText: '',
    });

    const encrypted = parsePdfBytes(makePdf({ encrypted: true }));
    expect(encrypted).toMatchObject({ pageCount: 1, hasTextLayer: false, extractedText: '' });
    expect(parsePdfBytes(Uint8Array.from([1, 2, 3, 4]))).toBeNull();
    expect(parsePdfBytes(bytesFromLatin1('%PDF-1.4\nbroken'))).toBeNull();
  });

  it('reads PNG and JPEG dimensions and EXIF timestamps; missing EXIF is null', () => {
    expect(parseImageMetadataBytes(makePng(1080, 2400))).toEqual({
      format: 'image_metadata',
      width: 1080,
      height: 2400,
      takenAt: null,
      mimeType: 'image/png',
    });
    expect(
      parseImageMetadataBytes(makeJpegWithExif(800, 600, '2026:12:19 14:30:05')),
    ).toEqual({
      format: 'image_metadata',
      width: 800,
      height: 600,
      takenAt: '2026-12-19T14:30:05.000Z',
      mimeType: 'image/jpeg',
    });
    expect(parseImageMetadataBytes(makeJpegWithExif(800, 600, null))).toMatchObject({
      width: 800,
      height: 600,
      takenAt: null,
    });
    expect(parseImageMetadataBytes(Uint8Array.from([1, 2, 3]))).toBeNull();
  });

  it('dispatches by source type, handles reader failures and formats localized insights', async () => {
    const pdf = makePdf({});
    expect(
      parseArtifactBytes({
        bytes: pdf,
        sourceType: 'document',
        fileName: 'notice.pdf',
        mimeType: 'application/pdf',
      }),
    ).toMatchObject({ format: 'pdf_text', pageCount: 1 });

    expect(
      parseArtifactBytes({
        bytes: encodeUtf8('random'),
        sourceType: 'chat_export',
        fileName: 'notes.txt',
        mimeType: 'text/plain',
      }),
    ).toBeNull();

    const parsed = await parseArtifactPrivateCopy(
      {
        uri: 'file:///private/notice.pdf',
        sourceType: 'document',
        fileName: 'notice.pdf',
        mimeType: 'application/pdf',
      },
      async () => pdf,
    );
    expect(parsed).toMatchObject({ format: 'pdf_text' });
    expect(
      await parseArtifactPrivateCopy(
        {
          uri: 'file:///private/missing.pdf',
          sourceType: 'document',
          fileName: 'missing.pdf',
          mimeType: 'application/pdf',
        },
        async () => {
          throw new Error('unreadable');
        },
      ),
    ).toBeNull();

    const en = strings.en;
    const ur = strings.ur;
    expect(
      formatParserInsight(
        {
          format: 'whatsapp_txt',
          messageCount: 3,
          senders: ['Ali', 'Sara'],
          firstMessageAt: '2026-12-20T21:15:00.000Z',
          lastMessageAt: '2026-12-20T21:25:00.000Z',
        },
        en,
      ),
    ).toBe('WhatsApp: 3 messages, 2 senders (2026-12-20 to 2026-12-20)');
    expect(
      formatParserInsight(
        { format: 'pdf_text', pageCount: 2, hasTextLayer: true, extractedText: 'x' },
        en,
      ),
    ).toBe('PDF: 2 page(s), text layer found');
    expect(
      formatParserInsight(
        { format: 'image_metadata', width: 800, height: 600, takenAt: null, mimeType: 'image/jpeg' },
        en,
      ),
    ).toBe('Image: 800 × 600');
    expect(
      formatParserInsight(
        { format: 'pdf_text', pageCount: 1, hasTextLayer: false, extractedText: '' },
        ur,
      ),
    ).toContain('PDF');
    expect(formatParserInsight(null, en)).toBeNull();
  });
});
