// Camera metadata never leaves the phone. Location, the camera model, the time it was taken,
// and any comments are dropped from a JPEG, PNG, or WebP before it is uploaded. The server drops them again
// before a photo goes to the model, in case a phone sent one that wasn't cleaned.

const JPEG_SOI = 0xd8;
const JPEG_SOS = 0xda;
const JPEG_EOI = 0xd9;
const JPEG_APP0 = 0xe0;
const JPEG_APP14 = 0xee;
const JPEG_COM = 0xfe;

/** PNG chunks that carry text, EXIF, or a timestamp. Pixels and color stay. */
const PNG_DROPPED = new Set(["tEXt", "zTXt", "iTXt", "eXIf", "tIME"]);
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** A data URL with the camera metadata removed. A file it can't parse is returned unchanged. */
export function stripMetadata(dataUrl: string): string {
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,(.*)$/);
  if (!match) return dataUrl;
  const bytes = fromBase64(match[2]);
  const clean = match[1] === "image/png" ? stripPng(bytes) : match[1] === "image/webp" ? stripWebp(bytes) : stripJpeg(bytes);
  if (!clean) return dataUrl;
  return `data:${match[1]};base64,${toBase64(clean)}`;
}

/** True when a photo still carries EXIF, XMP, IPTC, comments, or PNG text. */
export function hasMetadata(dataUrl: string): boolean {
  return stripMetadata(dataUrl) !== dataUrl;
}

/**
 * Keeps APP0 (JFIF) and APP14 (Adobe color), drops APP1–APP13 and APP15 (EXIF with GPS, XMP,
 * ICC, IPTC, maker notes) and comments. Everything from the scan on is copied as it is.
 */
export function stripJpeg(bytes: Uint8Array): Uint8Array | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== JPEG_SOI) return null;
  const kept: Uint8Array[] = [bytes.subarray(0, 2)];
  let dropped = false;
  let at = 2;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    if (marker === JPEG_SOS || marker === JPEG_EOI) {
      kept.push(bytes.subarray(at));
      return dropped ? join(kept) : bytes;
    }
    const length = (bytes[at + 2] << 8) | bytes[at + 3];
    if (length < 2 || at + 2 + length > bytes.length) return null;
    const segment = bytes.subarray(at, at + 2 + length);
    const isApp = marker >= JPEG_APP0 && marker <= 0xef;
    if ((isApp && marker !== JPEG_APP0 && marker !== JPEG_APP14) || marker === JPEG_COM) dropped = true;
    else kept.push(segment);
    at += 2 + length;
  }
  return null;
}

export function stripPng(bytes: Uint8Array): Uint8Array | null {
  if (bytes.length < 8 || PNG_SIGNATURE.some((byte, index) => bytes[index] !== byte)) return null;
  const kept: Uint8Array[] = [bytes.subarray(0, 8)];
  let dropped = false;
  let at = 8;
  while (at + 12 <= bytes.length) {
    const length = ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
    const end = at + 12 + length;
    if (end > bytes.length) return null;
    const type = String.fromCharCode(bytes[at + 4], bytes[at + 5], bytes[at + 6], bytes[at + 7]);
    if (PNG_DROPPED.has(type)) dropped = true;
    else kept.push(bytes.subarray(at, end));
    at = end;
    if (type === "IEND") return dropped ? join(kept) : bytes;
  }
  return null;
}

/** Drops the EXIF and XMP chunks and clears their flags in the extended header. */
export function stripWebp(bytes: Uint8Array): Uint8Array | null {
  if (bytes.length < 12 || ascii(bytes, 0) !== "RIFF" || ascii(bytes, 8) !== "WEBP") return null;
  const kept: Uint8Array[] = [];
  let dropped = false;
  let at = 12;
  while (at + 8 <= bytes.length) {
    const type = ascii(bytes, at);
    const length = (bytes[at + 4] | (bytes[at + 5] << 8) | (bytes[at + 6] << 16) | (bytes[at + 7] << 24)) >>> 0;
    const end = at + 8 + length + (length % 2);
    if (at + 8 + length > bytes.length) return null;
    if (type === "EXIF" || type === "XMP ") {
      dropped = true;
    } else if (type === "VP8X" && length >= 1) {
      const chunk = bytes.slice(at, Math.min(end, bytes.length));
      chunk[8] &= ~0x0c;
      kept.push(chunk);
    } else {
      kept.push(bytes.subarray(at, Math.min(end, bytes.length)));
    }
    at = end;
  }
  if (!dropped) return bytes;
  const body = join(kept);
  const out = new Uint8Array(12 + body.length);
  out.set(bytes.subarray(0, 12));
  const size = 4 + body.length;
  out[4] = size & 0xff;
  out[5] = (size >> 8) & 0xff;
  out[6] = (size >> 16) & 0xff;
  out[7] = (size >> 24) & 0xff;
  out.set(body, 12);
  return out;
}

function ascii(bytes: Uint8Array, at: number): string {
  return String.fromCharCode(bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3]);
}

function join(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let at = 0; at < bytes.length; at += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  }
  return btoa(binary);
}
