// A client opens this from a link. Nothing is stored on a server. The hash stays in the browser.

export type ClientQuote = {
  who: string;
  business: string;
  service: string;
  totalCents: number;
  depositCents: number;
  terms: string;
  payUrl: string;
};

const MAX = 1800;

export function quoteToken(quote: ClientQuote): string {
  const body = JSON.stringify({
    n: quote.who.trim().slice(0, 40),
    b: quote.business.trim().slice(0, 80),
    s: quote.service.trim().slice(0, 80),
    t: quote.totalCents,
    d: quote.depositCents,
    w: quote.terms.trim().slice(0, 400),
    p: quote.payUrl.trim().slice(0, 500),
  });
  return encode(body);
}

export function readQuoteToken(hash: string): ClientQuote | null {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  const token = raw.startsWith("q=") ? raw.slice(2) : raw;
  if (token === "" || token.length > MAX) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(decode(token));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const body = parsed as Record<string, unknown>;
  const totalCents = body.t;
  const depositCents = body.d;
  const terms = typeof body.w === "string" ? body.w.trim() : "";
  const business = typeof body.b === "string" ? body.b.trim() : "";
  const service = typeof body.s === "string" ? body.s.trim() : "";
  const who = typeof body.n === "string" ? body.n.trim().slice(0, 40) : "";
  const payUrl = typeof body.p === "string" ? body.p.trim() : "";
  if (!Number.isInteger(totalCents) || (totalCents as number) < 0 || (totalCents as number) > 10_000_000) return null;
  if (!Number.isInteger(depositCents) || (depositCents as number) < 0 || (depositCents as number) > (totalCents as number)) return null;
  if (terms === "" || business === "" || service === "") return null;
  if (payUrl !== "" && !/^https:\/\//.test(payUrl)) return null;
  return { who, business, service, totalCents: totalCents as number, depositCents: depositCents as number, terms, payUrl };
}

function encode(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const byte of bytes) bin += String.fromCharCode(byte);
  return btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function decode(token: string): string {
  const padded = token.replaceAll("-", "+").replaceAll("_", "/") + "===".slice((token.length + 3) % 4);
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
