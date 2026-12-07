import assert from "node:assert/strict";
import test from "node:test";
import { hasMetadata, stripJpeg, stripMetadata, stripPng, stripWebp } from "./metadata.ts";

function segment(marker: number, body: number[]): number[] {
  const length = body.length + 2;
  return [0xff, marker, length >> 8, length & 0xff, ...body];
}

function text(value: string): number[] {
  return [...value].map((char) => char.charCodeAt(0));
}

const SCAN = [0xff, 0xda, 0x00, 0x04, 0x01, 0x02, 0x11, 0x22, 0x33, 0xff, 0xd9];
const JFIF = segment(0xe0, text("JFIF\0"));
const EXIF = segment(0xe1, text("Exif\0\0GPSLatitude 36.0331 GPSLongitude -86.7828 iPhone 15"));
const XMP = segment(0xe1, text("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>"));
const ICC = segment(0xe2, text("ICC_PROFILE\0"));
const ADOBE = segment(0xee, text("Adobe"));
const COMMENT = segment(0xfe, text("123 Maple Street"));
const TABLE = segment(0xdb, [0x00, 0x01, 0x02]);

function jpeg(...parts: number[][]): Uint8Array {
  return Uint8Array.from([0xff, 0xd8, ...parts.flat(), ...SCAN]);
}

function dataUrl(type: string, bytes: Uint8Array): string {
  return `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
}

function contains(bytes: Uint8Array, needle: string): boolean {
  return Buffer.from(bytes).includes(Buffer.from(needle, "latin1"));
}

test("a phone jpeg loses its location, camera, and comments, and keeps the picture", () => {
  const dirty = jpeg(JFIF, EXIF, XMP, ICC, COMMENT, ADOBE, TABLE);
  const clean = stripJpeg(dirty);
  assert.ok(clean);
  assert.deepEqual([...clean], [0xff, 0xd8, ...JFIF, ...ADOBE, ...TABLE, ...SCAN]);
  for (const word of ["GPSLatitude", "iPhone", "xmpmeta", "ICC_PROFILE", "Maple"]) assert.equal(contains(clean, word), false, word);
});

test("a data url comes back stripped, and a clean photo comes back as it was", () => {
  const dirty = dataUrl("image/jpeg", jpeg(JFIF, EXIF, TABLE));
  assert.equal(hasMetadata(dirty), true);
  const clean = stripMetadata(dirty);
  assert.match(clean, /^data:image\/jpeg;base64,/);
  assert.equal(contains(Buffer.from(clean.split(",")[1], "base64"), "GPSLatitude"), false);
  assert.equal(hasMetadata(clean), false);
  assert.equal(stripMetadata(clean), clean);
});

test("a file it can't read is left alone rather than broken", () => {
  assert.equal(stripJpeg(Uint8Array.from([0x00, 0x01, 0x02, 0x03])), null);
  assert.equal(stripJpeg(Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0x40, 0x00])), null);
  assert.equal(stripMetadata("data:image/gif;base64,R0lGOD"), "data:image/gif;base64,R0lGOD");
});

function pngChunk(type: string, data: number[]): number[] {
  const length = data.length;
  return [length >>> 24, (length >> 16) & 0xff, (length >> 8) & 0xff, length & 0xff, ...text(type), ...data, 0, 0, 0, 0];
}

test("a png loses its text, exif, and time chunks", () => {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const header = pngChunk("IHDR", Array(13).fill(1));
  const pixels = pngChunk("IDAT", [9, 9, 9]);
  const end = pngChunk("IEND", []);
  const dirty = Uint8Array.from([
    ...signature,
    ...header,
    ...pngChunk("eXIf", text("GPSLatitude")),
    ...pngChunk("tEXt", text("Comment\u0000123 Maple Street")),
    ...pngChunk("tIME", [7, 234, 12, 7, 12, 0, 0]),
    ...pixels,
    ...end,
  ]);
  const clean = stripPng(dirty);
  assert.ok(clean);
  assert.deepEqual([...clean], [...signature, ...header, ...pixels, ...end]);
});

function riffChunk(type: string, data: number[]): number[] {
  const padded = data.length % 2 ? [...data, 0] : data;
  return [...text(type), data.length & 0xff, (data.length >> 8) & 0xff, 0, 0, ...padded];
}

test("a webp loses its exif and xmp chunks and the flags that point to them", () => {
  const vp8x = riffChunk("VP8X", [0x0c, 0, 0, 0, 9, 0, 0, 9, 0, 0]);
  const image = riffChunk("VP8 ", [1, 2, 3, 4]);
  const body = [...text("WEBP"), ...vp8x, ...image, ...riffChunk("EXIF", text("GPSLatitude")), ...riffChunk("XMP ", text("<x/>"))];
  const size = body.length;
  const dirty = Uint8Array.from([...text("RIFF"), size & 0xff, (size >> 8) & 0xff, 0, 0, ...body]);
  const clean = stripWebp(dirty);
  assert.ok(clean);
  assert.equal(contains(clean, "GPSLatitude"), false);
  assert.equal(contains(clean, "<x/>"), false);
  assert.equal(clean[20], 0x00);
  assert.equal(clean[4] | (clean[5] << 8), clean.length - 8);
  assert.deepEqual([...clean.subarray(clean.length - image.length)], image);
});
