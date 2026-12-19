// On-device read of a photo or of the frames taken from a video.
// It only judges how full the room looks. The dollar price still comes from her rates.

import type { ConditionId, SpaceId } from "./pricing";

export type SightSample = { edges: number; spread: number; horizontal: number; vertical: number; mean: number };

/** Edge density and brightness spread of one frame. A flat frame scores near zero. */
export function samplePixels(rgba: Uint8ClampedArray, width: number, height: number): SightSample {
  if (width < 2 || height < 2 || rgba.length < width * height * 4) {
    return { edges: 0, spread: 0, horizontal: 0, vertical: 0, mean: 0 };
  }
  const step = Math.max(1, Math.floor(Math.min(width, height) / 48));
  let count = 0;
  let edgeSum = 0;
  let horizontal = 0;
  let vertical = 0;
  let mean = 0;
  let meanSq = 0;
  for (let y = 0; y < height - step; y += step) {
    for (let x = 0; x < width - step; x += step) {
      const here = lum(rgba, (y * width + x) * 4);
      const right = lum(rgba, (y * width + x + step) * 4);
      const down = lum(rgba, ((y + step) * width + x) * 4);
      const across = Math.abs(here - right);
      const below = Math.abs(here - down);
      vertical += across;
      horizontal += below;
      edgeSum += across + below;
      mean += here;
      meanSq += here * here;
      count += 1;
    }
  }
  if (count === 0) return { edges: 0, spread: 0, horizontal: 0, vertical: 0, mean: 0 };
  const avg = mean / count;
  return {
    edges: edgeSum / count,
    spread: Math.sqrt(Math.max(0, meanSq / count - avg * avg)),
    horizontal: horizontal / count,
    vertical: vertical / count,
    mean: avg,
  };
}

/**
 * How full the room looks, from one photo or from several moments of one video.
 * A photo names one room. Rooms she adds later come from her taps, not from this read.
 */
const ROOM_NAME: Record<SpaceId, string> = {
  pantry: "pantry",
  closet: "closet",
  "kids-closet": "kids' closet",
  playroom: "playroom",
  kitchen: "kitchen",
  garage: "garage",
  mudroom: "mudroom",
  office: "office",
  other: "room",
  "drop-zone": "drop zone",
  laundry: "laundry",
  linen: "linen closet",
  bedroom: "bedroom",
  lunch: "lunch station",
};

export function readSight(
  samples: readonly SightSample[],
  fromVideo: boolean,
): { condition: ConditionId; spaceId: SpaceId | null; understood: string } {
  const usable = samples.filter((sample) => sample.edges > 0 || sample.spread > 0);
  const list = usable.length > 0 ? usable : samples;
  const edges = average(list.map((sample) => sample.edges));
  const spread = average(list.map((sample) => sample.spread));
  const horizontal = average(list.map((sample) => sample.horizontal));
  const vertical = average(list.map((sample) => sample.vertical));
  const busy = edges * 0.65 + spread * 0.35;
  const condition: ConditionId = busy < 8 ? "kept-up" : busy < 20 ? "typical" : busy < 36 ? "no-system" : "packed";
  const spaceId = roomFrom(horizontal, vertical);
  const source = fromVideo ? "From the video" : "From the photo";
  if (!spaceId) {
    return {
      condition,
      spaceId: null,
      understood: `${source}. I'm not sure which room this is. Tap the room.`,
    };
  }
  const look = {
    "kept-up": "pretty neat",
    typical: "a normal amount of stuff",
    "no-system": "messy",
    packed: "stuffed",
  }[condition];
  return {
    condition,
    spaceId,
    understood: `${source}. This is a ${ROOM_NAME[spaceId]}, and it looks ${look}. The price uses your rates.`,
  };
}

/** Shelves read as a pantry. Hanging lines read as a closet. Anything else stays unnamed. */
function roomFrom(horizontal: number, vertical: number): SpaceId | null {
  if (vertical > horizontal * 1.15 && vertical > 8) return "closet";
  if (horizontal > vertical * 1.15 && horizontal > 8) return "pantry";
  return null;
}

function lum(rgba: Uint8ClampedArray, index: number): number {
  return (rgba[index] + rgba[index + 1] + rgba[index + 2]) / 3;
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
