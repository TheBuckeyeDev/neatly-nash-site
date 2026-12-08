import assert from "node:assert/strict";
import test from "node:test";
import { openBook } from "./book.ts";
import { assignedTo, CREW_HELPER, CREW_OWNER, workflow } from "./crew.ts";

function memory() {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      saved.set(key, value);
    },
  };
}

test("the crew can pass a visit from one person to the other", () => {
  const book = openBook(memory());
  const shelf = book.plantDemo("2026-12-07");
  assert.equal(shelf.messages.some((message) => message.body.includes("Thursday after school")), false);
  const arrived = book.deliver();
  assert.equal("message" in arrived && arrived.message.body, "Thursday after school is best.");
  const before = workflow(book.load().jobs, book.load().crew);
  const riley = before.people.find((person) => person.name === "Riley Green");
  const maya = book.load().jobs.find((job) => job.clientName === "Maya Ellis");
  assert.ok(riley && riley.open >= 1);
  assert.equal(maya?.assigneeId, riley?.id);
  const passed = book.updateJob(maya?.id ?? "", { assigneeId: CREW_OWNER });
  assert.ok(passed && "job" in passed);
  const after = workflow(book.load().jobs, book.load().crew);
  assert.equal(after.stages.find((stage) => stage.id === "booked")?.rows.some((row) => row.name === "Maya Ellis" && row.assigneeId === CREW_OWNER), true);
  assert.ok((after.people.find((person) => person.role === "owner")?.open ?? 0) > 0);
});

test("a second person signs in to their own work, and a new client is still there when the book is opened again", () => {
  const store = memory();
  const book = openBook(store);
  book.plantDemo("2026-12-07");
  book.signIn(CREW_HELPER);
  const saved = book.saveClient({ name: "Nina Cole", phone: "615-555-0101", town: "Franklin" });
  assert.ok("person" in saved);
  const againBook = openBook(store);
  againBook.plantDemo("2026-12-07");
  const again = againBook.load();
  assert.equal(again.signedIn, CREW_HELPER);
  assert.equal(again.clients.some((person) => person.name === "Nina Cole"), true);
  const riley = again.jobs.filter((job) => assignedTo(job, again.crew) === CREW_HELPER).map((job) => job.clientName);
  const owner = again.jobs.filter((job) => assignedTo(job, again.crew) === CREW_OWNER).map((job) => job.clientName);
  assert.equal(riley.includes("Maya Ellis"), true);
  assert.equal(riley.includes("Jordan Hale"), false);
  assert.equal(owner.includes("Jordan Hale"), true);
  const open = workflow(again.jobs, again.crew);
  assert.ok(open.openCents > 0);
  assert.equal(open.people.length, 2);
});
