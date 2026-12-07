import assert from "node:assert/strict";
import test from "node:test";
import { cleanClock, clocksInOrder, spokenSpan } from "./when.ts";

test("a visit clock is 24-hour, and the words are 9 AM to 5 PM", () => {
  assert.equal(cleanClock("9:00"), "09:00");
  assert.equal(cleanClock("17:00"), "17:00");
  assert.equal(cleanClock(""), null);
  assert.equal("error" in (cleanClock("25:00") as { error: string }), true);
  assert.equal(clocksInOrder("09:00", "17:00"), null);
  assert.equal(clocksInOrder("17:00", "09:00")?.error, "The visit has to end after it starts.");
  assert.equal(spokenSpan("09:00", "17:00"), "9 AM–5 PM");
  assert.equal(spokenSpan("09:30", "11:15"), "9:30 AM–11:15 AM");
});
