// Who on the crew owns the visit. Passing work moves it to the other person.

import { isBooked, isFinished, isQuote } from "./jobstate";
import { cleanUsername, looksLikeHash, looksLikeSalt, memberHasLogin } from "./auth";
import { INSTALL_STEPS } from "./install";
import { spaceName } from "./plan";
import { isSpaceId } from "./pricing";
import { PRODUCT_NAME } from "./product";

export type CrewRole = "owner" | "helper";

export type CrewMember = {
  id: string;
  name: string;
  role: CrewRole;
  /** Where the visit text goes. Never shown to clients. */
  phone?: string;
  /** Four numbers. Older books only. Sign-in is a username and password. */
  passcode?: string;
  username?: string;
  passwordSalt?: string;
  passwordHash?: string;
};

export { memberHasLogin };

export const MAX_CREW = 8;

export const CREW_OWNER = "f6666666-6666-4666-8666-666666666661";
export const CREW_HELPER = "f6666666-6666-4666-8666-666666666662";

export function cleanCrew(value: unknown): CrewMember[] {
  if (!Array.isArray(value)) return defaultCrew();
  const people: CrewMember[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const body = item as Record<string, unknown>;
    const id = typeof body.id === "string" && /^[0-9a-f-]{36}$/i.test(body.id) ? body.id : "";
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
    const role = body.role === "helper" ? "helper" : body.role === "owner" ? "owner" : "";
    if (!id || name === "" || role === "") continue;
    const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 40) : "";
    const passcode = typeof body.passcode === "string" && /^\d{4}$/.test(body.passcode) ? body.passcode : "";
    const username = cleanUsername(body.username);
    const passwordSalt = looksLikeSalt(body.passwordSalt) ? body.passwordSalt : "";
    const passwordHash = looksLikeHash(body.passwordHash) ? body.passwordHash : "";
    const login = username && passwordSalt && passwordHash ? { username, passwordSalt, passwordHash } : {};
    people.push({ id, name, role, ...(phone ? { phone } : {}), ...(passcode ? { passcode } : {}), ...login });
  }
  return people.length > 0 ? people.slice(0, MAX_CREW) : defaultCrew();
}

export function defaultCrew(): CrewMember[] {
  return [
    { id: CREW_OWNER, name: "You", role: "owner" },
    { id: CREW_HELPER, name: "Riley Green", role: "helper" },
  ];
}

/** Drops password hashes, salts, and passcodes from a shelf JSON string. */
export function stripShelfSecrets(raw: string): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return raw;
  const shelf = { ...(parsed as Record<string, unknown>) };
  if (!Array.isArray(shelf.crew)) return JSON.stringify(shelf);
  shelf.crew = shelf.crew.map((item) => {
    if (!item || typeof item !== "object") return item;
    const member = { ...(item as Record<string, unknown>) };
    delete member.passwordSalt;
    delete member.passwordHash;
    delete member.passcode;
    return member;
  });
  return JSON.stringify(shelf);
}

/** What a helper needs to do the visit, and nothing about the money or how to reach the client. */
export type HelperVisit = {
  id: string;
  client: string;
  town: string;
  day: string | null;
  startsAt: string | null;
  endsAt: string | null;
  rooms: string[];
  notes: string;
  done: boolean;
  /** The install list for this visit. Names only. No prices. */
  steps: HelperStep[];
};

export type HelperStep = { space: string; name: string; done: boolean };

export type VisitJob = {
  id: string;
  clientName: string;
  town: string;
  status: string;
  scheduledOn: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  notes: string;
  assigneeId?: string | null;
  paidOn?: string | null;
  rooms?: string[];
  checklist?: { spaceId: string; done: readonly string[] }[];
};

/** A name with no code signs in with the tap. A name with a code needs those four numbers. */
export function passcodeMatches(member: { passcode?: string }, typed: string): boolean {
  if (!member.passcode) return true;
  return member.passcode === typed.trim();
}

/** "Sam Reyes" becomes "Sam R." so a text or a helper's screen carries no full name. */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] ?? "";
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

export function helperVisits(jobs: readonly VisitJob[], crew: readonly CrewMember[], memberId: string): HelperVisit[] {
  return jobs
    .filter((job) => assignedTo(job, crew) === memberId && !job.paidOn)
    .filter((job) => isBooked(job) || isFinished(job))
    .slice()
    .sort((a, b) => `${a.scheduledOn ?? "9999"}${a.startsAt ?? ""}`.localeCompare(`${b.scheduledOn ?? "9999"}${b.startsAt ?? ""}`))
    .map((job) => ({
      id: job.id,
      client: shortName(job.clientName),
      town: job.town,
      day: job.scheduledOn,
      startsAt: job.startsAt ?? null,
      endsAt: job.endsAt ?? null,
      rooms: job.rooms ?? [],
      notes: job.notes.replace(/\$\s?[\d,]+(\.\d+)?/g, "").replace(/\s{2,}/g, " ").trim(),
      done: isFinished(job),
      steps: (job.checklist ?? []).flatMap((row) => {
        if (!isSpaceId(row.spaceId)) return [];
        const space = spaceName(row.spaceId);
        return INSTALL_STEPS.map((step) => ({ space, name: step.name, done: row.done.includes(step.id) }));
      }),
    }));
}

/** The text a helper gets: who, when, where, and what rooms. No price, phone, or last name. */
export function visitText(
  helper: Pick<CrewMember, "name">,
  visit: Pick<HelperVisit, "client" | "town" | "rooms">,
  when: string,
  business = "",
): string {
  const first = helper.name.trim().split(/\s+/)[0] || "there";
  const rooms = visit.rooms.length > 0 ? ` ${visit.rooms.join(", ")}.` : "";
  const where = visit.town ? ` in ${visit.town}` : "";
  const from = business.trim() ? ` for ${business.trim()}` : "";
  return `Hi ${first}, you have a visit${from}: ${visit.client}${where}, ${when}.${rooms} Open ${PRODUCT_NAME} to see it and mark it done.`;
}

export type WorkJob = {
  id: string;
  clientName: string;
  status: string;
  totalCents: number;
  scheduledOn: string | null;
  assigneeId?: string | null;
  paidOn?: string | null;
};

export type WorkStage = "lead" | "quoted" | "booked" | "due" | "paid";

export function assignedTo(job: { assigneeId?: string | null }, crew: readonly CrewMember[]): string {
  const people = (crew.length > 0 ? crew : defaultCrew()).slice(0, MAX_CREW);
  const ownerId = people.find((member) => member.role === "owner")?.id ?? people[0]?.id ?? "";
  if (job.assigneeId && people.some((member) => member.id === job.assigneeId)) return job.assigneeId;
  return ownerId;
}

export function workflow(jobs: readonly WorkJob[], crew: readonly CrewMember[]) {
  const people = (crew.length > 0 ? crew : defaultCrew()).slice(0, 8);
  const rows = jobs.map((job) => ({
    id: job.id,
    name: job.clientName,
    cents: job.totalCents,
    when: job.scheduledOn,
    stage: stageOf(job),
    assigneeId: assignedTo(job, people),
  }));
  const open = rows.filter((row) => row.stage !== "paid");
  return {
    people: people.map((member) => {
      const mine = open.filter((row) => row.assigneeId === member.id);
      return {
        id: member.id,
        name: member.name,
        role: member.role,
        open: mine.length,
        cents: mine.reduce((sum, row) => sum + row.cents, 0),
      };
    }),
    stages: (["lead", "quoted", "booked", "due", "paid"] as const).map((id) => ({
      id,
      name: STAGE_NAME[id],
      rows: rows.filter((row) => row.stage === id),
    })),
    openCents: open.reduce((sum, row) => sum + row.cents, 0),
  };
}

const STAGE_NAME: Record<WorkStage, string> = {
  lead: "Lead",
  quoted: "Quoted",
  booked: "Booked",
  due: "Due",
  paid: "Paid",
};

function stageOf(job: WorkJob): WorkStage {
  if (job.paidOn) return "paid";
  if (isFinished(job)) return "due";
  if (isBooked(job)) return "booked";
  if (isQuote(job)) return "quoted";
  return "lead";
}
