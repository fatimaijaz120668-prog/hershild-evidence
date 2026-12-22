import { File } from 'expo-file-system';
import { unzipSync } from 'fflate';

import type { ParserSummary } from '../../schemas/parsers';
import type { IntakeSourceType } from '../../schemas/intake';
import { decodeUtf8, hasMagic } from './bytes';
import { parseImageMetadataBytes } from './imageMetadataParser';
import { parsePdfBytes } from './pdfParser';
import { parseWhatsAppBytes } from './whatsappParser';

export type ParserFileReader = (uri: string) => Promise<Uint8Array>;

export const defaultParserFileReader: ParserFileReader = async (uri) => {
  const file = new File(uri);
  if (!file.exists) {
    throw new Error('Private copy is missing or unreadable');
  }
  return file.bytes();
};

export interface ParseArtifactInput {
  bytes: Uint8Array;
  sourceType: IntakeSourceType;
  fileName: string;
  mimeType: string;
}

/**
 * Dispatches to the deterministic parser for the artifact source type.
 * Unknown/unrecognized content returns null and never throws.
 */
export function parseArtifactBytes(input: ParseArtifactInput): ParserSummary | null {
  try {
    switch (input.sourceType) {
      case 'chat_export':
        return parseWhatsAppBytes(input.bytes, {
          fileName: input.fileName,
          mimeType: input.mimeType,
        });
      case 'document':
        return parsePdfBytes(input.bytes);
      case 'screenshot_photo':
        return parseImageMetadataBytes(input.bytes, input.mimeType);
      default:
        return null;
    }
  } catch {
    return null;
  }
}

/** Extracts on-device searchable text from parsed PDF or chat export bytes. */
export function extractSearchableText(input: ParseArtifactInput): string {
  try {
    if (input.sourceType === 'document') {
      const summary = parsePdfBytes(input.bytes);
      return summary?.format === 'pdf_text' ? summary.extractedText.slice(0, 10_000) : '';
    }
    if (input.sourceType === 'chat_export') {
      const looksZip =
        hasMagic(input.bytes, [0x50, 0x4b, 0x03, 0x04]) ||
        input.fileName.toLowerCase().endsWith('.zip') ||
        input.mimeType === 'application/zip' ||
        input.mimeType === 'application/x-zip-compressed';
      if (looksZip) {
        let entries: Record<string, Uint8Array>;
        try {
          entries = unzipSync(input.bytes);
        } catch {
          return '';
        }
        const txtName = Object.keys(entries)
          .filter((name) => name.toLowerCase().endsWith('.txt') && !name.startsWith('__MACOSX/'))
          .sort((a, b) => a.localeCompare(b))[0];
        return txtName ? decodeUtf8(entries[txtName]!).slice(0, 10_000) : '';
      }
      return decodeUtf8(input.bytes).slice(0, 10_000);
    }
    return '';
  } catch {
    return '';
  }
}

export async function parseArtifactPrivateCopy(
  input: {
    uri: string;
    sourceType: IntakeSourceType;
    fileName: string;
    mimeType: string;
  },
  reader: ParserFileReader = defaultParserFileReader,
): Promise<ParserSummary | null> {
  try {
    const bytes = await reader(input.uri);
    return parseArtifactBytes({
      bytes,
      sourceType: input.sourceType,
      fileName: input.fileName,
      mimeType: input.mimeType,
    });
  } catch {
    return null;
  }
}
