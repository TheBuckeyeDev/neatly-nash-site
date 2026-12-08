// The plan for each space: the groups things live in, the words on each label, and the bin each group gets.
// Labels and containers come from the groups. The price still comes only from priceQuote and the product run.

import { SPACES, type SpaceId } from "./pricing";

export const BIN_SIZES = [
  { id: "small", name: "small", material: "bin-small" },
  { id: "medium", name: "medium", material: "bin-medium" },
  { id: "large", name: "large", material: "bin-large" },
  { id: "basket", name: "basket", material: "basket" },
  { id: "none", name: "no bin", material: "" },
] as const;

export type BinSize = (typeof BIN_SIZES)[number]["id"];
export type BinLook = "clear" | "opaque";

export type Group = {
  name: string;
  /** What the label says. Starts as the group's name. */
  label: string;
  bin: BinSize;
  look: BinLook;
  qty: number;
};

export type SpacePlan = {
  spaceId: SpaceId;
  groups: Group[];
  /** Arrange by color inside the groups. Adds a little time. */
  colorOrder?: boolean;
};

const STARTERS: Record<SpaceId, string[]> = {
  pantry: ["Pasta and grains", "Snacks", "Baking", "Breakfast", "Cans and jars"],
  closet: ["Tops", "Bottoms", "Dresses", "Shoes", "Accessories"],
  "kids-closet": ["Everyday clothes", "Pajamas", "Shoes", "Next size up"],
  playroom: ["Building", "Art supplies", "Dolls and figures", "Puzzles and games", "Books"],
  kitchen: ["Everyday dishes", "Cooking tools", "Baking tools", "Food storage", "Cleaning"],
  garage: ["Tools", "Sports", "Garden", "Car care", "Holiday"],
  mudroom: ["Shoes", "Bags", "Coats", "Pet gear"],
  office: ["Paper", "Supplies", "Tech", "Files"],
  other: ["Keep here", "Store"],
  "drop-zone": ["Keys and mail", "Bags", "Going out"],
  laundry: ["Detergent", "Stain care", "Cleaning supplies"],
  linen: ["Sheets", "Towels", "Extra bedding", "Toiletries backstock"],
  bedroom: ["Nightstand", "Dresser", "Under the bed"],
  lunch: ["Lunch boxes", "Snacks", "Water bottles"],
};

/** Food and small things show through clear bins. Clothes, linens, and garage gear go in opaque ones. */
const CLEAR = new Set<SpaceId>(["pantry", "kitchen", "laundry", "lunch", "playroom", "kids-closet", "drop-zone"]);
const LARGE = new Set<SpaceId>(["garage", "linen", "closet", "bedroom", "mudroom"]);
const MAX_GROUPS = 12;

export function starterGroups(spaceId: SpaceId): Group[] {
  const look: BinLook = CLEAR.has(spaceId) ? "clear" : "opaque";
  const bin: BinSize = LARGE.has(spaceId) ? "large" : "medium";
  return (STARTERS[spaceId] ?? []).map((name) => ({ name, label: name, bin, look, qty: 1 }));
}

/** One plan per space on the job, keeping any groups she already wrote. */
export function planFor(spaceIds: readonly SpaceId[], existing: readonly SpacePlan[] = []): SpacePlan[] {
  return [...new Set(spaceIds)].map(
    (spaceId) => existing.find((plan) => plan.spaceId === spaceId) ?? { spaceId, groups: starterGroups(spaceId) },
  );
}

/** The note the household keeps: where things live, the groups, and how full to leave it. */
export function householdNote(plans: readonly SpacePlan[], tuneUpOn = ""): string[] {
  const lines = plans.flatMap((plan) => {
    if (plan.groups.length === 0) return [];
    const groups = plan.groups.map((group) => group.name.toLowerCase()).join(", ");
    const color = plan.colorOrder ? " Things sit by color inside each group." : "";
    return [`${spaceName(plan.spaceId)}: ${groups}.${color} Keep it about 80% full so it stays easy.`];
  });
  if (lines.length === 0) return [];
  return ["Where things live now:", ...lines, ...(tuneUpOn ? [`A tune-up on ${tuneUpOn} keeps it that way.`] : [])];
}

export function spaceName(spaceId: SpaceId): string {
  return SPACES.find((space) => space.id === spaceId)?.name ?? "Room";
}

/** Every label to print, space by space, as she'd type them into a label maker. */
export function labelList(plans: readonly SpacePlan[]): { space: string; labels: string[] }[] {
  return plans
    .map((plan) => ({
      space: spaceName(plan.spaceId),
      labels: plan.groups.flatMap((group) => Array.from({ length: group.bin === "none" ? 1 : group.qty }, () => group.label.trim() || group.name)),
    }))
    .filter((row) => row.labels.length > 0);
}

export function labelText(plans: readonly SpacePlan[]): string {
  return labelList(plans)
    .map((row) => [row.space, ...row.labels].join("\n"))
    .join("\n\n");
}

/** "6 clear medium bins for snacks, baking, and breakfast." One line per kind of bin. */
export function productLines(plans: readonly SpacePlan[]): string[] {
  const kinds = new Map<string, { count: number; groups: string[]; bin: BinSize; look: BinLook }>();
  for (const plan of plans) {
    for (const group of plan.groups) {
      if (group.bin === "none" || group.qty < 1) continue;
      const key = `${group.look}|${group.bin}`;
      const kind = kinds.get(key) ?? { count: 0, groups: [], bin: group.bin, look: group.look };
      kind.count += group.qty;
      kind.groups.push(group.name.toLowerCase());
      kinds.set(key, kind);
    }
  }
  return [...kinds.values()].map((kind) => {
    const noun = kind.bin === "basket" ? (kind.count === 1 ? "basket" : "baskets") : `${kind.bin} ${kind.count === 1 ? "bin" : "bins"}`;
    return `${kind.count} ${kind.look} ${noun} for ${listOf(kind.groups)}.`;
  });
}

/** How many of each bin the plan needs, by the product list's material ids. */
export function binCounts(plans: readonly SpacePlan[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const plan of plans) {
    for (const group of plan.groups) {
      const material = BIN_SIZES.find((size) => size.id === group.bin)?.material;
      if (!material || group.qty < 1) continue;
      counts[material] = (counts[material] ?? 0) + group.qty;
    }
  }
  return counts;
}

export function cleanPlan(value: unknown): SpacePlan[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const plans: SpacePlan[] = [];
  for (const raw of value.slice(0, SPACES.length)) {
    if (!raw || typeof raw !== "object") continue;
    const body = raw as Record<string, unknown>;
    const spaceId = SPACES.find((space) => space.id === body.spaceId)?.id;
    if (!spaceId || plans.some((plan) => plan.spaceId === spaceId)) continue;
    const groups: Group[] = [];
    for (const item of Array.isArray(body.groups) ? body.groups.slice(0, MAX_GROUPS) : []) {
      if (!item || typeof item !== "object") continue;
      const group = item as Record<string, unknown>;
      const name = typeof group.name === "string" ? group.name.trim().slice(0, 40) : "";
      if (name === "") continue;
      const label = typeof group.label === "string" && group.label.trim() !== "" ? group.label.trim().slice(0, 40) : name;
      const bin = BIN_SIZES.find((size) => size.id === group.bin)?.id ?? "medium";
      const look: BinLook = group.look === "opaque" ? "opaque" : "clear";
      const qty = Number(group.qty);
      groups.push({ name, label, bin, look, qty: Number.isInteger(qty) && qty >= 0 && qty <= 24 ? qty : 1 });
    }
    plans.push(body.colorOrder === true ? { spaceId, groups, colorOrder: true } : { spaceId, groups });
  }
  return plans;
}

function listOf(items: string[]): string {
  const unique = [...new Set(items)];
  if (unique.length <= 1) return unique[0] ?? "";
  if (unique.length === 2) return `${unique[0]} and ${unique[1]}`;
  return `${unique.slice(0, -1).join(", ")}, and ${unique[unique.length - 1]}`;
}
