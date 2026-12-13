"use client";

import { PRIVACY, TERMS, type LegalPage } from "../lib/legal";

export function LegalScreen({ kind, onBack }: { kind: "privacy" | "terms"; onBack: () => void }) {
  const page: LegalPage = kind === "privacy" ? PRIVACY : TERMS;
  return (
    <section className="gate-screen legal">
      <div className="back-row">
        <button className="text-btn" type="button" onClick={onBack}>
          Back
        </button>
      </div>
      <h2>{page.title}</h2>
      {page.paragraphs.map((paragraph) => (
        <p className="say" key={paragraph}>
          {paragraph}
        </p>
      ))}
    </section>
  );
}

export function LegalLinks({ onPick: _onPick }: { onPick: (kind: "privacy" | "terms") => void }) {
  return (
    <p className="legal-links">
      <a href="https://neatlyos.com/privacy/">Privacy</a>
      <a href="https://neatlyos.com/terms/">Terms</a>
    </p>
  );
}
