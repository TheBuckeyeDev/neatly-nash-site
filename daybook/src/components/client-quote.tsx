"use client";

import { useState } from "react";
import { formatMoney } from "../lib/pricing";
import type { ClientQuote } from "../lib/quote-link";

/** A client sees one quote. No account, no other jobs, no photos. */
export function ClientQuoteView({ quote }: { quote: ClientQuote }) {
  const [copied, setCopied] = useState(false);
  const first = quote.who.trim().split(/\s+/)[0];
  async function yes() {
    const line = "Yes, I'll take the day.";
    try {
      await navigator.clipboard.writeText(line);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <section className="gate-screen">
      <h1>{quote.business}</h1>
      {first ? <p className="value-line">For {first}</p> : null}
      <h2>{quote.service}</h2>
      <p className="say quote-sum">{formatMoney(quote.totalCents)}</p>
      <p>Deposit {formatMoney(quote.depositCents)} holds the day.</p>
      <p>{quote.terms}</p>
      {quote.payUrl ? (
        <a className="primary" href={quote.payUrl}>
          Pay the deposit
        </a>
      ) : (
        <p className="gate-note">The deposit is paid the way they already take payment. This page does not charge a card.</p>
      )}
      <button className="secondary" type="button" onClick={() => void yes()}>
        {copied ? "Copied. Send it back." : "Yes, I'll take the day"}
      </button>
      <p className="gate-note">You don't need an account. This page does not keep a copy.</p>
    </section>
  );
}
