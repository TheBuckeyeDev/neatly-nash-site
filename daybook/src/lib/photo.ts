// Client photos stay on this phone, shrunk, with the camera's location and other metadata gone.
// They live beside the book, not inside it, so the book file stays small enough to back up.

const PHOTO_KEY = "neatly-nash-daybook-photos";
const MAX_KEPT = 20;
const MAX_CHARS = 400_000;

type Memory = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

type Kept = { id: string; url: string };

/**
 * Drops every APP1 to APP15 segment (EXIF, GPS, XMP, maker notes) and every comment from a JPEG.
 * The JFIF header and the picture itself stay. Anything that does not parse as a JPEG is refused.
 */
export function stripJpegMetadata(dataUrl: string): string | null {
  const match = dataUrl.match(/^data:image\/(?:jpeg|jpg);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match?.[1]) return null;
  let bytes: Uint8Array;
  try {
    bytes = fromBase64(match[1]);
  } catch {
    return null;
  }
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const kept: Uint8Array[] = [bytes.subarray(0, 2)];
  let at = 2;
  while (at < bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    if (marker === undefined) return null;
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    if (marker === 0xd9) {
      kept.push(bytes.subarray(at, at + 2));
      break;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      kept.push(bytes.subarray(at, at + 2));
      at += 2;
      continue;
    }
    const length = ((bytes[at + 2] ?? 0) << 8) | (bytes[at + 3] ?? 0);
    if (length < 2 || at + 2 + length > bytes.length) return null;
    const end = at + 2 + length;
    if (marker === 0xda) {
      kept.push(bytes.subarray(at));
      break;
    }
    const metadata = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!metadata) kept.push(bytes.subarray(at, end));
    at = end;
  }
  return `data:image/jpeg;base64,${toBase64(join(kept))}`;
}

export function openPhotos(memory: Memory = browserMemory()) {
  return {
    /** Keeps one shrunk JPEG. The oldest photos leave first when the phone's shelf is full. */
    keep(dataUrl: string): { id: string } | { error: string } {
      const clean = stripJpegMetadata(dataUrl);
      if (!clean) return { error: "That photo didn't load. Take it again." };
      if (clean.length > MAX_CHARS) return { error: "One photo is too large. Take it again from a step back." };
      const id = crypto.randomUUID();
      let kept = [...read(memory), { id, url: clean }].slice(-MAX_KEPT);
      while (kept.length > 0) {
        try {
          memory.setItem(PHOTO_KEY, JSON.stringify(kept));
          return { id };
        } catch {
          if (kept.length === 1) break;
          kept = kept.slice(Math.ceil((kept.length - 1) / 2));
        }
      }
      return { error: "This phone is out of room for photos." };
    },
    get(id: string): string | null {
      return read(memory).find((item) => item.id === id)?.url ?? null;
    },
    drop(ids: readonly string[]): void {
      const gone = new Set(ids);
      const kept = read(memory);
      const next = kept.filter((item) => !gone.has(item.id));
      if (next.length !== kept.length) memory.setItem(PHOTO_KEY, JSON.stringify(next));
    },
  };
}

function read(memory: Memory): Kept[] {
  const raw = memory.getItem(PHOTO_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is Kept =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof (item as Kept).id === "string" &&
          typeof (item as Kept).url === "string" &&
          (item as Kept).url.startsWith("data:image/jpeg;base64,"),
      )
      .slice(-MAX_KEPT);
  } catch {
    return [];
  }
}

function browserMemory(): Memory {
  if (typeof localStorage === "undefined") {
    const blank = new Map<string, string>();
    return {
      getItem: (key) => blank.get(key) ?? null,
      setItem: (key, value) => {
        blank.set(key, value);
      },
    };
  }
  return localStorage;
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function join(parts: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
