import assert from "node:assert/strict";
import test from "node:test";
import { cleanRepeat, nextOn, repeatLabel } from "./repeat.ts";

test("a repeating visit skips ahead by its cadence", () => {
  assert.equal(nextOn("2026-12-11", "weekly"), "2026-12-18");
  assert.equal(nextOn("2026-12-11", "biweekly"), "2026-12-25");
  assert.equal(nextOn("2026-12-11", "monthly"), "2027-01-11");
  assert.equal(nextOn("2026-01-31", "monthly"), "2026-03-03");
  assert.equal(nextOn("nope", "weekly"), null);
  assert.equal(cleanRepeat("weekly"), "weekly");
  assert.equal(cleanRepeat("daily"), null);
  assert.equal(repeatLabel("biweekly"), "Every other week");
});
