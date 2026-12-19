import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_SETTINGS,
  defaultSpaces,
  formatMoney,
  paceFromJobs,
  readDollars,
  parseQuoteInput,
  priceQuote,
  suggestMaterials,
  townInServiceArea,
  type QuoteInput,
  type Settings,
  editDays,
} from "./pricing.ts";

function input(overrides: Partial<QuoteInput> = {}): QuoteInput {
  return {
    service: "reset",
    spaceIds: ["pantry"],
    rooms: 6,
    condition: "typical",
    materials: [],
    ownedCreditCents: 0,
    town: "Mount Juliet",
    ...overrides,
  };
}

function settings(overrides: Partial<Settings> = {}): Settings {
  return { ...DEFAULT_SETTINGS, serviceTowns: [...DEFAULT_SETTINGS.serviceTowns], ...overrides };
}

function quote(overrides: Partial<QuoteInput> = {}, rateOverrides: Partial<Settings> = {}) {
  const result = priceQuote(input(overrides), settings(rateOverrides));
  assert.equal(result.ok, true);
  assert.ok(result.ok);
  return result.quote;
}

test("a typical pantry reset is one day at the day rate", () => {
  const priced = quote();
  assert.equal(priced.laborDays, 1);
  assert.equal(priced.laborCents, 60000);
  assert.equal(priced.travelCents, 0);
  assert.equal(priced.totalCents, 60000);
  assert.match(priced.spoken[0], /^The job is \$600\.$/);
  assert.equal(priced.spoken.length, 2);
  assert.doesNotMatch(priced.spoken.join(" "), /travel/i);
});

test("the weekday fix lands on two days", () => {
  const priced = quote({ service: "weekday-fix", spaceIds: defaultSpaces("weekday-fix") });
  assert.equal(priced.laborDays, 2);
  assert.equal(priced.laborCents, 120000);
});

test("a packed pantry rounds up to the next quarter day", () => {
  const priced = quote({ condition: "packed" });
  assert.equal(priced.laborDays, 1.75);
  assert.equal(priced.laborCents, 105000);
});

test("a tune-up only moves halfway with how full the space is", () => {
  const priced = quote({ service: "tune-up", condition: "packed" });
  assert.equal(priced.laborDays, 0.75);
  assert.equal(priced.laborCents, 45000);
});

test("the half-day minimum lifts a short visit", () => {
  const priced = quote({ service: "weekday-fix", spaceIds: ["lunch"] });
  assert.equal(priced.laborDays, 0.5);
  assert.equal(priced.laborCents, 30000);
  assert.ok(priced.lines.some((line) => line.label === "Half-day minimum"));
});

test("labor rounds up to the next $25", () => {
  const priced = quote({}, { dayRateCents: 61000 });
  assert.equal(priced.laborCents, 62500);
});

test("a whole home prices rooms, and the calendar is not the price", () => {
  const priced = quote({ service: "whole-home", rooms: 8, spaceIds: [] });
  assert.equal(priced.laborDays, 6);
  assert.equal(priced.laborCents, 360000);
  assert.match(priced.calendarNote ?? "", /4 to 6 weeks/);
});

test("a dorm stays capped at a day and a half", () => {
  const priced = quote({ service: "dorm", condition: "packed", spaceIds: [] });
  assert.equal(priced.laborDays, 1.5);
  assert.equal(priced.laborCents, 90000);
});

test("two rooms add their days", () => {
  const priced = quote({ spaceIds: ["pantry", "closet"] });
  assert.equal(priced.laborDays, 2);
  assert.equal(priced.laborCents, 120000);
});

test("materials stay at cost, and a credit cannot make them negative", () => {
  const atCost = quote({
    materials: [{ id: "bin-medium", label: "Medium open bin", qty: 4, unitCostCents: 1200 }],
    ownedCreditCents: 1000,
  });
  assert.equal(atCost.materialsCents, 3800);
  assert.match(atCost.spoken.join(" "), /Materials are about \$38, at cost/);

  const marked = quote(
    { materials: [{ id: "bin-medium", label: "Medium open bin", qty: 4, unitCostCents: 1200 }] },
    { binMarkupBps: 1000 },
  );
  assert.equal(marked.materialsCents, 5280);

  const wiped = quote({
    materials: [{ id: "labels", label: "Labels", qty: 1, unitCostCents: 600 }],
    ownedCreditCents: 5000,
  });
  assert.equal(wiped.materialsCents, 0);
});

test("a pantry suggestion prices bins and one sheet of labels", () => {
  const lines = suggestMaterials(input(), settings());
  const priced = quote({ materials: lines });
  assert.equal(priced.materialsCents, 9000);
  assert.equal(priced.totalCents, 69000);
});

test("the weekday fix suggests one label sheet, not one per space", () => {
  const lines = suggestMaterials(
    input({ service: "weekday-fix", spaceIds: defaultSpaces("weekday-fix") }),
    settings(),
  );
  const labels = lines.find((line) => line.id === "labels");
  assert.equal(labels?.qty, 1);
  const priced = quote({ service: "weekday-fix", spaceIds: defaultSpaces("weekday-fix"), materials: lines });
  assert.equal(priced.laborCents, 120000);
  assert.equal(priced.materialsCents, 11800);
});

test("Mount Juliet has no travel fee, and a town outside the list does", () => {
  assert.equal(townInServiceArea("Mt. Juliet", DEFAULT_SETTINGS.serviceTowns), true);
  assert.equal(townInServiceArea("Franklin, TN", DEFAULT_SETTINGS.serviceTowns), true);
  assert.equal(townInServiceArea("Knoxville", DEFAULT_SETTINGS.serviceTowns), false);

  const away = quote({ town: "Knoxville" });
  assert.equal(away.travelCents, 7500);
  assert.match(away.spoken.join(" "), /Travel is \$75/);

  const blank = quote({ town: "" });
  assert.equal(blank.travelCents, 0);
  assert.equal(blank.warnings.length, 1);
});

test("finished jobs can lengthen the next quote", () => {
  const priced = quote({}, { measuredFactor: 1.2 });
  assert.equal(priced.laborDays, 1.25);
  assert.equal(priced.laborCents, 75000);
  assert.ok(priced.lines.some((line) => line.label === "From finished jobs"));
});

test("the edit scales with how full the room is, as its own line, and leaves with it", () => {
  const kept = quote({ condition: "no-system", donate: true });
  assert.equal(kept.laborDays, 2);
  assert.equal(kept.laborCents, 120000);
  assert.ok(kept.lines.some((line) => line.label === "Edit" && line.detail === "+½ day to decide what goes and get it out. More when it's full."));
  assert.equal(editDays(1, "kept-up"), 0.25);
  assert.equal(editDays(1, "typical"), 0.25);
  assert.equal(editDays(1, "no-system"), 0.5);
  assert.equal(editDays(1, "packed"), 0.5);
  assert.equal(editDays(3, "packed"), 1.25);

  const dropped = quote({ condition: "no-system", donate: false });
  assert.equal(dropped.laborDays, 1.5);
  assert.equal(dropped.laborCents, 90000);
  assert.equal(dropped.lines.some((line) => line.label === "Edit"), false);
  assert.deepEqual(dropped, quote({ condition: "no-system" }));
});

test("Donate is part of the days that finished jobs scale", () => {
  const priced = quote({ donate: true }, { measuredFactor: 1.2 });
  assert.equal(priced.laborDays, 1.5);
});

test("a saved quote keeps Donate when it is read back", () => {
  const parsed = parseQuoteInput({ ...input(), donate: true });
  assert.ok(!("error" in parsed));
  if ("error" in parsed) return;
  assert.equal(parsed.donate, true);
  const plain = parseQuoteInput({ ...input(), donate: "yes" });
  assert.ok(!("error" in plain));
  if ("error" in plain) return;
  assert.equal("donate" in plain, false);
});

test("a video session and a written plan are priced from her day rate", () => {
  const hour = quote({ service: "virtual", spaceIds: [], rooms: 1 });
  assert.equal(hour.laborDays, 0.125);
  assert.equal(hour.laborCents, 7500);
  assert.equal(hour.materialsCents, 0);
  const three = quote({ service: "virtual", spaceIds: [], rooms: 3 });
  assert.equal(three.laborCents, 22500);
  const plan = quote({ service: "diy", spaceIds: [], rooms: 1 });
  assert.equal(plan.laborDays, 0.5);
  assert.equal(plan.laborCents, 30000);
});

test("a bad dollar amount does not become NaN or a blank price", () => {
  assert.equal(formatMoney(60000), "$600");
  assert.equal(formatMoney(Number.NaN), "$0");
  assert.equal(formatMoney(Number.POSITIVE_INFINITY), "$0");
  assert.equal(formatMoney(Number.NEGATIVE_INFINITY), "$0");
  const twelve = readDollars("12");
  assert.equal(twelve.ok, true);
  if (twelve.ok) assert.equal(twelve.cents, 1200);
  const negative = readDollars("-4");
  assert.equal(negative.ok, false);
  if (!negative.ok) assert.equal(negative.error, "Use 0 or more.");
  const letters = readDollars("abc");
  assert.equal(letters.ok, false);
  const huge = readDollars("1500", { maxCents: 100000, high: "Each one should be $1,000 or less." });
  assert.equal(huge.ok, false);
  if (!huge.ok) assert.equal(huge.error, "Each one should be $1,000 or less.");
  const blanked = priceQuote(
    input({ materials: [{ id: "bin-medium", label: "Medium open bin", qty: 1, unitCostCents: Number.NaN }] }),
    settings(),
  );
  assert.equal(blanked.ok, false);
  if (!blanked.ok) assert.equal(blanked.error, "Enter a dollar amount.");
});

test("color order adds a quarter day, and two organizers double the days", () => {
  const plain = quote({});
  const color = quote({ colorOrder: true });
  const one = quote({ organizers: 1 });
  const pair = quote({ organizers: 2 });
  assert.equal(color.laborDays, plain.laborDays + 0.25);
  assert.ok(color.lines.some((line) => line.label === "Color order"));
  assert.equal(one.laborDays, plain.laborDays);
  assert.equal(one.laborCents, plain.laborCents);
  assert.equal(one.lines.some((line) => line.label === "Crew"), false);
  assert.equal(pair.laborDays, plain.laborDays * 2);
  assert.ok(pair.lines.some((line) => line.label === "Crew"));
  const read = parseQuoteInput({ ...input({ colorOrder: true, organizers: 2 }) });
  assert.ok(!("error" in read));
  if ("error" in read) return;
  assert.equal(read.colorOrder, true);
  assert.equal(read.organizers, 2);
});

test("the pace of finished jobs is actual days over quoted days", () => {
  assert.equal(paceFromJobs([{ laborDays: 1, actualDays: 1.5 }]), 1.5);
  assert.equal(paceFromJobs([{ laborDays: 1, actualDays: null }]), null);
  assert.equal(
    paceFromJobs([
      { laborDays: 1, actualDays: 2 },
      { laborDays: 1, actualDays: 1 },
    ]),
    1.5,
  );
});
