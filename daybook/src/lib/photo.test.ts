import assert from "node:assert/strict";
import test from "node:test";
import { stripMetadata } from "./metadata.ts";
import { openPhotos } from "./photo.ts";

function memory(limit = Infinity) {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (value.length > limit) throw new Error("QuotaExceededError");
      saved.set(key, value);
    },
    removeItem: (key: string) => {
      saved.delete(key);
    },
  };
}

function segment(marker: number, body: number[]): number[] {
  const length = body.length + 2;
  return [0xff, marker, length >> 8, length & 0xff, ...body];
}

const ascii = (value: string) => Array.from(value, (letter) => letter.charCodeAt(0));

/** A JPEG as a phone camera writes it: JFIF, then EXIF with GPS, XMP, a comment, then the picture. */
function cameraJpeg(): number[] {
  return [
    0xff, 0xd8,
    ...segment(0xe0, [...ascii("JFIF"), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]),
    ...segment(0xe1, [...ascii("Exif"), 0, 0, ...ascii("GPSLatitude 36.0331 N GPSLongitude 86.7828 W")]),
    ...segment(0xe1, ascii("http://ns.adobe.com/xap/1.0/ 1st Ave Brentwood")),
    ...segment(0xfe, ascii("Shot at 123 Maple Ln")),
    ...segment(0xdb, [0, ...new Array(64).fill(1)]),
    ...segment(0xc0, [8, 0, 1, 0, 1, 1, 1, 0x11, 0]),
    ...segment(0xda, [1, 1, 0, 0, 0x3f, 0]),
    0x12, 0x34, 0xff, 0x00, 0x56,
    0xff, 0xd9,
  ];
}

function dataUrl(bytes: number[]): string {
  return `data:image/jpeg;base64,${Buffer.from(bytes).toString("base64")}`;
}

function decoded(url: string): string {
  return Buffer.from(url.split(",")[1] ?? "", "base64").toString("latin1");
}

test("anything that is not a JPEG data URL is refused", () => {
  const photos = openPhotos(memory());
  assert.deepEqual(photos.keep("data:image/png;base64,iVBORw0KGgo="), { error: "That photo didn't load. Take it again." });
  assert.deepEqual(photos.keep("https://example.com/pantry.jpg"), { error: "That photo didn't load. Take it again." });
});

test("kept photos stay on the phone with their metadata gone, and can be dropped", () => {
  const shelf = memory();
  const photos = openPhotos(shelf);
  const kept = photos.keep(dataUrl(cameraJpeg()));
  assert.equal("id" in kept, true);
  if (!("id" in kept)) return;
  const url = photos.get(kept.id);
  assert.ok(url);
  const text = decoded(url);
  for (const gone of ["GPS", "Exif", "Brentwood", "Maple"]) assert.equal(text.includes(gone), false);
  assert.equal(text.includes("JFIF"), true);
  assert.equal(text.endsWith("\x12\x34\xff\x00\x56\xff\xd9"), true);
  photos.drop([kept.id]);
  assert.equal(photos.get(kept.id), null);
});

test("clearing photos empties the shelf beside the book", () => {
  const photos = openPhotos(memory());
  const kept = photos.keep(dataUrl(cameraJpeg()));
  assert.equal("id" in kept, true);
  if (!("id" in kept)) return;
  photos.clear();
  assert.equal(photos.get(kept.id), null);
});

test("only twenty photos are kept, and the oldest leave first", () => {
  const photos = openPhotos(memory());
  const ids: string[] = [];
  for (let i = 0; i < 22; i += 1) {
    const kept = photos.keep(dataUrl(cameraJpeg()));
    if ("id" in kept) ids.push(kept.id);
  }
  assert.equal(ids.length, 22);
  assert.equal(photos.get(ids[0] ?? ""), null);
  assert.equal(photos.get(ids[1] ?? ""), null);
  assert.ok(photos.get(ids[2] ?? ""));
  assert.ok(photos.get(ids[21] ?? ""));
});

test("a full phone makes room by letting the oldest photos go", () => {
  const one = stripMetadata(dataUrl(cameraJpeg()));
  const photos = openPhotos(memory((one.length + 60) * 3));
  const ids: string[] = [];
  for (let i = 0; i < 5; i += 1) {
    const kept = photos.keep(dataUrl(cameraJpeg()));
    assert.equal("id" in kept, true);
    if ("id" in kept) ids.push(kept.id);
  }
  assert.ok(photos.get(ids[4] ?? ""));
  assert.equal(photos.get(ids[0] ?? ""), null);
});
