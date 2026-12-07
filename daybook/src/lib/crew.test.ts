import assert from "node:assert/strict";
import test from "node:test";
import { openBook } from "./book.ts";
import { CREW_OWNER, workflow } from "./crew.ts";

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
  const riley = before.people.find((person) => person.name === "Riley Chen");
  const maya = book.load().jobs.find((job) => job.clientName === "Maya Ellis");
  assert.ok(riley && riley.open >= 1);
  assert.equal(maya?.assigneeId, riley?.id);
  const passed = book.updateJob(maya?.id ?? "", { assigneeId: CREW_OWNER });
  assert.ok(passed && "job" in passed);
  const after = workflow(book.load().jobs, book.load().crew);
  assert.equal(after.stages.find((stage) => stage.id === "booked")?.rows.some((row) => row.name === "Maya Ellis" && row.assigneeId === CREW_OWNER), true);
  assert.ok((after.people.find((person) => person.role === "owner")?.open ?? 0) > 0);
});
