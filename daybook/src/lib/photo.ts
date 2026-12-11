// Photos are shrunk on this phone, with the camera's location and other metadata gone. They leave only when she shares the book or asks for a reading.
// They live beside the book, not inside it, so the book file stays small enough to back up.

import { stripMetadata } from "./metadata";

const PHOTO_KEY = "neatly-nash-daybook-photos";
const MAX_KEPT = 20;
const MAX_CHARS = 400_000;

type Memory = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

type Kept = { id: string; url: string };

export function openPhotos(memory: Memory = browserMemory()) {
  return {
    /** Keeps one shrunk JPEG. The oldest photos leave first when the phone's shelf is full. */
    keep(dataUrl: string): { id: string } | { error: string } {
      if (!dataUrl.startsWith("data:image/jpeg;base64,")) return { error: "That photo didn't load. Take it again." };
      const clean = stripMetadata(dataUrl);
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
    /** Keeps a known photo, such as the sample intake shot, without minting a new id. */
    seed(id: string, dataUrl: string): void {
      if (!/^[0-9a-f-]{36}$/i.test(id) || !dataUrl.startsWith("data:image/jpeg;base64,")) return;
      const clean = stripMetadata(dataUrl);
      if (!clean.startsWith("data:image/jpeg;base64,") || clean.length > MAX_CHARS) return;
      const kept = read(memory);
      if (kept.some((item) => item.id === id)) return;
      try {
        memory.setItem(PHOTO_KEY, JSON.stringify([...kept, { id, url: clean }].slice(-MAX_KEPT)));
      } catch {
        /* The phone is full. The rows still work without the thumbnail. */
      }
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
