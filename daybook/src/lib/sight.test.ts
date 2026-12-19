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
    assert.equal(seen.spaceId, null);
    assert.match(seen.understood, /not sure which room/);
  });

  it("does not name a cluttered photo that is not shelves or clothes", () => {
    const pixels = frame(64, 64, (x, y) => {
      const on = ((x * 3) ^ (y * 5) ^ (x * y)) % 7 < 3;
      return on ? [90, 70, 50] : [200, 180, 150];
    });
    const seen = readSight([samplePixels(pixels, 64, 64)], false);
    assert.equal(seen.spaceId, null);
    assert.match(seen.understood, /not sure which room/);
    assert.doesNotMatch(seen.understood, /kitchen|playroom|garage|pantry|closet/);
  });

  it("treats several frames as one video", () => {
    const messy = frame(64, 64, (x, y) => {
      const on = ((x * 3) ^ (y * 5) ^ (x * y)) % 7 < 3;
      return on ? [90, 70, 50] : [200, 180, 150];
    });
    const seen = readSight([samplePixels(messy, 64, 64), samplePixels(messy, 64, 64)], true);
    assert.equal(seen.spaceId, null);
    assert.match(seen.understood, /^From the video\./);
    assert.match(seen.understood, /not sure which room/);
  });

  it("names one room when the frames are a pantry and a closet", () => {
    const shelves = frame(64, 64, (_x, y) => (Math.floor(y / 4) % 2 === 0 ? [176, 132, 84] : [236, 226, 206]));
    const hanging = frame(64, 64, (x, _y) => (Math.floor(x / 4) % 2 === 0 ? [48, 72, 110] : [214, 206, 190]));
    const seen = readSight([samplePixels(shelves, 64, 64), samplePixels(hanging, 64, 64)], false);
    const named = ["pantry", "closet"].filter((room) => seen.understood.includes(room));
    assert.ok(named.length <= 1);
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
