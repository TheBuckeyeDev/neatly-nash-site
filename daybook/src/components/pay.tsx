"use client";

import { useState } from "react";

export type PayAsk = { href: string | null; note: string | null };

/** Opens the pay link, or copies the words a client needs when the tool has no link (Chime). */
export function PayButton({ ask, className, children }: { ask: PayAsk; className: string; children: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  if (ask.href) {
    return (
      <a className={className} href={ask.href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  if (!ask.note) return null;
  const note = ask.note;
  return (
    <button
      className={className}
      type="button"
      onClick={() => {
        void navigator.clipboard
          .writeText(note)
          .then(() => setCopied(true))
          .catch(() => setCopied(false));
      }}
    >
      {copied ? "Copied. Paste it in a text." : "Copy how to pay"}
    </button>
  );
}
