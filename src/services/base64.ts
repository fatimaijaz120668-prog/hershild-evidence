const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function bytesToBase64(bytes: Uint8Array): string {
  let output = '';
  let index = 0;
  while (index < bytes.length) {
    const first = bytes[index] ?? 0;
    const second = index + 1 < bytes.length ? (bytes[index + 1] ?? 0) : NaN;
    const third = index + 2 < bytes.length ? (bytes[index + 2] ?? 0) : NaN;
    const hasSecond = !Number.isNaN(second);
    const hasThird = !Number.isNaN(third);
    output += ALPHABET[first >> 2] ?? '';
    output += ALPHABET[((first & 3) << 4) | (hasSecond ? second >> 4 : 0)] ?? '';
    output += hasSecond
      ? ALPHABET[((second & 15) << 2) | (hasThird ? third >> 6 : 0)] ?? ''
      : '=';
    output += hasThird ? ALPHABET[third & 63] ?? '' : '=';
    index += 3;
  }
  return output;
}

export function base64ToBytes(value: string): Uint8Array {
  const cleaned = value.replace(/\s+/g, '');
  const output: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const character of cleaned) {
    if (character === '=') {
      break;
    }
    const index = ALPHABET.indexOf(character);
    if (index < 0) {
      continue;
    }
    buffer = (buffer << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output.push((buffer >> bits) & 0xff);
    }
  }
  return Uint8Array.from(output);
}

export function stringToBase64(value: string): string {
  return bytesToBase64(new TextEncoder().encode(value));
}

export function base64ToString(value: string): string {
  return new TextDecoder().decode(base64ToBytes(value));
}
