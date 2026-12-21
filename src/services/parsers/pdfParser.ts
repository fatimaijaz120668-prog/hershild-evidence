import { unzlibSync } from 'fflate';

import type { PdfTextSummary } from '../../schemas/parsers';
import { bytesToLatin1, hasMagic, latin1ToBytes } from './bytes';

const MAX_EXTRACTED_TEXT = 10_000;

function decodePdfLiteral(raw: string): string {
  // raw includes surrounding parentheses.
  let result = '';
  const inner = raw.slice(1, -1);
  for (let index = 0; index < inner.length; index += 1) {
    const char = inner[index]!;
    if (char !== '\\') {
      result += char;
      continue;
    }
    const next = inner[index + 1];
    if (next === undefined) {
      break;
    }
    index += 1;
    switch (next) {
      case 'n':
        result += '\n';
        break;
      case 'r':
        result += '\r';
        break;
      case 't':
        result += '\t';
        break;
      case 'b':
        result += '\b';
        break;
      case 'f':
        result += '\f';
        break;
      case '(':
      case ')':
      case '\\':
        result += next;
        break;
      case '\r':
        if (inner[index + 1] === '\n') index += 1;
        break;
      case '\n':
        break;
      default:
        if (/[0-7]/.test(next)) {
          let octal = next;
          for (let extra = 0; extra < 2; extra += 1) {
            const digit = inner[index + 1];
            if (digit && /[0-7]/.test(digit)) {
              octal += digit;
              index += 1;
            } else {
              break;
            }
          }
          result += String.fromCharCode(Number.parseInt(octal, 8) & 0xff);
        } else {
          result += next;
        }
        break;
    }
  }
  return result;
}

function decodePdfHex(raw: string): string {
  const hex = raw.slice(1, -1).replace(/\s+/g, '');
  const bytes: number[] = [];
  for (let index = 0; index + 1 < hex.length; index += 2) {
    const value = Number.parseInt(hex.slice(index, index + 2), 16);
    if (Number.isNaN(value)) {
      continue;
    }
    bytes.push(value);
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let result = '';
    for (let index = 2; index + 1 < bytes.length; index += 2) {
      result += String.fromCharCode((bytes[index]! << 8) | bytes[index + 1]!);
    }
    return result;
  }
  return String.fromCharCode(...bytes);
}

function extractTextFromContentStream(content: string): string {
  if (!/\bBT\b/.test(content)) {
    return '';
  }
  const blocks = content.match(/BT[\s\S]*?ET/g) ?? [];
  const pieces: string[] = [];
  for (const block of blocks) {
    const tokens =
      block.match(
        /\((?:\\[\s\S]|[^\\)])*\)|<\s*[0-9A-Fa-f\s]+\s*>|\bT\*|\bTd\b|\bTD\b|\bTJ\b|\bTj\b|'/g,
      ) ?? [];
    let current = '';
    for (const token of tokens) {
      if (token.startsWith('(')) {
        current += decodePdfLiteral(token);
      } else if (token.startsWith('<')) {
        current += decodePdfHex(token);
      } else if (token === 'T*' || token === 'Td' || token === 'TD') {
        if (current.trim()) {
          pieces.push(current.trim());
          current = '';
        }
      }
    }
    if (current.trim()) {
      pieces.push(current.trim());
    }
  }
  return pieces.join('\n').trim();
}

function extractStreams(pdfText: string): string[] {
  const streams: string[] = [];
  let cursor = 0;
  for (;;) {
    const start = pdfText.indexOf('stream', cursor);
    if (start < 0) {
      break;
    }
    if (pdfText.slice(Math.max(0, start - 3), start) === 'end') {
      cursor = start + 6;
      continue;
    }
    const end = pdfText.indexOf('endstream', start + 6);
    if (end < 0) {
      break;
    }
    const headerWindow = pdfText.slice(Math.max(0, start - 600), start);
    const dictionaryStart = headerWindow.lastIndexOf('<<');
    const dictionary = dictionaryStart >= 0 ? headerWindow.slice(dictionaryStart) : headerWindow;
    const isFlate = /\/FlateDecode\b/.test(dictionary);

    let dataStart = start + 6;
    if (pdfText[dataStart] === '\r') dataStart += 1;
    if (pdfText[dataStart] === '\n') dataStart += 1;
    let raw = pdfText.slice(dataStart, end);
    if (raw.endsWith('\r\n')) {
      raw = raw.slice(0, -2);
    } else if (raw.endsWith('\n') || raw.endsWith('\r')) {
      raw = raw.slice(0, -1);
    }

    let content = '';
    if (isFlate) {
      try {
        content = bytesToLatin1(unzlibSync(latin1ToBytes(raw)));
      } catch {
        content = '';
      }
    } else {
      content = raw;
    }
    if (content) {
      streams.push(content);
    }
    cursor = end + 'endstream'.length;
  }
  return streams;
}

/**
 * Deterministic PDF text-layer parser. Returns null for non-PDF or clearly
 * corrupt bytes; encrypted PDFs stay usable but report no text layer.
 */
export function parsePdfBytes(bytes: Uint8Array): PdfTextSummary | null {
  if (!hasMagic(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return null;
  }
  const pdfText = bytesToLatin1(bytes);
  if (!pdfText.includes('%%EOF') && !pdfText.includes('endobj')) {
    return null;
  }

  let pageCount = (pdfText.match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;
  if (pageCount === 0) {
    const pagesBlock = pdfText.match(
      /\/Type\s*\/Pages[\s\S]{0,600}?\/Count\s+(\d+)/,
    );
    if (pagesBlock) {
      pageCount = Number(pagesBlock[1]);
    }
  }
  if (pageCount === 0) {
    if (/\/MediaBox\b/.test(pdfText)) {
      pageCount = 1;
    } else {
      return null;
    }
  }

  if (/\/Encrypt\s+\d+\s+\d+\s+R/.test(pdfText)) {
    return {
      format: 'pdf_text',
      pageCount,
      hasTextLayer: false,
      extractedText: '',
    };
  }

  const extractedParts = extractStreams(pdfText)
    .map(extractTextFromContentStream)
    .filter((part) => part.length > 0);
  const extractedText = extractedParts.join('\n').slice(0, MAX_EXTRACTED_TEXT).trim();

  return {
    format: 'pdf_text',
    pageCount,
    hasTextLayer: extractedText.length > 0,
    extractedText,
  };
}
