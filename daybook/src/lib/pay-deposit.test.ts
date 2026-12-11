import assert from "node:assert/strict";
import test from "node:test";
import { applyDepositsToShelf, jobIdFromPayRef } from "./pay-deposit.ts";
import { stateOf } from "./jobstate.ts";

test("a stripe pay ref names the job", () => {
  assert.equal(jobIdFromPayRef("abc-123:deposit"), "abc-123");
  assert.equal(jobIdFromPayRef(""), null);
});

test("a recorded deposit moves the job to deposit_paid in every screen that reads the shelf", () => {
  const shelf = JSON.stringify({
    jobs: [
      {
        id: "job-1",
        clientName: "Sam",
        status: "estimate_sent",
        totalCents: 120000,
        laborCents: 100000,
        materialsCents: 0,
        travelCents: 0,
        sentAt: "2026-12-01T12:00:00.000Z",
      },
    ],
  });
  const merged = applyDepositsToShelf(shelf, [{ jobId: "job-1", paidAt: "2026-12-11T15:00:00.000Z" }]);
  const parsed = JSON.parse(merged) as { jobs: { status: string; depositOn?: string }[] };
  assert.equal(stateOf(parsed.jobs[0]), "deposit_paid");
  assert.equal(parsed.jobs[0]?.depositOn, "2026-12-11");
});