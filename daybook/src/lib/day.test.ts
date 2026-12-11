import assert from "node:assert/strict";
import test from "node:test";
import { demoShelf } from "./sample.ts";
import { nothingToday, nextVisitAfter, planDay, todayStops, type DayJob } from "./day.ts";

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
  assert.equal(plan.next?.action, "text");
  assert.equal(plan.next?.label, "Nudge them");
  assert.equal(plan.next?.statusText, "Estimate out");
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
  assert.equal(plan.next?.label, "On the books");
  assert.equal(plan.next?.statusText, "Booked");
  assert.deepEqual(
    plan.waiting.map((card) => card.clientName),
    ["Maya", "Ann"],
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
  assert.equal(plan.next?.label, "On the books");
  assert.equal(plan.next?.statusText, "Booked");
  assert.equal(plan.waiting[0]?.statusText, "Done");
  assert.equal(plan.waiting[0]?.label, "Ask for a review");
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
  assert.equal(booked.next?.action, "text");
  assert.equal(booked.next?.label, "On the books");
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

test("today is the visits on this date, in time order, with a drive from the last stop", () => {
  const jobs = [
    job({
      id: "second",
      clientName: "Maya Ellis",
      status: "booked",
      scheduledOn: today,
      startsAt: "13:00",
      town: "Nashville",
      visit: { spaceIds: ["closet"] },
    }),
    job({
      id: "first",
      clientName: "Casey Nguyen",
      status: "booked",
      scheduledOn: today,
      startsAt: "09:00",
      town: "Franklin",
      notes: "Start with the pantry door.",
      visit: { spaceIds: ["pantry"] },
    }),
    job({ id: "later", clientName: "Ann", status: "booked", scheduledOn: "2026-12-08", startsAt: "09:00", town: "Franklin" }),
  ];
  const stops = todayStops(jobs, today);
  assert.deepEqual(
    stops.map((stop) => stop.clientName),
    ["Casey Nguyen", "Maya Ellis"],
  );
  assert.equal(stops[0]?.from, "Mount Juliet");
  assert.equal(stops[0]?.driveMinutes, 28);
  assert.equal(stops[0]?.rooms[0], "Pantry");
  assert.equal(stops[0]?.notes, "Start with the pantry door.");
  assert.match(stops[0]?.mapsUrl ?? "", /Franklin%20TN/);
  assert.equal(stops[0]?.statusText, "Booked");
  assert.equal(stops[0]?.nextAction, "On the books");
  assert.equal(stops[1]?.from, "Franklin");
  assert.equal(stops[1]?.driveMinutes, 28);
  const next = nextVisitAfter(jobs, today);
  assert.equal(next?.clientName, "Ann");
  assert.equal(nothingToday(next), `Nothing on today. Next visit is Ann on ${next?.when}.`);
  assert.equal(nothingToday(null), "Nothing on today.");

  const shelf = demoShelf(today);
  assert.equal(todayStops(shelf.jobs, today).some((stop) => stop.clientName === "Casey Nguyen"), true);
});

test("once the visit is on the calendar, the next step is a text", () => {
  const plan = planDay(
    [job({ id: "soon", clientName: "Sarah", status: "booked", scheduledOn: "2026-12-08", phone: "6155550199", onCalendar: true })],
    today,
  );
  assert.equal(plan.next?.action, "text");
});
