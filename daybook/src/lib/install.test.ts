import assert from "node:assert/strict";
import test from "node:test";
import { checklistFor, cleanChecklist, elapsedDays, toggleStep, withWho } from "./install.ts";

test("a booked visit gets a checklist per space, keeping checks she already made", () => {
  const first = checklistFor(["pantry", "closet"], [], "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
  assert.equal(first.length, 2);
  assert.equal(first[0]?.who, "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
  const checked = toggleStep(first, "pantry", "edit");
  assert.deepEqual(checked[0]?.done, ["edit"]);
  const again = checklistFor(["pantry"], checked);
  assert.deepEqual(again[0]?.done, ["edit"]);
  assert.deepEqual(toggleStep(checked, "pantry", "edit")[0]?.done, []);
  assert.equal(withWho(first, "closet", "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb")[1]?.who, "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
});

test("how long comes from the clock, in quarter days", () => {
  const start = "2026-12-08T14:00:00.000Z";
  assert.equal(elapsedDays(start, "2026-12-08T18:00:00.000Z", 8), 0.5);
  assert.equal(elapsedDays(start, "2026-12-08T15:30:00.000Z", 8), 0.25);
  assert.equal(elapsedDays(start, "2026-12-08T14:05:00.000Z", 8), null);
  assert.equal(elapsedDays("nope", start, 8), null);
});

test("a broken checklist is cleaned", () => {
  const cleaned = cleanChecklist([
    { spaceId: "pantry", done: ["edit", "polish", "photo"], who: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" },
    { spaceId: "moon", done: ["edit"] },
    { spaceId: "pantry", done: ["sort"] },
  ]);
  assert.deepEqual(cleaned, [{ spaceId: "pantry", done: ["edit", "photo"], who: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" }]);
  assert.equal(cleanChecklist("no"), undefined);
});
