"use client";

import { useState } from "react";
import { assignedTo, MAX_CREW, workflow, type CrewMember } from "../lib/crew";
import { textOnPhone } from "../lib/handoff";
import { PRODUCT_NAME } from "../lib/product";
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
  onAdd: (name: string, phone: string) => Promise<string | null>;
  onCopy: (line: string) => void;
  onBack: () => void;
  onHome: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [problem, setProblem] = useState("");
  const totals = bookTotals(jobs, crew, (job) => assignedTo(job, crew));
  const board = workflow(
    jobs.map((job) => ({ ...job, totalCents: workCents(job) })),
    crew,
  );
  const people = board.people.map((person) => {
    const open = totals.people.find((row) => row.id === person.id);
    return open ? { ...person, open: open.open, cents: open.cents } : person;
  });
  const owner = people.find((person) => person.role === "owner") ?? people[0];
  const helpers = people.filter((person) => person.role === "helper");
  const stages = board.stages.filter((stage) => stage.rows.length > 0 && stage.id === "booked");

  async function add() {
    const error = await onAdd(name, phone);
    if (error) {
      setProblem(error);
      return;
    }
    const first = name.trim().split(/\s+/)[0] || "there";
    const link = typeof window !== "undefined" ? window.location.origin : "";
    const invite = `Hi ${first}, you're invited to ${PRODUCT_NAME}. Open ${link} and make your own login.`;
    const sms = textOnPhone(phone, invite);
    const phoneDevice = typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (phoneDevice && sms) window.location.href = sms;
    else if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(`${invite}\n${phone.trim()}`);
    }
    setName("");
    setPhone("");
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
      <p className="say">{totals.line}.</p>
      <p className="note-line">{totals.bookedLabel}</p>
      <p className="note-line">{totals.waitingLabel}</p>
      <div className="home-board">
        {people.map((person) => (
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
          <label className={`field${problem.includes("phone") || problem.includes("number") ? " bad" : ""}`}>
            <span>Their cell</span>
            <input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" autoComplete="off" aria-label="Their cell" />
          </label>
          {problem ? (
            <p className="field-error" role="alert">
              {problem}
            </p>
          ) : null}
          <p className="note-line">This texts them a link to make their own login. They see only the visit you assign, never the prices.</p>
          <div className="gate-choices">
            <button className="primary" type="submit">
              Send an invite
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
              const who = people.find((person) => person.id === row.assigneeId);
              const others = people.filter((person) => person.id !== row.assigneeId && (person.role === "helper" || person.id === owner?.id));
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
                        {other.id === owner?.id ? "Reassign to me" : `Assign to ${other.name.split(" ")[0]}`}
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
