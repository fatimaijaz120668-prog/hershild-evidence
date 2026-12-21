import { unzipSync } from 'fflate';

import type { WhatsAppChatSummary } from '../../schemas/parsers';
import { decodeUtf8, hasMagic } from './bytes';

interface ParsedMessageLine {
  timestamp: string | null;
  sender: string;
}

const BRACKET_LINE =
  /^\[(\d{1,4}[\/.-]\d{1,2}[\/.-]\d{1,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APMapm]{2})?)\]\s+([^:]{1,80}):\s?(.*)$/;
const DASH_LINE =
  /^(\d{1,4}[\/.-]\d{1,2}[\/.-]\d{1,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APMapm]{2})?)\s+-\s+([^:]{1,80}):\s?(.*)$/;

function parseDateParts(datePart: string): { year: number; month: number; day: number } | null {
  const parts = datePart.split(/[\/.-]/).map((part) => Number(part));
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) {
    return null;
  }
  const [a, b, c] = parts as [number, number, number];
  let year: number;
  let month: number;
  let day: number;
  if (String(a).length === 4 || a > 31) {
    year = a;
    month = b;
    day = c;
  } else if (a > 12 && b <= 12) {
    day = a;
    month = b;
    year = c;
  } else if (b > 12 && a <= 12) {
    month = a;
    day = b;
    year = c;
  } else {
    // Default to day-first (common in Pakistan WhatsApp exports).
    day = a;
    month = b;
    year = c;
  }
  if (year < 100) {
    year += 2000;
  }
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function parseTimeParts(timePart: string): { hour: number; minute: number; second: number } | null {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s?([AaPp][Mm]))?$/.exec(timePart.trim());
  if (!match) {
    return null;
  }
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = match[3] ? Number(match[3]) : 0;
  const meridiem = match[4]?.toLowerCase();
  if (minute > 59 || second > 59) {
    return null;
  }
  if (meridiem) {
    if (hour < 1 || hour > 12) {
      return null;
    }
    if (meridiem === 'am') {
      hour = hour === 12 ? 0 : hour;
    } else {
      hour = hour === 12 ? 12 : hour + 12;
    }
  } else if (hour > 23) {
    return null;
  }
  return { hour, minute, second };
}

export function parseWhatsAppDate(datePart: string, timePart: string): string | null {
  const date = parseDateParts(datePart);
  const time = parseTimeParts(timePart);
  if (!date || !time) {
    return null;
  }
  const utc = new Date(
    Date.UTC(date.year, date.month - 1, date.day, time.hour, time.minute, time.second),
  );
  return Number.isNaN(utc.getTime()) ? null : utc.toISOString();
}

function parseMessageLine(line: string): ParsedMessageLine | null {
  const match = BRACKET_LINE.exec(line) ?? DASH_LINE.exec(line);
  if (!match) {
    return null;
  }
  const sender = match[3]!.trim();
  if (!sender) {
    return null;
  }
  return {
    timestamp: parseWhatsAppDate(match[1]!, match[2]!),
    sender,
  };
}

/**
 * Extracts deterministic facts from a WhatsApp `.txt` export. Returns null
 * when no recognizable message line exists (no guessed facts).
 */
export function parseWhatsAppExportText(text: string): WhatsAppChatSummary | null {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const senders: string[] = [];
  let messageCount = 0;
  let firstMessageAt: string | null = null;
  let lastMessageAt: string | null = null;

  for (const line of lines) {
    const parsed = parseMessageLine(line);
    if (!parsed) {
      continue;
    }
    messageCount += 1;
    if (!senders.includes(parsed.sender)) {
      senders.push(parsed.sender);
    }
    if (parsed.timestamp) {
      if (!firstMessageAt || parsed.timestamp < firstMessageAt) {
        firstMessageAt = parsed.timestamp;
      }
      if (!lastMessageAt || parsed.timestamp > lastMessageAt) {
        lastMessageAt = parsed.timestamp;
      }
    }
  }

  if (messageCount === 0) {
    return null;
  }
  return {
    format: 'whatsapp_txt',
    messageCount,
    senders,
    firstMessageAt,
    lastMessageAt,
  };
}

function isZipBytes(bytes: Uint8Array): boolean {
  return hasMagic(bytes, [0x50, 0x4b, 0x03, 0x04]) || hasMagic(bytes, [0x50, 0x4b, 0x05, 0x06]);
}

export function parseWhatsAppZipBytes(bytes: Uint8Array): WhatsAppChatSummary | null {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes);
  } catch {
    return null;
  }
  const txtNames = Object.keys(entries)
    .filter((name) => {
      const lower = name.toLowerCase();
      return (
        lower.endsWith('.txt') &&
        !lower.startsWith('__macosx/') &&
        !lower.split('/').some((part) => part.startsWith('.'))
      );
    })
    .sort((a, b) => a.localeCompare(b));
  for (const name of txtNames) {
    const parsed = parseWhatsAppExportText(decodeUtf8(entries[name]!));
    if (parsed) {
      return parsed;
    }
  }
  return null;
}

export function parseWhatsAppBytes(
  bytes: Uint8Array,
  options: { fileName?: string; mimeType?: string } = {},
): WhatsAppChatSummary | null {
  const lowerName = (options.fileName ?? '').toLowerCase();
  const mime = (options.mimeType ?? '').toLowerCase();
  const looksZip =
    isZipBytes(bytes) ||
    lowerName.endsWith('.zip') ||
    mime === 'application/zip' ||
    mime === 'application/x-zip-compressed';
  if (looksZip) {
    return parseWhatsAppZipBytes(bytes);
  }
  return parseWhatsAppExportText(decodeUtf8(bytes));
}
