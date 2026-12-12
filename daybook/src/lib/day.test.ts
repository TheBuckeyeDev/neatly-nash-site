import assert from "node:assert/strict";
import test from "node:test";
import { planDay, reviewIsDue, todayStops, nothingToday, nextVisitAfter, type DayJob } from "./day.ts";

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

test("a sent quote with no date is the work, and the deposit is the step", () => {
  const plan = planDay([job({ id: "a", clientName: "Sarah", status: "estimate_sent" })], today);
  assert.equal(plan.next?.clientName, "Sarah");
  assert.equal(plan.next?.action, "deposit");
  assert.equal(plan.next?.label, "Mark deposit paid");
  assert.equal(plan.next?.status, "Estimate out");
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
  assert.equal(plan.next?.action, "calendar");
  assert.equal(plan.next?.label, "Put it on the calendar");
  assert.deepEqual(
    plan.waiting.map((card) => card.clientName),
    ["Ann", "Maya"],
  );
});

test("a visit that is today can be marked done, and a finished job leaves the day", () => {
  const plan = planDay(
    [
      job({ id: "today", clientName: "Sarah", status: "booked", scheduledOn: today, phone: "6155550199" }),
      job({ id: "old", clientName: "Jo", status: "done", scheduledOn: "2026-12-01", paidOn: "2026-12-01" }),
    ],
    today,
  );
  assert.equal(plan.next?.action, "done");
  assert.equal(plan.next?.label, "Mark it done");
  assert.equal(plan.waiting[0]?.status, "Not invoiced");
  const invoiced = planDay(
    [
      job({ id: "today", clientName: "Sarah", status: "booked", scheduledOn: today, phone: "6155550199" }),
      job({ id: "old", clientName: "Jo", status: "done", scheduledOn: "2026-12-01", paidOn: "2026-12-01", invoiceNo: 1001 }),
    ],
    today,
  );
  assert.equal(invoiced.waiting.length, 0);
});

test("an empty book has nothing to do", () => {
  assert.deepEqual(planDay([], today), { next: null, waiting: [], owedCents: 0 });
});

test("a new lead comes before a quote, and a visit that is not on the calendar stays first", () => {
  const lead = { id: "p", name: "Alex", phone: "6155550188", town: "Franklin", from: "From Instagram", reached: false };
  const quoted = planDay([job({ id: "quote", clientName: "Maya", status: "quoted" })], today, [lead]);
  assert.equal(quoted.next?.clientName, "Alex");
  assert.equal(quoted.next?.action, "call");
  assert.deepEqual(quoted.waiting.map((card) => card.clientName), ["Maya"]);

  const booked = planDay(
    [job({ id: "soon", clientName: "Sarah", status: "booked", scheduledOn: "2026-12-08", phone: "6155550199" })],
    today,
    [lead],
  );
  assert.equal(booked.next?.action, "calendar");
  assert.equal(booked.waiting[0]?.clientName, "Alex");
});

test("money owed stays on the day until it is paid", () => {
  const plan = planDay(
    [job({ id: "due", clientName: "Alex", status: "done", scheduledOn: "2026-12-05", totalCents: 69000 })],
    today,
  );
  assert.equal(plan.next?.action, "pay");
  assert.equal(plan.owedCents, 69000);
  const settled = planDay(
    [job({ id: "due", clientName: "Alex", status: "done", scheduledOn: "2026-12-05", paidOn: today })],
    today,
  );
  assert.equal(settled.next, null);
  assert.equal(settled.owedCents, 0);
});

test("today lists visits on this day for job-day mode", () => {
  const stops = todayStops(
    [
      job({ id: "a", clientName: "Robin", status: "booked", scheduledOn: today, startsAt: "09:00", town: "Franklin", visit: { spaceIds: ["pantry"] } }),
      job({ id: "b", clientName: "Later", status: "booked", scheduledOn: "2026-12-20" }),
    ],
    today,
    "Mount Juliet",
  );
  assert.equal(stops.length, 1);
  assert.equal(stops[0]?.clientName, "Robin");
  assert.equal(stops[0]?.rooms[0], "Pantry");
  assert.match(nothingToday(nextVisitAfter([job({ id: "b", clientName: "Later", status: "booked", scheduledOn: "2026-12-20" })], today)), /Later/);
});

test("once the visit is on the calendar, the next step is a text", () => {
  const plan = planDay(
    [job({ id: "soon", clientName: "Sarah", status: "booked", scheduledOn: "2026-12-08", phone: "6155550199", onCalendar: true })],
    today,
  );
  assert.equal(plan.next?.action, "text");
});

test("a review ask waits until the day after the job is marked paid", () => {
  const paid = job({ id: "paid", clientName: "Maya", status: "done", paidOn: "2026-12-06" });
  assert.equal(reviewIsDue(paid, "2026-12-06"), false);
  assert.equal(reviewIsDue(paid, "2026-12-07"), true);
  assert.equal(reviewIsDue({ ...paid, status: "review_asked" }, "2026-12-07"), false);
  assert.equal(reviewIsDue(job({ id: "open", clientName: "Maya", status: "done" }), "2026-12-07"), false);
});
