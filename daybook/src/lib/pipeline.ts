// The book of people, grouped by where the work stands. More than the day on Home.

export type PipelinePerson = {
  id: string;
  name: string;
  town: string;
  notes: string;
  reached: boolean;
};

export type PipelineJob = {
  id: string;
  clientId?: string;
  clientName: string;
  status: string;
  totalCents: number;
  scheduledOn: string | null;
  paidOn?: string | null;
};

export type PipelineStage = "lead" | "quoted" | "booked" | "due" | "past";

const STAGE_NAME: Record<PipelineStage, string> = {
  lead: "Lead",
  quoted: "Quoted",
  booked: "Booked",
  due: "Due",
  past: "Past",
};

export function pipeline(clients: readonly PipelinePerson[], jobs: readonly PipelineJob[]) {
  const stages = (["lead", "quoted", "booked", "due", "past"] as const).map((id) => {
    const people = clients
      .map((person) => ({ person, job: latestJob(person, jobs) }))
      .filter((row) => stageOf(row.person, row.job) === id)
      .map((row) => ({
        id: row.person.id,
        name: row.person.name,
        line: row.job?.scheduledOn || row.person.town || "No day",
        cents: row.job?.totalCents ?? 0,
        next: nextOf(row.person, row.job),
      }));
    return {
      id,
      name: STAGE_NAME[id],
      count: people.length,
      cents: people.reduce((sum, person) => sum + person.cents, 0),
      people,
    };
  });
  return {
    count: clients.length,
    openCents: stages.filter((stage) => stage.id !== "past").reduce((sum, stage) => sum + stage.cents, 0),
    stages,
  };
}

function latestJob(person: PipelinePerson, jobs: readonly PipelineJob[]): PipelineJob | null {
  const mine = jobs.filter((job) => job.clientId === person.id || job.clientName === person.name);
  if (mine.length === 0) return null;
  return [...mine].sort((a, b) => (b.scheduledOn ?? "").localeCompare(a.scheduledOn ?? ""))[0];
}

function stageOf(person: PipelinePerson, job: PipelineJob | null): PipelineStage {
  if (!job || job.status === "lead") return "lead";
  if (job.paidOn || (job.status === "done" && job.paidOn)) return "past";
  if (job.paidOn) return "past";
  if (job.status === "done") return "due";
  if (job.status === "booked" || job.status === "in_progress") return "booked";
  if (job.status === "quoted" || job.status === "walkthrough") return "quoted";
  if (!person.reached) return "lead";
  return "quoted";
}

function nextOf(person: PipelinePerson, job: PipelineJob | null): string {
  if (!job) return person.reached ? "Price a room" : "Call them";
  if (job.status === "lead") return "Price it";
  if (job.paidOn) return "Past";
  if (job.status === "done") return "Collect";
  if (job.status === "booked" || job.status === "in_progress") return "On the books";
  if (job.status === "quoted" || job.status === "walkthrough") return "Book a day";
  return "Follow up";
}
