"use client";

import { useState } from "react";
import { MAX_CREW, workflow, type CrewMember } from "../lib/crew";
import { EMPTY } from "../lib/empty";
import { bookTotals, workCents } from "../lib/money";
import { formatMoney } from "../lib/pricing";
import { spokenDate } from "../lib/connections";

type TeamJob = {
  id: string;
  clientName: string;
  status: string;
  totalCents: number;
  laborCents?: number;
  scheduledOn: string | null;
  assigneeId?: string | null;
  paidOn?: string | null;
  depositOn?: string | null;
};

export function TeamScreen({
  jobs,
  crew,
  passed,
  passText,
  onAssign,
  onUndo,
  onAdd,
  onCopy,
  onBack,
  onHome,
}: {
  jobs: TeamJob[];
  crew: CrewMember[];
  passed: { jobId: string; memberId: string } | null;
  passText: (jobId: string, memberId: string) => { href: string | null; body: string };
  onAssign: (jobId: string, memberId: string) => void;
  onUndo: () => void;
  onAdd: (name: string, phone: string, username: string, password: string) => Promise<string | null>;
  onCopy: (line: string) => void;
  onBack: () => void;
  onHome: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState("");
  const board = workflow(
    jobs.map((job) => ({ ...job, totalCents: workCents(job) })),
    crew,
  );
  const owner = board.people.find((person) => person.role === "owner") ?? board.people[0];
  const helpers = board.people.filter((person) => person.role === "helper");
  const stages = board.stages.filter((stage) => stage.rows.length > 0 && stage.id === "booked");

  async function add() {
    const error = await onAdd(name, phone, username, password);
    if (error) {
      setProblem(error);
      return;
    }
    setName("");
    setPhone("");
    setUsername("");
    setPassword("");
    setProblem("");
    setAdding(false);
  }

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
      <p className="say">{bookTotals(jobs).line}.</p>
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

      {adding ? (
        <form
          className="helper-add"
          onSubmit={(event) => {
            event.preventDefault();
            add();
          }}
        >
          <label className={`field${problem.includes("name") || problem.includes("crew") ? " bad" : ""}`}>
            <span>Their name</span>
            <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="off" autoFocus />
          </label>
          <label className={`field${problem.includes("phone") ? " bad" : ""}`}>
            <span>Their cell, for visit texts</span>
            <input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" autoComplete="off" />
          </label>
          <label className={`field${problem.includes("username") || problem.includes("letter") ? " bad" : ""}`}>
            <span>Their username</span>
            <input value={username} onChange={(event) => setUsername(event.target.value)} autoCapitalize="none" autoComplete="off" aria-label="Their username" />
          </label>
          <label className={`field${problem.includes("password") || problem.includes("characters") ? " bad" : ""}`}>
            <span>Their password</span>
            <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete="new-password" aria-label="Their password" />
          </label>
          {problem ? (
            <p className="field-error" role="alert">
              {problem}
            </p>
          ) : null}
          <p className="note-line">They sign in with these and see only the visit you pass, never the prices.</p>
          <div className="gate-choices">
            <button className="primary" type="submit">
              Add to the crew
            </button>
            <button className="text-btn" type="button" onClick={() => setAdding(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : board.people.length < MAX_CREW ? (
        <button className="secondary" type="button" onClick={() => setAdding(true)}>
          Add a helper
        </button>
      ) : null}

      {helpers.length === 0 ? (
        <p className="note-line">{EMPTY.crew}</p>
      ) : stages.length === 0 ? (
        <p className="note-line">{EMPTY.crewVisits}</p>
      ) : (
        stages.map((stage) => (
          <div key={stage.id}>
            <p className="step-label">Booked visits</p>
            {stage.rows.map((row) => {
              const who = board.people.find((person) => person.id === row.assigneeId);
              const others = board.people.filter((person) => person.id !== row.assigneeId && (person.role === "helper" || person.id === owner?.id));
              const justPassed = passed?.jobId === row.id;
              const text = justPassed && passed ? passText(row.id, passed.memberId) : null;
              const to = who?.name.split(" ")[0] ?? "them";
              return (
                <article className="job" key={row.id}>
                  <h3>{row.name}</h3>
                  <p>
                    {who?.name ?? "You"}
                    {row.when ? ` · ${spokenDate(row.when)}` : ""}
                  </p>
                  <strong>{formatMoney(row.cents)}</strong>
                  {justPassed && text ? (
                    <div className="answer" role="status">
                      <p>
                        {who?.role === "helper" ? `Passed to ${to}. It stays on your Home with their name.` : "Back with you."}
                      </p>
                      <div className="answer-actions">
                        {who?.role === "helper" && text.href ? (
                          <a className="primary" href={text.href}>
                            Text {to} the visit
                          </a>
                        ) : who?.role === "helper" ? (
                          <button className="secondary" type="button" onClick={() => onCopy(text.body)}>
                            Copy the visit text
                          </button>
                        ) : null}
                        <button className="text-btn" type="button" onClick={onUndo}>
                          Undo
                        </button>
                      </div>
                    </div>
                  ) : (
                    others.map((other) => (
                      <button className="secondary" type="button" key={other.id} onClick={() => onAssign(row.id, other.id)}>
                        {other.id === owner?.id ? "Take it back" : `Pass to ${other.name.split(" ")[0]}`}
                      </button>
                    ))
                  )}
                </article>
              );
            })}
          </div>
        ))
      )}
    </section>
  );
}
