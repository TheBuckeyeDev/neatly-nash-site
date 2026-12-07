import assert from "node:assert/strict";
import test from "node:test";
import { monthOf } from "./month.ts";

test("December shows Maya on the day she is booked", () => {
  const month = monthOf("2026-12-07", [{ date: "2026-12-09", name: "Maya Ellis" }]);
  assert.equal(month.title, "December 2026");
  const days = month.weeks.flat().filter((cell) => cell.inMonth && cell.day === 9);
  assert.equal(days.length, 1);
  assert.equal(days[0]?.names[0], "Maya");
  assert.equal(month.weeks.every((week) => week.length === 7), true);
  assert.equal(month.weeks[0]?.[0]?.inMonth, false);
});
