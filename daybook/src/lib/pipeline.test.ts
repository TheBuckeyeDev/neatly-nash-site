import assert from "node:assert/strict";
import test from "node:test";
import { pipeline } from "./pipeline.ts";
import { demoShelf } from "./sample.ts";

test("the book is a pipeline, not five cards", () => {
  const shelf = demoShelf("2026-12-07");
  const board = pipeline(shelf.clients, shelf.jobs, "2026-12-07");
  assert.ok(board.count > 5);
  assert.ok((board.stages.find((stage) => stage.id === "lead")?.count ?? 0) >= 2);
  assert.equal(board.stages.find((stage) => stage.id === "quoted")?.people.some((person) => person.name === "Jordan Hale"), true);
  assert.equal(board.stages.find((stage) => stage.id === "booked")?.people.some((person) => person.name === "Maya Ellis"), true);
  assert.equal(board.stages.find((stage) => stage.id === "past")?.people.some((person) => person.name === "Avery Quinn"), true);
  assert.ok(board.openCents > 0);
});
