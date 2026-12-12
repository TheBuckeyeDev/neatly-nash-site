import assert from "node:assert/strict";
import test from "node:test";
import { clientTimeline, postPull } from "./timeline.ts";

test("a client timeline names the steps and keeps the photos on the phone", () => {
  const line = clientTimeline("Casey Nguyen", [
    { spaceId: "pantry", done: ["edit", "sort"], beforeId: "before", afterId: "after" },
  ]);
  assert.match(line, /Casey N\./);
  assert.match(line, /Edit done/);
  assert.match(line, /Contain still to do/);
  assert.match(line, /before photo on the phone/);
  assert.doesNotMatch(line, /\$/);
  assert.equal(clientTimeline("Casey Nguyen", []), "Casey N. No checklist on this visit yet.");
});

test("a post pull leaves the client name out", () => {
  const line = postPull("Franklin", [{ spaceId: "closet", done: ["photo"], afterId: "after" }]);
  assert.match(line, /Franklin Closet/);
  assert.doesNotMatch(line, /Casey|Nguyen/);
});
