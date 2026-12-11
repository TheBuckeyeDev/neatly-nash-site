import assert from "node:assert/strict";
import test from "node:test";
import { memberHasLogin } from "./auth.ts";
import { clearSessionBook, openBook, restorePeekIfFresh, sessionBookMemory, setBookMemory } from "./book.ts";
import { CREW_OWNER } from "./crew.ts";

test("look around opens a read-only sample that does not touch the real book", () => {
  const local = new Map<string, string>();
  const phone = {
    getItem: (key: string) => local.get(key) ?? null,
    setItem: (key: string, value: string) => {
      local.set(key, value);
    },
    removeItem: (key: string) => {
      local.delete(key);
    },
  };
  const book = openBook(phone);
  const peek = book.beginLookAround("2026-12-11");
  assert.equal(peek.peek, true);
  assert.equal(peek.signedIn, CREW_OWNER);
  assert.equal(peek.jobs.length > 0, true);
  assert.equal(memberHasLogin(peek.crew.find((member) => member.role === "owner")), false);
  const id = peek.jobs[0]?.id ?? "";
  const before = peek.jobs[0]?.notes ?? "";
  openBook().updateJob(id, { notes: "changed" });
  assert.equal(openBook().load().jobs.find((job) => job.id === id)?.notes, before);
  assert.equal(openBook(phone).load().jobs.length, 0);
  clearSessionBook();
  setBookMemory(undefined);
});

test("a peek from yesterday does not come back", () => {
  const session = sessionBookMemory();
  session.setItem(
    "neatly-nash-daybook",
    JSON.stringify({ peek: true, peekDay: "2026-12-10", jobs: [], settings: {}, crew: [], clients: [] }),
  );
  assert.equal(restorePeekIfFresh("2026-12-11"), false);
  assert.equal(session.getItem("neatly-nash-daybook"), null);
});