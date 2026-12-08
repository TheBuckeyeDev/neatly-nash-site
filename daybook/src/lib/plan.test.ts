import assert from "node:assert/strict";
import test from "node:test";
import { binCounts, cleanPlan, householdNote, labelList, labelText, planFor, productLines, starterGroups } from "./plan.ts";

test("each space starts with groups she can keep or change, and the bins fit the room", () => {
  const pantry = starterGroups("pantry");
  assert.deepEqual(
    pantry.map((group) => group.name),
    ["Pasta and grains", "Snacks", "Baking", "Breakfast", "Cans and jars"],
  );
  assert.equal(pantry.every((group) => group.look === "clear" && group.bin === "medium" && group.label === group.name), true);
  assert.equal(starterGroups("garage").every((group) => group.look === "opaque" && group.bin === "large"), true);
});

test("a plan keeps the groups she wrote and adds starters for new spaces", () => {
  const mine = [{ spaceId: "pantry" as const, groups: [{ name: "Snacks", label: "Kid snacks", bin: "small" as const, look: "clear" as const, qty: 2 }] }];
  const plans = planFor(["pantry", "linen", "pantry"], mine);
  assert.equal(plans.length, 2);
  assert.equal(plans[0]?.groups[0]?.label, "Kid snacks");
  assert.equal(plans[1]?.spaceId, "linen");
});

test("the label list says what each label says, one per bin", () => {
  const plans = [
    {
      spaceId: "pantry" as const,
      groups: [
        { name: "Snacks", label: "Snacks", bin: "medium" as const, look: "clear" as const, qty: 2 },
        { name: "Baking", label: "Baking", bin: "none" as const, look: "clear" as const, qty: 0 },
      ],
    },
  ];
  assert.deepEqual(labelList(plans), [{ space: "Pantry", labels: ["Snacks", "Snacks", "Baking"] }]);
  assert.equal(labelText(plans), "Pantry\nSnacks\nSnacks\nBaking");
});

test("the product list reads like a shopping list and counts bins by size", () => {
  const plans = planFor(["pantry"]);
  assert.deepEqual(productLines(plans), ["5 clear medium bins for pasta and grains, snacks, baking, breakfast, and cans and jars."]);
  plans[0]!.groups[0] = { ...plans[0]!.groups[0]!, bin: "large", look: "opaque", qty: 1 };
  assert.equal(productLines(plans).length, 2);
  assert.deepEqual(binCounts(plans), { "bin-large": 1, "bin-medium": 4 });
});

test("the household note says where things live and to leave room", () => {
  const note = householdNote(
    [{ spaceId: "pantry", groups: starterGroups("pantry").slice(0, 2), colorOrder: true }],
    "Thursday, March 12",
  );
  assert.match(note[1] ?? "", /Pantry: pasta and grains, snacks\./);
  assert.match(note[1] ?? "", /by color/);
  assert.match(note[1] ?? "", /80% full/);
  assert.match(note.at(-1) ?? "", /Thursday, March 12/);
  assert.deepEqual(householdNote([]), []);
});

test("a broken plan on the shelf is cleaned, not trusted", () => {
  const cleaned = cleanPlan([
    { spaceId: "pantry", groups: [{ name: " Snacks ", bin: "giant", look: "neon", qty: 99 }, { name: "" }], colorOrder: true },
    { spaceId: "pantry", groups: [] },
    { spaceId: "moon", groups: [] },
  ]);
  assert.deepEqual(cleaned, [
    { spaceId: "pantry", groups: [{ name: "Snacks", label: "Snacks", bin: "medium", look: "clear", qty: 1 }], colorOrder: true },
  ]);
  assert.equal(cleanPlan("nope"), undefined);
});
