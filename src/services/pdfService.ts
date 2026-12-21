import { File } from 'expo-file-system';

import type { Language } from '../schemas/consent';
import { base64ToBytes } from './base64';
import { buildMinimalPdf, isPdfBytes } from './pdfMinimal';
import {
  buildCasePdfDocuments,
  type PdfDocumentName,
  type PdfEvidenceItem,
  type PdfTemplateInput,
} from './pdfTemplates';
import type { CaseRecord } from '../schemas/case';
import type { TimelineEvent } from '../schemas/timeline';

export interface RenderedPdf {
  name: PdfDocumentName;
  title: string;
  bytes: Uint8Array;
  renderer: 'html' | 'fallback';
}

export interface PdfServiceDeps {
  renderHtml?: (html: string) => Promise<Uint8Array>;
  loadFontBase64?: () => Promise<string | null>;
}

/** Uses Android WebView printing; returns PDF bytes from expo-print. */
async function defaultRenderHtml(html: string): Promise<Uint8Array> {
  const Print = await import('expo-print');
  const result = await Print.printToFileAsync({
    html,
    base64: true,
    width: 595,
    height: 842,
  });
  if (result.base64) {
    return base64ToBytes(result.base64);
  }
  const file = new File(result.uri);
  return file.bytes();
}

/**
 * Loads the bundled open-license Noto Nastaliq Urdu font as base64 so it can
 * be embedded in Urdu PDFs. Returns null when the asset cannot be read.
 */
export async function loadUrduFontBase64(): Promise<string | null> {
  try {
    const { Asset } = await import('expo-asset');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const asset = Asset.fromModule(require('../../assets/fonts/NotoNastaliqUrdu.ttf') as number);
    await asset.downloadAsync();
    if (!asset.localUri) {
      return null;
    }
    return await new File(asset.localUri).base64();
  } catch {
    return null;
  }
}

export interface RenderPdfInput {
  caseRecord: CaseRecord;
  events: TimelineEvent[];
  evidence: PdfEvidenceItem[];
  generatedAt: string;
  language: Language;
}

/**
 * Renders the four case PDFs. Uses the native HTML renderer when available and
 * falls back to a pure-JS text PDF if printing fails, so export never crashes.
 */
export async function renderCasePdfDocuments(
  input: RenderPdfInput,
  deps: PdfServiceDeps = {},
): Promise<RenderedPdf[]> {
  let fontBase64: string | null = null;
  if (input.language === 'ur') {
    try {
      fontBase64 = await (deps.loadFontBase64 ?? loadUrduFontBase64)();
    } catch {
      fontBase64 = null;
    }
  }
  const templateInput: PdfTemplateInput = {
    ...input,
    fontBase64,
  };
  const specs = buildCasePdfDocuments(templateInput);
  const renderHtml = deps.renderHtml ?? defaultRenderHtml;
  const rendered: RenderedPdf[] = [];
  for (const spec of specs) {
    let bytes: Uint8Array | null = null;
    let renderer: RenderedPdf['renderer'] = 'html';
    try {
      const candidate = await renderHtml(spec.html);
      if (isPdfBytes(candidate)) {
        bytes = candidate;
      }
    } catch {
      bytes = null;
    }
    if (!bytes) {
      bytes = buildMinimalPdf(spec.fallbackTitle, spec.fallbackText);
      renderer = 'fallback';
    }
    rendered.push({
      name: spec.name,
      title: spec.title,
      bytes,
      renderer,
    });
  }
  return rendered;
}
