/**
 * Dependency-free fallback PDF writer. It produces a valid PDF 1.4 file with
 * plain Helvetica text for environments where the native HTML-to-PDF printer
 * is unavailable (tests, Expo Go). The primary renderer on Android is
 * expo-print, which also shapes Urdu text with the embedded Noto Nastaliq font.
 */

function sanitizePdfText(value: string): string {
  return value
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[^\x20-\x7e]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLines(text: string, maxChars = 92): string[] {
  const result: string[] = [];
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trimEnd();
    if (line.length <= maxChars) {
      result.push(line);
      continue;
    }
    let rest = line;
    while (rest.length > maxChars) {
      let cut = rest.lastIndexOf(' ', maxChars);
      if (cut <= 0) {
        cut = maxChars;
      }
      result.push(rest.slice(0, cut));
      rest = rest.slice(cut).trimStart();
    }
    result.push(rest);
  }
  return result;
}

export function buildMinimalPdf(title: string, body: string): Uint8Array {
  const lines = [title, '', ...wrapLines(body)].slice(0, 2000);
  const linesPerPage = 48;
  const pages: string[][] = [];
  for (let index = 0; index < lines.length; index += linesPerPage) {
    pages.push(lines.slice(index, index + linesPerPage));
  }
  if (pages.length === 0) {
    pages.push(['']);
  }

  const objectBodies: string[] = [];
  const pageObjectIds: number[] = [];
  const fontObjectId = 3;
  const firstPageObjectId = 4;

  pages.forEach((_, index) => {
    pageObjectIds.push(firstPageObjectId + index * 2);
  });

  objectBodies[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objectBodies[2] = `<< /Type /Pages /Kids [${pageObjectIds
    .map((id) => `${id} 0 R`)
    .join(' ')}] /Count ${pages.length} >>`;
  objectBodies[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';

  pages.forEach((pageLines, index) => {
    const pageId = pageObjectIds[index] ?? 0;
    const contentId = pageId + 1;
    const streamLines = pageLines
      .map((line) => `(${sanitizePdfText(line)}) Tj T*`)
      .join('\n');
    const stream = `BT\n/F1 11 Tf\n14 TL\n50 780 Td\n${streamLines}\nET`;
    objectBodies[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] ` +
      `/Resources << /Font << /F1 ${fontObjectId} 0 R >> >> /Contents ${contentId} 0 R >>`;
    objectBodies[contentId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });

  let maxObjectId = 0;
  for (let id = 1; id < objectBodies.length; id += 1) {
    if (objectBodies[id]) {
      maxObjectId = id;
    }
  }
  let pdf = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const offsets: number[] = [];
  for (let id = 1; id <= maxObjectId; id += 1) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objectBodies[id] ?? '<< >>'}\nendobj\n`;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${maxObjectId + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= maxObjectId; id += 1) {
    pdf += `${String(offsets[id] ?? 0).padStart(10, '0')} 00000 n \n`;
  }
  pdf +=
    `trailer\n<< /Size ${maxObjectId + 1} /Root 1 0 R >>\n` +
    `startxref\n${xrefStart}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let index = 0; index < pdf.length; index += 1) {
    bytes[index] = pdf.charCodeAt(index) & 0xff;
  }
  return bytes;
}

export function isPdfBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

/** Counts page objects in simple PDFs (used by tests and smoke checks). */
export function countPdfPages(bytes: Uint8Array): number {
  let text = '';
  for (let index = 0; index < bytes.length; index += 1) {
    text += String.fromCharCode(bytes[index] ?? 0);
  }
  const matches = text.match(/\/Type\s*\/Page\b/g);
  return matches ? matches.length : 0;
}
