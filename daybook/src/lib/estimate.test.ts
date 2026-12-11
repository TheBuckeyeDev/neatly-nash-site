import assert from "node:assert/strict";
import test from "node:test";
import { openBook } from "./book.ts";
import { planDay } from "./day.ts";
import { mailtoQuote, smsQuote } from "./handoff.ts";
import { DEFAULT_SETTINGS, priceQuote, suggestMaterials, type QuoteInput, type Settings } from "./pricing.ts";
import {
  TERMS,
  addOnFor,
  clientEstimate,
  depositCents,
  estimateLines,
  needsNudge,
  nudgeText,
  openDays,
  spaceSentences,
  tasksOnJob,
  withNudges,
  type EstimateJob,
} from "./estimate.ts";

const today = "2026-12-07";

function rates(overrides: Partial<Settings> = {}): Settings {
  return { ...DEFAULT_SETTINGS, businessName: "Neatly Nash", serviceTowns: [...DEFAULT_SETTINGS.serviceTowns], ...overrides };
}

function saved(overrides: Partial<QuoteInput> = {}, patch: Partial<EstimateJob> = {}): EstimateJob {
  const input: QuoteInput = {
    service: "reset",
    spaceIds: ["pantry"],
    rooms: 6,
    condition: "packed",
    materials: suggestMaterials({ service: "reset", spaceIds: ["pantry"], rooms: 6 }, rates()),
    ownedCreditCents: 0,
    town: "Franklin",
    ...overrides,
  };
  const priced = priceQuote(input, rates());
  if (!priced.ok) throw new Error(priced.error);
  return {
    id: "job-1",
    clientName: "Sam Reyes",
    clientId: "sam",
    serviceName: "The Reset",
    status: "quoted",
    laborCents: priced.quote.laborCents,
    materialsCents: priced.quote.materialsCents,
    travelCents: priced.quote.travelCents,
    totalCents: priced.quote.totalCents,
    lines: priced.quote.lines,
    town: input.town,
    scheduledOn: null,
    visit: { service: input.service, spaceIds: input.spaceIds, rooms: input.rooms, condition: input.condition },
    ...patch,
  };
}

test("half holds the day", () => {
  assert.equal(depositCents(120000), 60000);
  assert.equal(depositCents(105001), 52500);
  assert.equal(depositCents(0), 0);
});

test("the tasks come from the saved quote, not from a guess", () => {
  assert.deepEqual(tasksOnJob(saved({ donate: true })), { contain: true, label: true, donate: true, hang: false });
  assert.deepEqual(tasksOnJob(saved({ materials: [] })), { contain: false, label: false, donate: false, hang: false });
  assert.equal(tasksOnJob(saved({ spaceIds: ["closet"] })).hang, true);
});

test("each space gets one first-person sentence that names only what is on the quote", () => {
  const [pantry] = spaceSentences(saved());
  assert.equal(pantry.number, "01");
  assert.equal(pantry.title, "Pantry");
  assert.equal(pantry.sentence, "I'll sort everything in the pantry, give each group its own bin, and label every bin.");

  const two = spaceSentences(
    saved({
      spaceIds: ["pantry", "closet"],
      materials: suggestMaterials({ service: "reset", spaceIds: ["pantry", "closet"], rooms: 6 }, rates()),
    }),
  );
  assert.equal(two.length, 2);
  assert.match(two[1].sentence, /^I'll sort everything in the closet, hang what stays,/);

  const bare = spaceSentences(saved({ materials: [] }));
  assert.equal(bare[0].sentence, "I'll sort everything in the pantry.");
  assert.doesNotMatch(bare[0].sentence, /bin|label/);

  const home = spaceSentences(saved({ service: "whole-home", spaceIds: [], rooms: 8, materials: [] }));
  assert.match(home[0].title, /8 rooms/);
});

test("the add-on is priced by priceQuote as what it adds to this visit", () => {
  const addOn = addOnFor(saved(), rates());
  assert.ok(addOn);
  assert.equal(addOn?.spaceId, "lunch");
  assert.equal(addOn?.cents, 15000);
  assert.equal(addOn?.line, "Add the lunch station for $150.");
  assert.equal(addOnFor(saved({ service: "whole-home", spaceIds: [], rooms: 6 }), rates()), null);
  assert.equal(addOnFor(saved({ spaceIds: ["pantry", "lunch"] }), rates()), null);
});

test("two open days skip Sundays and days already booked", () => {
  const days = openDays([{ status: "booked", scheduledOn: "2026-12-08" }], today);
  assert.deepEqual(days, ["2026-12-09", "2026-12-10"]);
  assert.deepEqual(openDays([], "2026-12-12"), ["2026-12-14", "2026-12-15"]);
});

test("the client estimate carries one number, one add-on, the terms, and the deposit link", () => {
  const job = saved({ donate: true });
  const estimate = clientEstimate({ job, settings: rates(), jobs: [], today, payUrl: "https://venmo.com/?amount=600" });
  assert.equal(estimate.business, "Neatly Nash");
  assert.equal(estimate.madeFor, "Made for Sam Reyes");
  assert.equal(estimate.total, "$1,350");
  assert.deepEqual(estimate.breakdown, ["+ about $90 supplies, at cost, no markup"]);
  assert.equal(estimate.terms, "Half holds the day. Good for 14 days.");
  assert.equal(estimate.deposit, "$720");
  assert.equal(estimate.goodThrough, "Dec 21");
  assert.equal(estimate.openDays.length, 2);
  assert.match(estimate.promise, /I haul what you don't keep/);
  assert.ok(estimate.addOn);
  assert.equal(clientEstimate({ job, settings: rates(), jobs: [], today, payUrl: null, offerAddOn: false }).addOn, null);

  const lines = estimateLines(estimate);
  assert.equal(lines[0], "Hi Sam, here's your estimate from Neatly Nash.");
  assert.ok(lines.includes("The price is $1,350, plus about $90 supplies, at cost, no markup."));
  assert.ok(lines.some((line) => line.startsWith("Pantry:") && line.includes("most likely")));
  assert.equal(lines.filter((line) => line.startsWith("The price is")).length, 1);
  assert.equal(lines.filter((line) => /\$\d/.test(line)).length, 3);
  assert.doesNotMatch(lines.join(" "), /\bAI\b|model/i);
});

test("smsQuote and mailtoQuote carry the terms and the deposit link", () => {
  const handoff = {
    clientName: "Sam Reyes",
    email: "sam@example.com",
    phone: "615-555-0100",
    town: "Franklin",
    serviceName: "The Reset",
    scheduledOn: "",
    spoken: ["The total is $1,290."],
    totalCents: 129000,
    deposit: { cents: 64500, payUrl: "https://venmo.com/?amount=645", terms: TERMS },
  };
  const sms = decodeURIComponent(smsQuote(handoff));
  assert.match(sms, /Half holds the day\. Good for 14 days\./);
  assert.match(sms, /\$645 holds the day: https:\/\/venmo\.com\/\?amount=645/);
  const mail = decodeURIComponent(mailtoQuote(handoff));
  assert.match(mail, /\$645 holds the day: https:\/\/venmo/);
  const noLink = decodeURIComponent(smsQuote({ ...handoff, deposit: { ...handoff.deposit, payUrl: null } }));
  assert.match(noLink, /\$645 holds the day\.$/);
  const chime = decodeURIComponent(
    smsQuote({ ...handoff, deposit: { ...handoff.deposit, payUrl: null, payNote: "Pay $645 to $NeatlyNash with Chime Pay Anyone." } }),
  );
  assert.match(chime, /\$645 holds the day\.\nPay \$645 to \$NeatlyNash with Chime Pay Anyone\.$/);
  const plain = decodeURIComponent(smsQuote({ ...handoff, deposit: undefined }));
  assert.doesNotMatch(plain, /holds the day/);
});

test("Book waits on Deposit in, then offers a day", () => {
  const base = { id: "a", clientName: "Sam", serviceName: "The Reset", town: "Franklin", totalCents: 129000, scheduledOn: null, phone: "", email: "" };
  const waiting = planDay([{ ...base, status: "quoted" }], today);
  assert.equal(waiting.next?.action, "text");
  assert.equal(waiting.next?.label, "Nudge them");
  assert.equal(waiting.next?.statusText, "Estimate out");
  const held = planDay([{ ...base, status: "quoted", depositOn: today }], today);
  assert.equal(held.next?.action, "book");
  assert.equal(held.next?.label, "Pick a day");
  assert.equal(held.next?.statusText, "Deposit in");
});

test("one nudge after two quiet days, and never a second", () => {
  const sentAt = "2026-12-05T15:00:00.000Z";
  const open = { status: "quoted", clientId: "sam", sentAt, nudgedAt: null, depositOn: null };
  assert.equal(needsNudge(open, [], "2026-12-06"), false);
  assert.equal(needsNudge(open, [], "2026-12-07"), true);
  assert.equal(needsNudge(open, [{ clientId: "sam", who: "them", at: "2026-12-06T12:00:00.000Z" }], today), false);
  assert.equal(needsNudge(open, [{ clientId: "sam", who: "her", at: "2026-12-06T12:00:00.000Z" }], today), true);
  assert.equal(needsNudge(open, [{ clientId: "sam", who: "them", at: "2026-12-04T12:00:00.000Z" }], today), true);
  assert.equal(needsNudge({ ...open, nudgedAt: "2026-12-07T10:00:00.000Z" }, [], "2026-12-20"), false);
  assert.equal(needsNudge({ ...open, depositOn: "2026-12-06" }, [], today), false);
  assert.equal(needsNudge({ ...open, sentAt: null }, [], today), false);

  const job = { id: "a", clientName: "Sam Reyes", serviceName: "The Reset", town: "Franklin", totalCents: 129000, scheduledOn: null, phone: "615-555-0100", email: "", ...open };
  const plan = planDay(withNudges([job], [], today), today);
  assert.equal(plan.next?.action, "text");
  assert.equal(plan.next?.label, "Nudge them");
  assert.equal(plan.next?.statusText, "Estimate out");
  const priced = saved();
  const fresh = nudgeText(priced, 1);
  const week = nudgeText(priced, 4);
  const quiet = nudgeText(priced, 9);
  assert.notEqual(fresh, week);
  assert.notEqual(week, quiet);
  assert.match(fresh, /pantry/);
  assert.match(week, /pantry/);
  assert.match(quiet, /No pressure/);
  assert.match(fresh, /\$/);
});

test("the book keeps the deposit day and when the estimate went out", () => {
  const store = new Map<string, string>();
  const book = openBook({ getItem: (key) => store.get(key) ?? null, setItem: (key, value) => void store.set(key, value) });
  const input = { service: "reset", spaceIds: ["pantry"], rooms: 1, condition: "typical", materials: [], ownedCreditCents: 0, town: "Franklin" };
  const made = book.saveJob({ clientName: "Sam", phone: "", email: "", notes: "", scheduledOn: "", input });
  assert.ok("job" in made);
  if (!("job" in made)) return;
  const sent = book.updateJob(made.job.id, { sentAt: "2026-12-07T15:00:00.000Z" });
  assert.ok(sent && "job" in sent);
  const held = book.updateJob(made.job.id, { depositOn: today });
  assert.ok(held && "job" in held);
  if (!held || !("job" in held)) return;
  assert.equal(held.job.depositOn, today);
  assert.equal(held.job.sentAt, "2026-12-07T15:00:00.000Z");
  assert.equal(book.load().jobs[0]?.depositOn, today);
  const bad = book.updateJob(made.job.id, { depositOn: "soon" });
  assert.ok(bad && "error" in bad);
  const ignored = book.updateJob(made.job.id, { nudgedAt: "yesterday" });
  assert.ok(ignored && "job" in ignored);
  if (ignored && "job" in ignored) assert.equal(ignored.job.nudgedAt, null);
});
