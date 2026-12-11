import assert from "node:assert/strict";
import test from "node:test";
import { followText, nextFollowUp, planFollowUps } from "./followups.ts";
import { demoShelf } from "./sample.ts";

test("finishing a visit queues a review, a check-in, and a Reset visit", () => {
  const plan = planFollowUps("2026-12-10");
  assert.deepEqual(
    plan.map((item) => item.on),
    ["2026-12-12", "2027-01-09", "2027-03-10"],
  );
  assert.equal(nextFollowUp(plan)?.kind, "review");
  assert.equal(nextFollowUp(plan.map((item) => (item.kind === "review" ? { ...item, done: true } : item)))?.kind, "checkin");
});

test("the sample has one past client already asked and one still waiting", () => {
  const shelf = demoShelf("2026-12-10");
  const avery = shelf.jobs.find((job) => job.clientName === "Avery Quinn");
  const helen = shelf.jobs.find((job) => job.clientName === "Helen Brooks");
  assert.equal(avery?.followUps?.find((item) => item.kind === "review")?.done, true);
  assert.equal(helen?.followUps?.find((item) => item.kind === "review")?.done, undefined);
  assert.equal(nextFollowUp(helen?.followUps)?.kind, "review");
  assert.notEqual(followText("Helen Brooks", "review"), followText("Helen Brooks", "reset"));
});
