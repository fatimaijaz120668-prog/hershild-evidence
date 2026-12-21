import { File } from 'expo-file-system';

import type { ParserSummary } from '../../schemas/parsers';
import type { IntakeSourceType } from '../../schemas/intake';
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
