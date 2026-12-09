import assert from "node:assert/strict";
import test from "node:test";
import { makeShareCode, mergeShelfJson, shelfCore, stripSharedShelf, validShareCode } from "./share.ts";
import { MAX_BOOKS, MAX_SHELF, MAX_TOTAL, shareQuota, shareRateFull, shareTooBig } from "./shares.ts";

test("a share code is 128 random bits, and a short code is not a key", () => {
  const code = makeShareCode([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  assert.equal(validShareCode(code), true);
  assert.equal(code.replace(/-/g, "").length, 32);
  assert.equal(validShareCode("nope"), false);
  assert.equal(validShareCode("OOOO-1111"), false);
  assert.equal(validShareCode("ABCD-2345"), false);
  assert.throws(() => makeShareCode([0, 1, 2, 3, 4, 5, 6, 7]));
});

test("a shared copy drops passwords, passcodes, and who is signed in", () => {
  const raw = JSON.stringify({
    signedIn: "owner",
    crew: [{ id: "k", name: "Krista", passwordHash: "abc", passwordSalt: "def", passcode: "1234", phone: "615-555-0100" }],
    connections: { venmo: "@neatlynash" },
  });
  const shared = JSON.parse(stripSharedShelf(raw)) as {
    signedIn?: string;
    crew: { passwordHash?: string; passcode?: string; phone: string }[];
    connections: { venmo: string };
  };
  assert.equal(shared.signedIn, undefined);
  assert.equal(shared.crew[0]?.passwordHash, undefined);
  assert.equal(shared.crew[0]?.passcode, undefined);
  assert.equal(shared.crew[0]?.phone, "615-555-0100");
  assert.equal(shared.connections.venmo, "@neatlynash");
});

test("a newer phone keeps this phone's password when the shared copy has none", () => {
  const local = JSON.stringify({
    savedAt: "2026-12-07T12:00:00.000Z",
    crew: [{ id: "k", name: "Krista", passwordHash: "stay", passcode: "2468" }],
    touches: { k: "2026-12-07T12:00:00.000Z" },
  });
  const remote = JSON.stringify({
    savedAt: "2026-12-07T18:00:00.000Z",
    crew: [{ id: "k", name: "Krista Lane" }],
    touches: { k: "2026-12-07T18:00:00.000Z" },
  });
  const merged = JSON.parse(mergeShelfJson(local, remote)) as { crew: { name: string; passwordHash?: string; passcode?: string }[] };
  assert.equal(merged.crew[0]?.name, "Krista Lane");
  assert.equal(merged.crew[0]?.passwordHash, "stay");
  assert.equal(merged.crew[0]?.passcode, "2468");
});

test("an upload is capped, and a full shelf refuses another book", () => {
  assert.equal(shareTooBig(MAX_SHELF), false);
  assert.equal(shareTooBig(MAX_SHELF + 1), true);
  assert.equal(shareQuota(0, 0, 10, true), null);
  assert.match(shareQuota(MAX_BOOKS, 0, 10, true) ?? "", /full/);
  assert.equal(shareQuota(MAX_BOOKS, 0, 10, false), null);
  assert.match(shareQuota(1, MAX_TOTAL - 5, 10, false) ?? "", /full/);
  assert.equal(shareRateFull(19), false);
  assert.equal(shareRateFull(20), true);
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
