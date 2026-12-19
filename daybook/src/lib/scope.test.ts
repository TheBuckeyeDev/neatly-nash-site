import assert from "node:assert/strict";
import test from "node:test";
import { mergeNote } from "./note.ts";
import { DEFAULT_SETTINGS, priceQuote, suggestMaterials, type QuoteInput, type Settings } from "./pricing.ts";
import { parseSettings } from "./records.ts";
import {
  dayRateFromHourly,
  daysLine,
  hourlyCents,
  keepHerTaps,
  scopeFromSight,
  quoteSentence,
  scopeSentence,
  serviceLine,
  sightFill,
  startTasks,
  taskMaterials,
  tasksFromModel,
  tasksFromNote,
  tasksOn,
  toggleTask,
  type ScopeDraft,
} from "./scope.ts";

function rates(overrides: Partial<Settings> = {}): Settings {
  return { ...DEFAULT_SETTINGS, serviceTowns: [...DEFAULT_SETTINGS.serviceTowns], ...overrides };
}

function draft(overrides: Partial<ScopeDraft> = {}): ScopeDraft {
  return {
    service: "reset",
    spaceIds: ["pantry"],
    rooms: 6,
    condition: "typical",
    materials: suggestMaterials({ service: "reset", spaceIds: ["pantry"], rooms: 6 }, rates()),
    tasks: ["contain", "label"],
    ...overrides,
  };
}

function input(scope: ScopeDraft): QuoteInput {
  return {
    service: scope.service,
    spaceIds: scope.spaceIds,
    rooms: scope.rooms,
    condition: scope.condition,
    materials: scope.materials,
    ownedCreditCents: 0,
    town: "Franklin",
    ...(scope.tasks?.includes("donate") ? { donate: true } : {}),
  };
}

test("the hourly figure is the day rate over an 8-hour day", () => {
  assert.equal(hourlyCents(rates()), 7500);
  assert.equal(hourlyCents(rates({ dayRateCents: 65000 })), 8125);
  assert.equal(hourlyCents(rates(), 10), 6000);
});

test("the days line says her day rate, then the hours in her own days", () => {
  assert.deepEqual(daysLine({ laborDays: 1.25, laborCents: 75000 }, rates()), ["Your day rate, $600", "About 10 hours, 1¼ of your days"]);
  assert.deepEqual(daysLine({ laborDays: 1, laborCents: 60000 }, rates()), ["Your day rate, $600", "About 8 hours, one of your days"]);
  assert.deepEqual(daysLine({ laborDays: 1.75, laborCents: 105000 }, rates()), ["Your day rate, $600", "About 14 hours, 1¾ of your days"]);
  assert.deepEqual(daysLine({ laborDays: 1.25, laborCents: 77500 }, rates({ dayRateCents: 61000 })), [
    "Your day rate, $610, rounded up",
    "About 10 hours, 1¼ of your days",
  ]);
});

test("a sure photo names the room and keeps the fullness", () => {
  const seen = { condition: "packed" as const, spaceId: "pantry" as const, understood: "From the photo." };
  const fill = sightFill(seen);
  assert.deepEqual(fill.spaceIds, ["pantry"]);
  assert.equal(fill.condition, "packed");
  assert.deepEqual(scopeFromSight(seen).offer, ["donate"]);
});

test("an unsure photo keeps the fullness and waits for her tap", () => {
  const fill = sightFill({ condition: "no-system", spaceId: null, understood: "From the photo. Tap the room." });
  assert.deepEqual(fill.spaceIds, []);
  assert.equal(fill.condition, "no-system");
  const waiting = draft({ spaceIds: [], condition: "no-system" });
  assert.equal(priceQuote(input(waiting), rates()).ok, false);
  assert.match(scopeSentence(waiting), /^Not sure which room\. Tap the room\./);
  const tapped = { ...waiting, spaceIds: ["pantry" as const] };
  const priced = priceQuote(input(tapped), rates());
  assert.ok(priced.ok);
  if (priced.ok) assert.equal(priced.quote.laborDays, 1.5);
});

test("a neat room does not offer Donate", () => {
  assert.deepEqual(scopeFromSight({ condition: "kept-up", spaceId: "closet" }).offer, []);
});

test("her taps win over a reading", () => {
  const fill = sightFill({ condition: "packed", spaceId: null, understood: "" });
  const kept = keepHerTaps(fill, new Set(["rooms", "condition"]));
  assert.equal(kept.spaceIds, undefined);
  assert.equal(kept.service, undefined);
  assert.equal(kept.condition, undefined);
  assert.deepEqual(keepHerTaps(fill, new Set()), fill);
  const merged = mergeNote({ understood: "", spaceIds: ["closet"], condition: "typical" }, kept);
  assert.deepEqual(merged.spaceIds, ["closet"]);
  assert.equal(merged.condition, "typical");
});

test("a reading starts with the edit, Contain and Label, and keeps her taps", () => {
  assert.deepEqual(startTasks(undefined, [], new Set()), ["donate", "contain", "label"]);
  assert.deepEqual(startTasks(["contain"], ["donate"], new Set()), ["donate", "contain"]);
  assert.deepEqual(startTasks(["contain"], ["donate"], new Set(["donate"])), ["contain"]);
  assert.deepEqual(startTasks(["contain"], [], new Set()), ["contain"]);
});

test("task words come from her note", () => {
  assert.deepEqual(tasksFromNote("Stuffed pantry, sort, contain, and label, and they're donating a lot"), [
    "contain",
    "label",
    "donate",
  ]);
  assert.deepEqual(tasksFromNote("Packed closet in Franklin"), []);
});

test("the chips follow the service and the rooms", () => {
  assert.deepEqual(tasksOn(draft()), ["sort", "contain", "label"]);
  assert.deepEqual(tasksOn(draft({ spaceIds: ["closet"] })), ["sort", "contain", "label", "hang"]);
  assert.deepEqual(tasksOn(draft({ service: "move-in", spaceIds: [] })), ["contain", "label", "unpack"]);
  assert.deepEqual(tasksOn(draft({ tasks: ["donate", "contain", "label"] })), ["donate", "sort", "contain", "label"]);
  assert.deepEqual(tasksOn(draft({ service: "tune-up" })), ["contain", "label", "tune-up"]);
});

test("Hang adds the closet, and taking it off takes the closet out", () => {
  const hung = toggleTask(draft(), "hang", rates());
  assert.deepEqual(hung.spaceIds, ["pantry", "closet"]);
  const back = toggleTask(hung, "hang", rates());
  assert.deepEqual(back.spaceIds, ["pantry"]);
});

test("Unpack is a move-in, and Tune-up is half a day", () => {
  const unpack = toggleTask(draft(), "unpack", rates());
  assert.equal(unpack.service, "move-in");
  assert.equal(unpack.rooms, 6);
  const tune = toggleTask(draft({ condition: "packed" }), "tune-up", rates());
  assert.equal(tune.service, "tune-up");
  assert.deepEqual(tune.spaceIds, ["pantry"]);
  const priced = priceQuote(input(tune), rates());
  assert.ok(priced.ok);
  if (priced.ok) assert.equal(priced.quote.laborDays, 0.75);
  assert.equal(toggleTask(tune, "sort", rates()).service, "reset");
});

test("the edit adds time by fullness, and she can take it back off", () => {
  const base = draft({ condition: "packed" });
  const before = priceQuote(input(base), rates());
  const donating = toggleTask(base, "donate", rates());
  const during = priceQuote(input(donating), rates());
  const removed = toggleTask(donating, "donate", rates());
  const after = priceQuote(input(removed), rates());
  assert.ok(before.ok && during.ok && after.ok);
  if (!before.ok || !during.ok || !after.ok) return;
  assert.equal(before.quote.laborDays, 1.75);
  assert.equal(during.quote.laborDays, 2.25);
  assert.equal(during.quote.laborCents, 135000);
  assert.deepEqual(after.quote, before.quote);
  assert.match(scopeSentence(donating), /Edit, sort, contain, and label\.$/);
});

test("Contain and Label edit the list, and Label is one sheet for the job", () => {
  const settings = rates();
  const noBins = toggleTask(draft(), "contain", settings);
  assert.deepEqual(
    noBins.materials.map((line) => line.id),
    ["labels"],
  );
  const binsBack = toggleTask(noBins, "contain", settings);
  assert.ok(binsBack.materials.some((line) => line.id === "bin-medium"));
  const noLabels = toggleTask(draft(), "label", settings);
  assert.equal(noLabels.materials.some((line) => line.id === "labels"), false);

  const bedroom = suggestMaterials({ service: "reset", spaceIds: ["bedroom"], rooms: 6 }, settings);
  const labelled = taskMaterials(bedroom, ["contain", "label"], settings);
  assert.equal(labelled.filter((line) => line.id === "labels").length, 1);
  assert.equal(labelled.find((line) => line.id === "labels")?.qty, 1);
  assert.deepEqual(taskMaterials(bedroom, undefined, settings), bedroom);
});

test("the card sentence names the room, the fullness, and the work", () => {
  assert.equal(
    scopeSentence(draft({ condition: "packed" })),
    "Pantry. Stuffed, so the day runs long. Sort, contain, and label.",
  );
  assert.equal(
    scopeSentence(draft({ service: "whole-home", spaceIds: [], rooms: 8 })),
    "The whole house, 8 rooms. A normal amount. Sort, contain, and label.",
  );
  assert.equal(
    scopeSentence(draft({ spaceIds: ["pantry", "closet"] })),
    "Pantry and closet. A normal amount. Sort, contain, label, and hang.",
  );
});

test("the service line matches the job", () => {
  assert.equal(serviceLine(draft()), "The Reset is one space put back in order.");
  assert.equal(serviceLine(draft({ spaceIds: ["pantry", "closet"] })), "The Reset puts these spaces back in order.");
  const house = draft({ service: "whole-home", spaceIds: [], rooms: 6 });
  assert.equal(serviceLine(house), "The whole house, room by room.");
  assert.doesNotMatch(serviceLine(house), /one space/);
  assert.doesNotMatch(serviceLine(house), /The Reset is one space/);
});

test("a one-room photo sentence drops once she adds a room", () => {
  const photo = "From the photo. This is a pantry, and it looks a normal amount of stuff.";
  assert.equal(quoteSentence(photo, draft()), photo);
  const added = draft({ spaceIds: ["pantry", "closet"] });
  assert.equal(quoteSentence(photo, added), scopeSentence(added));
  assert.match(quoteSentence(photo, added), /Pantry and closet/);
  const house = draft({ service: "whole-home", spaceIds: [], rooms: 6 });
  assert.match(quoteSentence(photo, house), /6 rooms/);
  assert.doesNotMatch(quoteSentence(photo, house), /pantry/);
});

test("the hourly figure uses the hours in her day, and editing it sets the day rate", () => {
  assert.equal(hourlyCents(rates({ hoursPerDay: 6 })), 10000);
  assert.equal(hourlyCents(rates({ hoursPerDay: 7.5, dayRateCents: 60000 })), 8000);
  assert.equal(dayRateFromHourly(8000, 8), 64000);
  assert.equal(dayRateFromHourly(9000, 6), 54000);
  assert.equal(daysLine({ laborDays: 1.25, laborCents: 75000 }, rates({ hoursPerDay: 6 }))[1], "About 7½ hours, 1¼ of your days");
});

test("hours in her day change the hourly figure, never the price", () => {
  const packed = input(draft({ condition: "packed" }));
  const eight = priceQuote(packed, rates());
  const six = priceQuote(packed, rates({ hoursPerDay: 6 }));
  assert.ok(eight.ok && six.ok);
  if (!eight.ok || !six.ok) return;
  assert.equal(six.quote.totalCents, eight.quote.totalCents);
});

test("rates keep a working day between 4 and 12 hours, and an old book starts at 8", () => {
  const base = { ...rates(), serviceTowns: ["Franklin"] } as Record<string, unknown>;
  delete base.hoursPerDay;
  const old = parseSettings(base);
  assert.ok(!("error" in old));
  if ("error" in old) return;
  assert.equal(old.hoursPerDay, 8);
  const half = parseSettings({ ...base, hoursPerDay: "7.5" });
  assert.equal("error" in half ? null : half.hoursPerDay, 7.5);
  assert.equal("error" in parseSettings({ ...base, hoursPerDay: 3 }), true);
  assert.equal("error" in parseSettings({ ...base, hoursPerDay: 14 }), true);
  assert.equal("error" in parseSettings({ ...base, hoursPerDay: "lots" }), true);
});

test("a model's Contain and Label start on, and its Donate is only offered", () => {
  assert.deepEqual(tasksFromModel(["sort", "label", "donate", "contain"]), { named: ["contain", "label"], offer: ["donate"] });
  assert.deepEqual(tasksFromModel(undefined), { named: [], offer: [] });
  assert.deepEqual(startTasks(["contain"], tasksFromModel(["label"]).named, new Set(["label"])), ["contain"]);
});
