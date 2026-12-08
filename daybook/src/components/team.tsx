"use client";

import { useState } from "react";
import { MAX_CREW, workflow, type CrewMember } from "../lib/crew";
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
  onAdd: (name: string, phone: string, code: string) => string | null;
  onCopy: (line: string) => void;
  onBack: () => void;
  onHome: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState("");
  const board = workflow(
    jobs.map((job) => ({ ...job, totalCents: workCents(job) })),
    crew,
  );
  const owner = board.people.find((person) => person.role === "owner") ?? board.people[0];
  const helpers = board.people.filter((person) => person.role === "helper");
  const stages = board.stages.filter((stage) => stage.rows.length > 0 && stage.id === "booked");

  function add() {
    const error = onAdd(name, phone, code);
    if (error) {
      setProblem(error);
      return;
    }
    setName("");
    setPhone("");
    setCode("");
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
          <label className={`field${problem.includes("code") || problem.includes("numbers") ? " bad" : ""}`}>
            <span>A 4-number code only they know</span>
            <input value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" autoComplete="off" aria-label="A 4-number code only they know" />
          </label>
          {problem ? (
            <p className="field-error" role="alert">
              {problem}
            </p>
          ) : null}
          <p className="note-line">They see only the visits you pass them: first name, town, day, and rooms. Never prices.</p>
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
        <p className="note-line">Add a helper and you can pass them a visit. They get a text, and the job stays on your Home with their name.</p>
      ) : stages.length === 0 ? (
        <p className="note-line">No visits to pass yet. Booked visits show up here.</p>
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
