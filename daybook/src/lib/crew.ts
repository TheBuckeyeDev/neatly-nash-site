// Who on the crew owns the visit. Passing work moves it to the other person.

export type CrewRole = "owner" | "helper";

export type CrewMember = {
  id: string;
  name: string;
  role: CrewRole;
};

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
    people.push({ id, name, role });
  }
  return people.length > 0 ? people.slice(0, 8) : defaultCrew();
}

export function defaultCrew(): CrewMember[] {
  return [
    { id: CREW_OWNER, name: "You", role: "owner" },
    { id: CREW_HELPER, name: "Riley Green", role: "helper" },
  ];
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
  const people = (crew.length > 0 ? crew : defaultCrew()).slice(0, 8);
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
  if (job.status === "done") return "due";
  if (job.status === "booked" || job.status === "in_progress") return "booked";
  if (job.status === "quoted") return "quoted";
  return "lead";
}
