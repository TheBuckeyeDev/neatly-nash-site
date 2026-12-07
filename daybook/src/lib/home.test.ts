import assert from "node:assert/strict";
import test from "node:test";
import { commandCenter } from "./home.ts";
import { demoShelf } from "./sample.ts";

test("home is the business, and the next step is still Maya", () => {
  const shelf = demoShelf("2026-12-07");
  const desk = commandCenter(shelf.jobs, shelf.clients, "2026-12-07");
  assert.equal(desk.next?.line, "Put Maya Ellis on the calendar.");
  assert.match(desk.next?.why ?? "", /not on the calendar/);
  assert.equal(desk.calendar.some((row) => row.name === "Maya Ellis" && row.when === "Dec 9"), true);
  assert.equal(desk.inbox.some((row) => row.name === "Sam Reyes" && row.kind === "text" && row.line.includes("Brentwood")), true);
  assert.equal(desk.inbox.some((row) => row.name === "Drew Patel" && row.kind === "call"), true);
  assert.equal(desk.history.some((row) => row.name === "Avery Quinn" && row.state === "Paid"), true);
  assert.equal(desk.history.some((row) => row.name === "Jordan Hale" && row.state === "Quoted"), true);
  assert.equal(desk.invoices.some((row) => row.name === "Maya Ellis" && row.paid === false), true);
  assert.equal(desk.invoices.some((row) => row.name === "Avery Quinn" && row.paid === true), true);
  assert.match(desk.financing?.plan ?? "", /holds the day/);
  assert.equal(desk.financing?.name, "Jordan Hale");
  assert.equal(desk.estimate?.from, "From the photo");
  assert.match(desk.estimate?.detail ?? "", /closet/);
  assert.equal(desk.marketing, "A Franklin pantry. One day.");
  assert.equal(desk.social?.name, "Sam Reyes");
  assert.match(desk.social?.line ?? "", /pantry post/);
  assert.equal(desk.review?.name, "Avery Quinn");
  assert.match(desk.review?.line ?? "", /pantry finally makes sense/);
  assert.match(desk.review?.ask ?? "", /Maya Ellis/);
});
