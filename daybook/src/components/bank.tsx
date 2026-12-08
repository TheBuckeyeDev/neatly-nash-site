"use client";

import { useState } from "react";
import { cleanDeposits, matchDeposits, type BankDeposit, type DepositMatch, type MatchJob } from "../lib/bank";
import { formatMoney } from "../lib/pricing";
import { PRODUCT_NAME } from "../lib/product";
import { usePayAccounts } from "./pay";

type PlaidHandler = { open: () => void; destroy?: () => void };
type PlaidLink = {
  create: (options: {
    token: string;
    onSuccess: (publicToken: string, metadata: { institution?: { name?: string } | null }) => void;
    onExit: (error: unknown) => void;
  }) => PlaidHandler;
};

const PLAID_SCRIPT = "https://cdn.plaid.com/link/v2/stable/link-initialize.js";

/** Her bank through Plaid Link. Hidden when the server has no Plaid keys. Matching runs here, on the phone. */
export function BankRow({
  jobs,
  today,
  onMatch,
}: {
  jobs: readonly MatchJob[];
  today: string;
  onMatch: (match: DepositMatch) => void;
}) {
  const { status, refresh } = usePayAccounts();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [deposits, setDeposits] = useState<BankDeposit[] | null>(null);
  const [recorded, setRecorded] = useState<Set<string>>(new Set());
  if (!status.available.plaid) return null;
  const account = status.accounts.find((item) => item.provider === "plaid") ?? null;
  const matches = deposits ? matchDeposits(jobs, deposits).filter((item) => !recorded.has(item.deposit.id)) : [];
  const matchedIds = new Set(matches.map((item) => item.deposit.id));
  const unmatched = deposits ? deposits.filter((item) => !matchedIds.has(item.id) && !recorded.has(item.id)) : [];

  async function connect() {
    setBusy(true);
    setMessage("");
    try {
      const started = await fetch("/api/bank/link-token", { method: "POST", headers: { accept: "application/json" } });
      const body = (await started.json().catch(() => null)) as { linkToken?: string; error?: string } | null;
      if (!started.ok || !body?.linkToken) throw new Error(body?.error ?? "Plaid didn't start. Try again.");
      const plaid = await loadPlaid();
      const handler = plaid.create({
        token: body.linkToken,
        onSuccess: (publicToken, metadata) => {
          void fetch("/api/bank/exchange", {
            method: "POST",
            headers: { "content-type": "application/json", accept: "application/json" },
            body: JSON.stringify({ publicToken, institution: metadata.institution?.name ?? "" }),
          })
            .then(async (response) => {
              const done = (await response.json().catch(() => null)) as { label?: string; error?: string } | null;
              setMessage(response.ok ? `${done?.label ?? "Your bank"} is connected. Check deposits to match them to jobs.` : done?.error ?? "Plaid didn't finish.");
              refresh();
            })
            .finally(() => setBusy(false));
          handler.destroy?.();
        },
        onExit: () => {
          setBusy(false);
          handler.destroy?.();
        },
      });
      handler.open();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Plaid didn't start. Try again.");
      setBusy(false);
    }
  }

  async function check() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/bank/deposits?today=${today}`, { headers: { accept: "application/json" } });
      const body = (await response.json().catch(() => null)) as { ready?: boolean; deposits?: unknown; error?: string; attention?: boolean } | null;
      if (!response.ok) {
        setMessage(body?.error ?? "The bank didn't answer. Try again.");
        if (body?.attention) refresh();
        return;
      }
      if (body?.ready === false) {
        setMessage("Your bank is still loading. Check again in a minute.");
        return;
      }
      setDeposits(cleanDeposits(body?.deposits));
    } catch {
      setMessage("The bank didn't answer. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    await fetch("/api/bank", { method: "DELETE", headers: { accept: "application/json" } }).catch(() => null);
    setDeposits(null);
    setBusy(false);
    refresh();
  }

  return (
    <section className="connect">
      <h3>Bank</h3>
      {account?.state === "connected" ? (
        <p>
          <strong>Connected</strong> · {account.label}. {PRODUCT_NAME} reads only money that came in over the last 45 days and matches it to jobs on this
          phone.
        </p>
      ) : account ? (
        <p>
          <strong>Needs attention</strong> · {account.detail || "Your bank asked to sign in again."}
        </p>
      ) : (
        <p>Connect the account your pay lands in, Chime included, through Plaid. {PRODUCT_NAME} sees deposits and payouts, not your spending.</p>
      )}
      <div className="row-actions">
        {account?.state === "connected" ? (
          <button className="secondary" type="button" disabled={busy} onClick={() => void check()}>
            {busy ? "Checking…" : "Check deposits"}
          </button>
        ) : (
          <button className="secondary" type="button" disabled={busy} onClick={() => void connect()}>
            {account ? "Reconnect" : "Connect your bank"}
          </button>
        )}
        {account ? (
          <button className="text-btn" type="button" disabled={busy} onClick={() => void disconnect()}>
            Disconnect
          </button>
        ) : null}
      </div>
      {matches.map((match) => (
        <div className="account-row" key={match.deposit.id}>
          <p>
            {formatMoney(match.deposit.cents)} on {match.deposit.date} ({match.deposit.source}) looks like {match.clientName}&apos;s{" "}
            {match.kind === "deposit" ? "deposit" : "payment"}.
          </p>
          <button
            className="secondary"
            type="button"
            onClick={() => {
              onMatch(match);
              setRecorded(new Set(recorded).add(match.deposit.id));
            }}
          >
            {match.kind === "deposit" ? "The deposit is in" : "They paid"}
          </button>
        </div>
      ))}
      {deposits && matches.length === 0 ? <p className="note-line">No deposit matches an open job exactly.</p> : null}
      {unmatched.length > 0 ? (
        <p className="note-line">
          {unmatched.length} more {unmatched.length === 1 ? "deposit doesn't" : "deposits don't"} match one job. A Stripe or Square payout can hold
          several jobs, less fees.
        </p>
      ) : null}
      {message ? <p className="note-line">{message}</p> : null}
    </section>
  );
}

function loadPlaid(): Promise<PlaidLink> {
  const ready = (window as unknown as { Plaid?: PlaidLink }).Plaid;
  if (ready) return Promise.resolve(ready);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = PLAID_SCRIPT;
    script.async = true;
    script.onload = () => {
      const plaid = (window as unknown as { Plaid?: PlaidLink }).Plaid;
      if (plaid) resolve(plaid);
      else reject(new Error("Plaid didn't load. Try again."));
    };
    script.onerror = () => reject(new Error("Plaid didn't load. Try again."));
    document.head.appendChild(script);
  });
}
