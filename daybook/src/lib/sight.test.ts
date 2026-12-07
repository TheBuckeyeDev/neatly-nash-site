import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readSight, samplePixels } from "./sight.ts";

function frame(width: number, height: number, paint: (x: number, y: number) => [number, number, number]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = paint(x, y);
      const i = (y * width + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  }
  return data;
}

describe("sight", () => {
  it("reads a flat photo as pretty neat", () => {
    const pixels = frame(64, 64, () => [210, 200, 186]);
    const seen = readSight([samplePixels(pixels, 64, 64)], false);
    assert.equal(seen.condition, "kept-up");
    assert.match(seen.understood, /^From the photo\./);
  });

  it("reads a cluttered photo as stuffed", () => {
    const pixels = frame(64, 64, (x, y) => [(x * 17 + y * 13) % 255, (x * 29) % 255, (y * 23 + 40) % 255]);
    const seen = readSight([samplePixels(pixels, 64, 64)], false);
    assert.equal(seen.condition, "packed");
    assert.match(seen.understood, /stuffed/);
  });

  it("treats several frames as one video", () => {
    const messy = frame(64, 64, (x, y) => [(x * 17 + y * 13) % 255, (x * 29) % 255, (y * 23 + 40) % 255]);
    const seen = readSight([samplePixels(messy, 64, 64), samplePixels(messy, 64, 64)], true);
    assert.equal(seen.condition, "packed");
    assert.match(seen.understood, /^From the video\./);
    assert.equal(seen.spaceId.length > 0, true);
  });

  it("names shelves as a pantry and hanging lines as a closet", () => {
    const shelves = frame(64, 64, (_x, y) => (Math.floor(y / 4) % 2 === 0 ? [176, 132, 84] : [236, 226, 206]));
    const hanging = frame(64, 64, (x, _y) => (Math.floor(x / 4) % 2 === 0 ? [48, 72, 110] : [214, 206, 190]));
    const pantry = readSight([samplePixels(shelves, 64, 64)], false);
    const closet = readSight([samplePixels(hanging, 64, 64)], false);
    assert.equal(pantry.spaceId, "pantry");
    assert.match(pantry.understood, /pantry/);
    assert.equal(closet.spaceId, "closet");
    assert.match(closet.understood, /closet/);
  });
});
