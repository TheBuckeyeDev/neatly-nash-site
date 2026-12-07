"use client";

import { workflow, type CrewMember } from "../lib/crew";
import { formatMoney } from "../lib/pricing";
import { spokenDate } from "../lib/connections";

export function TeamScreen({
  jobs,
  crew,
  onAssign,
  onBack,
  onHome,
}: {
  jobs: { id: string; clientName: string; status: string; totalCents: number; scheduledOn: string | null; assigneeId?: string | null; paidOn?: string | null }[];
  crew: CrewMember[];
  onAssign: (jobId: string, memberId: string) => void;
  onBack: () => void;
  onHome: () => void;
}) {
  const board = workflow(jobs, crew);
  const owner = board.people.find((person) => person.role === "owner") ?? board.people[0];
  const helper = board.people.find((person) => person.role === "helper");
  return (
    <section className="today">
      <div className="back-row">
        <button className="text-btn" type="button" onClick={onBack}>
          Back
        </button>
        <button className="text-btn" type="button" onClick={onHome}>
          Home
        </button>
      </div>
      <h2>The crew</h2>
      <p className="say">{formatMoney(board.openCents)} of work is still open.</p>
      <div className="home-board">
        {board.people.map((person) => (
          <article key={person.id}>
            <h3>{person.name}</h3>
            <p>
              {person.role === "owner" ? "Runs the book" : "On the visits"} · {person.open} open
            </p>
            <strong>{formatMoney(person.cents)}</strong>
          </article>
        ))}
      </div>
      {board.stages
        .filter((stage) => stage.rows.length > 0 && stage.id !== "paid")
        .map((stage) => (
          <div key={stage.id}>
            <p className="step-label">{stage.name}</p>
            {stage.rows.map((row) => {
              const who = board.people.find((person) => person.id === row.assigneeId);
              const other = who?.id === helper?.id ? owner : helper;
              return (
                <article className="job" key={row.id}>
                  <h3>{row.name}</h3>
                  <p>
                    {who?.name ?? "You"}
                    {row.when ? ` · ${spokenDate(row.when)}` : ""}
                  </p>
                  <strong>{formatMoney(row.cents)}</strong>
                  {other ? (
                    <button className="secondary" type="button" onClick={() => onAssign(row.id, other.id)}>
                      Pass to {other.name}
                    </button>
                  ) : null}
                </article>
              );
            })}
          </div>
        ))}
    </section>
  );
}
