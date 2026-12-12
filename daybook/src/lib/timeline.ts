// What a client can be shown, and what the owner can pull for a post. Photos stay on the phone.

import { INSTALL_STEPS } from "./install";
import { spaceName } from "./plan";
import { isSpaceId } from "./pricing";
import { shortName } from "./crew";

type Row = { spaceId: string; done: readonly string[]; beforeId?: string; afterId?: string };

export function clientTimeline(clientName: string, checklist: readonly Row[] | undefined): string {
  const who = shortName(clientName) || "This visit";
  const rows = (checklist ?? []).flatMap((row) => {
    if (!isSpaceId(row.spaceId)) return [];
    const steps = INSTALL_STEPS.map((step) => `${step.name} ${row.done.includes(step.id) ? "done" : "still to do"}`).join(", ");
    const photos = [
      row.beforeId ? "before photo on the phone" : "",
      row.afterId ? "after photo on the phone" : "",
    ].filter(Boolean);
    return [`${spaceName(row.spaceId)}: ${steps}${photos.length > 0 ? `. ${photos.join(". ")}` : ""}`];
  });
  if (rows.length === 0) return `${who} No checklist on this visit yet.`;
  return `${who}. ${rows.join(" ")}`;
}

/** A line for a post. The client's name is not in it. */
export function postPull(town: string, checklist: readonly Row[] | undefined): string {
  const place = town.trim() || "a home";
  const done = (checklist ?? []).filter((row) => isSpaceId(row.spaceId) && row.afterId).map((row) => spaceName(row.spaceId));
  if (done.length === 0) return `A ${place} visit. The photos stay on the phone.`;
  return `A ${place} ${done.join(" and ")}. Before and after stay on the phone.`;
}
