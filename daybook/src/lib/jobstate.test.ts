import assert from "node:assert/strict";
import test from "node:test";
import {
  JOB_STATES,
  addTransition,
  canMove,
  clientFace,
  inThisWeek,
  jobFace,
  movesFrom,
  stageOf,
  stateFromLegacy,
  weekWindow,
} from "./jobstate.ts";

const today = "2026-12-11";

test("every state has a stage, a status, and a next step in plain words", () => {
  for (const state of JOB_STATES) {
    const face = jobFace({ status: state, scheduledOn: "2026-12-20", paidOn: "2026-12-01", phone: "615" }, today);
    assert.equal(face.state, state);
    assert.ok(["Lead", "Quoted", "Booked", "Past"].includes(face.stageName));
    assert.ok(face.statusText.length > 0);
    assert.ok(face.nextAction.length > 0);
    assert.doesNotMatch(face.statusText + face.nextAction, /—/);
  }
  assert.equal(stageOf({ status: "estimate_sent" }), "quoted");
  assert.equal(stageOf({ status: "deposit_paid" }), "booked");
  assert.equal(stageOf({ status: "rebook_offered" }), "past");
});

test("a job only steps forward along the path, and can always step back", () => {
  assert.equal(canMove("lead", "estimate_drafted"), true);
  assert.equal(canMove("estimate_sent", "deposit_paid"), true);
  assert.equal(canMove("estimate_sent", "scheduled"), false);
  assert.equal(canMove("estimate_drafted", "done"), false);
  assert.equal(canMove("scheduled", "deposit_paid"), true);
  assert.deepEqual(movesFrom("deposit_paid"), ["accepted", "deposit_paid", "scheduled"]);
  const log = addTransition(addTransition([], "lead", "2026-12-01T15:00:00.000Z"), "estimate_drafted", "2026-12-02T15:00:00.000Z");
  assert.deepEqual(addTransition(log, "estimate_drafted", "2026-12-03T15:00:00.000Z"), log);
  assert.equal(log.length, 2);
});

test("words an older book saved are read as the state they meant", () => {
  assert.equal(stateFromLegacy({ status: "walkthrough" }), "estimate_drafted");
  assert.equal(stateFromLegacy({ status: "quoted" }), "estimate_drafted");
  assert.equal(stateFromLegacy({ status: "quoted", sentAt: "2026-12-01T15:00:00.000Z" }), "estimate_sent");
  assert.equal(stateFromLegacy({ status: "quoted", depositOn: "2026-12-02" }), "deposit_paid");
  assert.equal(stateFromLegacy({ status: "booked", scheduledOn: "2026-12-12" }), "scheduled");
  assert.equal(stateFromLegacy({ status: "booked" }), "accepted");
  assert.equal(stateFromLegacy({ status: "tune_up" }), "rebook_offered");
});

test("a visit dated this week is in This week, whatever else is going on", () => {
  assert.deepEqual(weekWindow(today), { start: "2026-12-07", end: "2026-12-17" });
  assert.equal(inThisWeek({ status: "scheduled", scheduledOn: "2026-12-12" }, today), true);
  assert.equal(inThisWeek({ status: "scheduled", scheduledOn: "2026-12-08" }, today), true);
  assert.equal(inThisWeek({ status: "scheduled", scheduledOn: "2026-12-18" }, today), false);
  assert.equal(inThisWeek({ status: "estimate_sent", scheduledOn: "2026-12-12" }, today), false);
});

test("a client row speaks for the job that is up first", () => {
  const person = { id: "p", name: "Sam", phone: "615", reached: true };
  const jobs = [
    { id: "old", clientId: "p", clientName: "Sam", status: "done", scheduledOn: "2026-11-01", paidOn: "2026-11-01" },
    { id: "new", clientId: "p", clientName: "Sam", status: "estimate_sent", scheduledOn: null },
  ];
  const face = clientFace(person, jobs, today);
  assert.equal(face.job?.id, "new");
  assert.equal(face.statusText, "Estimate out");
  assert.equal(face.nextAction, "Mark deposit paid");
  assert.equal(clientFace(person, [jobs[0]!], today).nextAction, "Ask for a review");
  assert.equal(clientFace({ ...person, reached: false }, [], today).nextAction, "Call them");
});

test("a finished visit can move to review asked", () => {
  assert.equal(canMove("done", "review_asked"), true);
});
