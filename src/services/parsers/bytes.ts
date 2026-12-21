export function decodeUtf8(bytes: Uint8Array): string {
  let result = '';
  let index = 0;
  while (index < bytes.length) {
    const first = bytes[index]!;
    if (first < 0x80) {
      result += String.fromCharCode(first);
      index += 1;
      continue;
    }
    let codePoint = 0xfffd;
    let length = 1;
    if (first >= 0xc2 && first <= 0xdf && index + 1 < bytes.length) {
      const second = bytes[index + 1]!;
      if ((second & 0xc0) === 0x80) {
        codePoint = ((first & 0x1f) << 6) | (second & 0x3f);
        length = 2;
      }
    } else if (first >= 0xe0 && first <= 0xef && index + 2 < bytes.length) {
      const second = bytes[index + 1]!;
      const third = bytes[index + 2]!;
      if ((second & 0xc0) === 0x80 && (third & 0xc0) === 0x80) {
        const candidate = ((first & 0x0f) << 12) | ((second & 0x3f) << 6) | (third & 0x3f);
        if (candidate >= 0x800 && !(candidate >= 0xd800 && candidate <= 0xdfff)) {
          codePoint = candidate;
          length = 3;
        }
      }
    } else if (first >= 0xf0 && first <= 0xf4 && index + 3 < bytes.length) {
      const second = bytes[index + 1]!;
      const third = bytes[index + 2]!;
      const fourth = bytes[index + 3]!;
      if (
        (second & 0xc0) === 0x80 &&
        (third & 0xc0) === 0x80 &&
        (fourth & 0xc0) === 0x80
      ) {
        const candidate =
          ((first & 0x07) << 18) |
          ((second & 0x3f) << 12) |
          ((third & 0x3f) << 6) |
          (fourth & 0x3f);
        if (candidate >= 0x10000 && candidate <= 0x10ffff) {
          codePoint = candidate;
          length = 4;
        }
      }
    }
    result += String.fromCodePoint(codePoint);
    index += length;
  }
  return result;
}

export function encodeUtf8(text: string): Uint8Array {
  const bytes: number[] = [];
  for (const char of Array.from(text)) {
    let codePoint = char.codePointAt(0) ?? 0;
    if (codePoint < 0x80) {
      bytes.push(codePoint);
    } else if (codePoint < 0x800) {
      bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
    } else if (codePoint < 0x10000) {
      bytes.push(
        0xe0 | (codePoint >> 12),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    } else {
      bytes.push(
        0xf0 | (codePoint >> 18),
        0x80 | ((codePoint >> 12) & 0x3f),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    }
  }
  return Uint8Array.from(bytes);
}

export function bytesToLatin1(bytes: Uint8Array): string {
  let result = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    result += String.fromCharCode(...chunk);
  }
  return result;
}

export function latin1ToBytes(text: string): Uint8Array {
  const bytes = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index += 1) {
    bytes[index] = text.charCodeAt(index) & 0xff;
  }
  return bytes;
}

export function readUint16BE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset]! << 8) | bytes[offset + 1]!;
}

export function readUint16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset]! | (bytes[offset + 1]! << 8);
}

export function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset]! << 24) |
      (bytes[offset + 1]! << 16) |
      (bytes[offset + 2]! << 8) |
      bytes[offset + 3]!) >>>
    0
  );
}

export function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset]! |
      (bytes[offset + 1]! << 8) |
      (bytes[offset + 2]! << 16) |
      (bytes[offset + 3]! << 24)) >>>
    0
  );
}

export function hasMagic(bytes: Uint8Array, magic: number[], offset = 0): boolean {
  if (bytes.length < offset + magic.length) {
    return false;
  }
  for (let index = 0; index < magic.length; index += 1) {
    if (bytes[offset + index] !== magic[index]) {
      return false;
    }
  }
  return true;
}
