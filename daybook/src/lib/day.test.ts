import assert from "node:assert/strict";
import test from "node:test";
import { planDay, type DayJob } from "./day.ts";

const today = "2026-12-06";

function job(patch: Partial<DayJob> & Pick<DayJob, "id" | "clientName" | "status">): DayJob {
  return {
    serviceName: "The Reset",
    town: "Franklin",
    totalCents: 69000,
    scheduledOn: null,
    phone: "",
    email: "",
    ...patch,
  };
}

test("a quote with no date is the work, and booking is the step", () => {
  const plan = planDay([job({ id: "a", clientName: "Sarah", status: "quoted" })], today);
  assert.equal(plan.next?.clientName, "Sarah");
  assert.equal(plan.next?.action, "book");
  assert.equal(plan.next?.when, "No date");
  assert.equal(plan.waiting.length, 0);
});

test("the soonest visit leads, and a quote waits behind it", () => {
  const plan = planDay(
    [
      job({ id: "quote", clientName: "Maya", status: "quoted" }),
      job({ id: "later", clientName: "Ann", status: "booked", scheduledOn: "2026-12-20", phone: "6155550100" }),
      job({ id: "soon", clientName: "Sarah", status: "booked", scheduledOn: "2026-12-08", phone: "6155550199" }),
    ],
    today,
  );
  assert.equal(plan.next?.clientName, "Sarah");
  assert.equal(plan.next?.action, "text");
  assert.equal(plan.next?.label, "Send a text");
  assert.deepEqual(
    plan.waiting.map((card) => card.clientName),
    ["Maya", "Ann"],
  );
});

test("a visit that is today can be marked done, and a finished job leaves the day", () => {
  const plan = planDay(
    [
      job({ id: "today", clientName: "Sarah", status: "booked", scheduledOn: today, phone: "6155550199" }),
      job({ id: "old", clientName: "Jo", status: "done", scheduledOn: "2026-12-01" }),
    ],
    today,
  );
  assert.equal(plan.next?.action, "done");
  assert.equal(plan.next?.label, "It's done");
  assert.equal(plan.waiting.length, 0);
});

test("an empty book has nothing to do", () => {
  assert.deepEqual(planDay([], today), { next: null, waiting: [] });
});
