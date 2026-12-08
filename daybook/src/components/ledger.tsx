"use client";

import { useState } from "react";
import { ledger, type Expense } from "../lib/ledger";
import { formatMoney } from "../lib/pricing";
import { spokenDate } from "../lib/connections";

export function LedgerScreen({
  jobs,
  expenses,
  today,
  onAdd,
  onBack,
  onHome,
}: {
  jobs: { id: string; clientName: string; status: string; totalCents: number; paidOn?: string | null }[];
  expenses: Expense[];
  today: string;
  onAdd: (expense: { memo: string; cents: number; category: Expense["category"]; date: string }) => void;
  onBack: () => void;
  onHome: () => void;
}) {
  const books = ledger(jobs, expenses);
  const [memo, setMemo] = useState("");
  const [amount, setAmount] = useState("");
  const [hint, setHint] = useState("");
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
      <h2>The books</h2>
      <p className="figure">{formatMoney(books.leftCents)}</p>
      <p className="say">
        In {formatMoney(books.receivedCents)} · Out {formatMoney(books.spentCents)} · Owed {formatMoney(books.owedCents)}
      </p>
      {books.lines.length === 0 ? <p className="empty">No money recorded yet. A paid visit and a supply receipt both land here.</p> : null}
      {books.lines.map((line) => (
        <article className="job" key={line.id}>
          <h3>{line.name}</h3>
          <p>
            {spokenDate(line.date)} · {line.direction === "in" ? "In" : "Out"}
          </p>
          <strong>
            {line.direction === "out" ? "−" : ""}
            {formatMoney(line.cents)}
          </strong>
        </article>
      ))}
      <form
        className="intake"
        onSubmit={(event) => {
          event.preventDefault();
          const dollars = Number(amount);
          if (memo.trim() === "" || !Number.isFinite(dollars) || dollars <= 0) {
            setHint("Name it and enter the amount.");
            return;
          }
          onAdd({ memo: memo.trim(), cents: Math.round(dollars * 100), category: "supplies", date: today });
          setMemo("");
          setAmount("");
          setHint("");
        }}
      >
        <p className="step-label">Money out</p>
        <input value={memo} onChange={(event) => setMemo(event.target.value)} placeholder="What you bought" aria-label="Expense" />
        <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" placeholder="48.00" aria-label="Amount" />
        {hint ? <p className="warn">{hint}</p> : null}
        <button className="primary" type="submit">
          Record it
        </button>
      </form>
    </section>
  );
}
