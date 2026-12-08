import assert from "node:assert/strict";
import test from "node:test";
import { makeShareCode, mergeShelfJson, shelfCore, validShareCode } from "./share.ts";

test("a share code is eight letters she can read aloud", () => {
  const code = makeShareCode([0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(validShareCode(code), true);
  assert.equal(code.length, 9);
  assert.equal(validShareCode("nope"), false);
  assert.equal(validShareCode("OOOO-1111"), false);
});

test("a second phone keeps a job the first phone does not have, and a newer edit wins", () => {
  const local = JSON.stringify({
    savedAt: "2026-12-07T12:00:00.000Z",
    revised: 2,
    signedIn: "owner",
    shareCode: "ABCD-2345",
    jobs: [{ id: "job-a", notes: "old" }],
    clients: [{ id: "sam", name: "Sam" }],
    touches: { "job-a": "2026-12-07T12:00:00.000Z" },
  });
  const remote = JSON.stringify({
    savedAt: "2026-12-07T18:00:00.000Z",
    revised: 4,
    signedIn: "helper",
    shareCode: "ABCD-2345",
    jobs: [
      { id: "job-a", notes: "newer" },
      { id: "job-b", notes: "from the other phone" },
    ],
    clients: [{ id: "maya", name: "Maya" }],
    touches: { "job-a": "2026-12-07T18:00:00.000Z", "job-b": "2026-12-07T18:00:00.000Z" },
  });
  const merged = JSON.parse(mergeShelfJson(local, remote)) as {
    signedIn: string;
    jobs: { id: string; notes: string }[];
    clients: { id: string }[];
    revised: number;
  };
  assert.equal(merged.signedIn, "owner");
  assert.deepEqual(
    merged.jobs.map((job) => job.notes).sort(),
    ["from the other phone", "newer"],
  );
  assert.equal(merged.clients.some((person) => person.id === "sam"), true);
  assert.equal(merged.clients.some((person) => person.id === "maya"), true);
  assert.equal(merged.revised, 4);
  assert.notEqual(shelfCore(local), shelfCore(mergeShelfJson(local, remote)));
  assert.equal(shelfCore(mergeShelfJson(local, local)), shelfCore(local));
});
