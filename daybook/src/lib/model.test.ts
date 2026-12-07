import assert from "node:assert/strict";
import test from "node:test";
import { parsePhotos, pictureCue } from "./model.ts";

const jpeg = `data:image/jpeg;base64,${"A".repeat(40)}`;

test("a jpeg data url is accepted", () => {
  const parsed = parsePhotos([jpeg]);
  assert.ok(!("error" in parsed));
  if ("error" in parsed) return;
  assert.equal(parsed.images.length, 1);
});

test("a photo that is not an image is refused", () => {
  const parsed = parsePhotos(["https://example.com/room.jpg"]);
  assert.equal("error" in parsed, true);
});

test("more than four photos is refused", () => {
  const parsed = parsePhotos([jpeg, jpeg, jpeg, jpeg, jpeg]);
  assert.equal("error" in parsed, true);
});

test("a video is one room seen four times, and a photo is the room itself", () => {
  assert.match(pictureCue(true), /one video of a single space/);
  assert.match(pictureCue(false), /The photos are the space/);
});

test("no photos is an empty list", () => {
  const parsed = parsePhotos(undefined);
  assert.deepEqual(parsed, { images: [] });
});
