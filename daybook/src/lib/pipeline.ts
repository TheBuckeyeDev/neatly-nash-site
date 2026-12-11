// The book of people, grouped by where the work stands. More than the day on Home.

import { STAGES, clientFace, jobFace, type Face, type Stage } from "./jobstate";

export type PipelinePerson = {
  id: string;
  name: string;
  phone: string;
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
  depositOn?: string | null;
  sentAt?: string | null;
  onCalendar?: boolean;
  phone?: string;
  email?: string;
  nudge?: boolean;
};

export type PipelineStage = Stage;

export function pipeline(clients: readonly PipelinePerson[], jobs: readonly PipelineJob[], today: string) {
  const rows = clients.map((person) => ({ person, face: clientFace(person, jobs, today) }));
  const stages = STAGES.map(({ id, name }) => {
    const people = rows
      .filter((row) => row.face.stage === id)
      .map((row) => ({
        id: row.person.id,
        name: row.person.name,
        line: row.face.job?.scheduledOn || row.person.town || "No day",
        cents: row.face.job?.totalCents ?? 0,
        status: row.face.statusText,
        next: row.face.nextAction,
      }));
    return {
      id,
      name,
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

/** Business, Bookings: every job with its stage, status, and next step, and how many sit in each stage. */
export function bookings<T extends PipelineJob>(jobs: readonly T[], today: string) {
  const rows = jobs.map((job) => ({ job, face: jobFace(job, today) as Face }));
  return {
    rows,
    stages: STAGES.map(({ id, name }) => ({ id, name, count: rows.filter((row) => row.face.stage === id).length })).filter((stage) => stage.count > 0),
  };
}
