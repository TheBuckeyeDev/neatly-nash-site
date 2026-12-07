import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_SETTINGS, suggestMaterials } from "./pricing.ts";
import { applyMaterialAdjust, findSource, mergeNote, readNote, sanitizeModelFill } from "./note.ts";

const towns = ["Nashville", "Franklin", "Mount Juliet"];

test("a packed pantry note fills the reset", () => {
  const fill = readNote("Sarah in Franklin. The pantry is packed. She already owns about $20 of bins.", towns);
  assert.equal(fill.clientName, "Sarah");
  assert.equal(fill.town, "Franklin");
  assert.equal(fill.service, "reset");
  assert.deepEqual(fill.spaceIds, ["pantry"]);
  assert.equal(fill.condition, "packed");
  assert.equal(fill.ownedCreditCents, 2000);
  assert.match(fill.understood, /Franklin/);
  assert.match(fill.understood, /\$20 credit/);
});

test("a weekday fix keeps every space it names, and a kids closet is not also a closet", () => {
  const fill = readNote("Weekday fix in Mt. Juliet for the school morning. Kids' closet is packed.", towns);
  assert.equal(fill.service, "weekday-fix");
  assert.equal(fill.town, "Mount Juliet");
  assert.equal(fill.condition, "packed");
  assert.ok(fill.spaceIds?.includes("kids-closet"));
  assert.equal(fill.spaceIds?.includes("closet"), false);
});

test("two rooms without a service keep both", () => {
  const fill = readNote("Pantry and closet in Nashville.", towns);
  assert.equal(fill.service, "reset");
  assert.deepEqual(fill.spaceIds, ["pantry", "closet"]);
  assert.match(fill.understood, /Pantry and Closet/);
});

test("a whole home uses the room count", () => {
  const fill = readNote("Whole home, 8 rooms, Brentwood.", ["Brentwood"]);
  assert.equal(fill.service, "whole-home");
  assert.equal(fill.rooms, 8);
  assert.equal(fill.town, "Brentwood");
  assert.equal(fill.spaceIds, undefined);
});

test("material counts and a no-buy note change the list", () => {
  const settings = { ...DEFAULT_SETTINGS, materialCosts: { ...DEFAULT_SETTINGS.materialCosts } };
  const base = suggestMaterials({ service: "reset", spaceIds: ["pantry"], rooms: 6 }, settings);
  const counted = readNote("Pantry reset. 6 medium bins and two hooks.", towns);
  const adjusted = applyMaterialAdjust(base, { qty: counted.materialQty }, settings);
  assert.equal(adjusted.find((line) => line.id === "bin-medium")?.qty, 6);
  assert.equal(adjusted.find((line) => line.id === "hooks")?.qty, 2);

  const none = readNote("Pantry. Use what they already own.", towns);
  assert.equal(none.skipMaterials, true);
  assert.deepEqual(applyMaterialAdjust(base, { skip: true }, settings), []);
});

test("a dated note keeps the day", () => {
  const fill = readNote("Pantry reset on December 15, 2026.", towns);
  assert.equal(fill.scheduledOn, "2026-12-15");
});

test("a model answer has to use real services, and the note fills what it skips", () => {
  const local = readNote("Sarah in Franklin. Packed pantry.", towns);
  const model = sanitizeModelFill({
    service: "not-a-service",
    town: "Franklin",
    condition: "packed",
    spaceIds: ["pantry", "closet", "garage"],
    understood: "Packed pantry in Franklin.",
    ownedCreditCents: -5,
  });
  assert.equal(model.service, undefined);
  assert.deepEqual(model.spaceIds, ["pantry", "closet", "garage"]);
  assert.equal(model.ownedCreditCents, undefined);
  const merged = mergeNote(local, model);
  assert.equal(merged.service, "reset");
  assert.equal(merged.clientName, "Sarah");
  assert.equal(merged.condition, "packed");
});

test("a lead sentence keeps the name, the number, and where they came from", () => {
  const fill = readNote("Alex in Franklin, 6155550199, from Instagram. The pantry is stuffed.", towns);
  assert.equal(fill.clientName, "Alex");
  assert.equal(fill.town, "Franklin");
  assert.equal(fill.phone, "615-555-0199");
  assert.deepEqual(fill.spaceIds, ["pantry"]);
  assert.equal(fill.condition, "packed");
  assert.equal(findSource("Alex from Instagram"), "instagram");
  assert.equal(findSource("referred by a friend"), "friend");
});

test("an empty note does not invent a job", () => {
  const fill = readNote("call me later", towns);
  assert.equal(fill.service, undefined);
  assert.match(fill.understood, /couldn't tell the space/);
});

test("a model's tasks are kept only when they are real tasks, in chip order", () => {
  const fill = sanitizeModelFill({ service: "reset", spaceIds: ["pantry"], tasks: ["label", "polish", "donate", "sort", 4] });
  assert.deepEqual(fill.tasks, ["sort", "label", "donate"]);
  assert.equal(sanitizeModelFill({ tasks: "donate" }).tasks, undefined);
  assert.equal(sanitizeModelFill({ tasks: [] }).tasks, undefined);
  assert.deepEqual(mergeNote(readNote("Pantry reset.", towns), fill).tasks, ["sort", "label", "donate"]);
});

test("a model that isn't sure of the room leaves the rooms empty for her tap", () => {
  const unsure = sanitizeModelFill({ service: "reset", spaceIds: [], condition: "packed" });
  assert.deepEqual(unsure.spaceIds, []);
  assert.deepEqual(mergeNote(readNote("", towns), unsure).spaceIds, []);
  assert.deepEqual(mergeNote(readNote("Garage reset.", towns), unsure).spaceIds, ["garage"]);
  assert.equal(sanitizeModelFill({ service: "reset", spaceIds: ["attic"] }).spaceIds, undefined);
});
