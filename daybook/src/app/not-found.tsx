import Link from "next/link";
import { PRODUCT_NAME } from "../lib/product";

export default function NotFound() {
  return (
    <main className="gate-screen" style={{ margin: "0 auto", padding: "3rem 1.25rem 4rem", maxWidth: "28rem" }}>
      <p className="mark large" style={{ marginBottom: "1.5rem" }}>
        <span className="mark-neatly">Neatly</span> <span className="mark-os">OS</span>
      </p>
      <p className="eyebrow" style={{ margin: "0 0 0.5rem", color: "var(--tan-eyebrow)" }}>
        {PRODUCT_NAME}
      </p>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: "2.4rem", lineHeight: 1.15, margin: "0 0 0.75rem" }}>
        That page is not here.
      </h1>
      <p className="say" style={{ marginBottom: "1.5rem" }}>
        The link may be old, or the page never existed. You can open the book from here.
      </p>
      <Link className="primary" href="/" style={{ display: "inline-flex", textDecoration: "none" }}>
        Back to {PRODUCT_NAME}
      </Link>
    </main>
  );
}
