// Opens the tools she already runs the business with. Nothing here signs in
// or stores a password. A link opens the tool, with this job filled in.

import { isBooked, isFinished, isQuote, stateName, stateOf } from "./jobstate";
import { clientBusinessName, type Handoff } from "./handoff";

export const PAY_TOOLS = [
  { id: "venmo", name: "Venmo" },
  { id: "cash", name: "Cash App" },
  { id: "stripe", name: "Stripe" },
  { id: "square", name: "Square" },
  { id: "chime", name: "Chime" },
] as const;

export const CLIENT_TOOLS = [
  { id: "honeybook", name: "HoneyBook" },
  { id: "dubsado", name: "Dubsado" },
] as const;

export type PayTool = (typeof PAY_TOOLS)[number]["id"];
export type ClientTool = (typeof CLIENT_TOOLS)[number]["id"];

export type Connections = {
  payWith: "" | PayTool;
  venmo: string;
  cashTag: string;
  stripeLink: string;
  squareLink: string;
  chimeSign: string;
  bookkeeperEmail: string;
  clientTool: ClientTool;
  clientUrl: string;
  googleBusiness: string;
  instagram: string;
  facebook: string;
};

export const DEFAULT_CONNECTIONS: Connections = {
  payWith: "",
  venmo: "",
  cashTag: "",
  stripeLink: "",
  squareLink: "",
  chimeSign: "",
  bookkeeperEmail: "",
  clientTool: "honeybook",
  clientUrl: "",
  googleBusiness: "",
  instagram: "",
  facebook: "",
};

const CLIENT_HOME: Record<ClientTool, string> = {
  honeybook: "https://www.honeybook.com/app/home",
  dubsado: "https://hello.dubsado.com/",
};

const CLIENT_HOSTS: Record<ClientTool, readonly string[]> = {
  honeybook: ["honeybook.com"],
  dubsado: ["dubsado.com"],
};

export type DeskJob = {
  clientName: string;
  serviceName: string;
  status: string;
  totalCents: number;
  laborCents: number;
  materialsCents: number;
  travelCents: number;
  town: string;
  scheduledOn: string | null;
  paidOn?: string | null;
};

export type DeskPicture = {
  quotedCount: number;
  quotedCents: number;
  bookedCount: number;
  bookedCents: number;
  finishedCount: number;
  next: DeskJob | null;
};

export type SupplyLink = {
  name: string;
  qty: number;
  containerStore: string;
  amazon: string;
};

const CHIME_SIGN = /^[A-Za-z0-9_-]{2,30}$/;

export function cleanConnections(value: unknown): Connections {
  const body = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const payWith: Connections["payWith"] =
    typeof body.payWith === "string" && PAY_TOOLS.some((tool) => tool.id === body.payWith)
      ? (body.payWith as PayTool)
      : "";
  const clientTool = body.clientTool === "dubsado" ? "dubsado" : "honeybook";
  return {
    payWith,
    venmo: cleanHandle(body.venmo, /^[A-Za-z0-9_-]{1,30}$/, "@"),
    cashTag: cleanHandle(body.cashTag, /^[A-Za-z0-9]{1,20}$/, "$"),
    stripeLink: httpsOn(body.stripeLink, ["buy.stripe.com", "donate.stripe.com", "book.stripe.com"]),
    squareLink: httpsOn(body.squareLink, ["square.link", "squareup.com", "square.site"]),
    chimeSign: cleanHandle(body.chimeSign, CHIME_SIGN, "$"),
    bookkeeperEmail: cleanEmail(body.bookkeeperEmail),
    clientTool,
    clientUrl: httpsOn(body.clientUrl, CLIENT_HOSTS[clientTool]),
    googleBusiness: businessLink(body.googleBusiness),
    instagram: httpsOn(body.instagram, ["instagram.com"]),
    facebook: httpsOn(body.facebook, ["facebook.com", "fb.com"]),
  };
}

export function connectionProblem(value: unknown): string | null {
  if (!value || typeof value !== "object") return "The connections were empty.";
  const body = value as Record<string, unknown>;
  if (filled(body.venmo) && !cleanHandle(body.venmo, /^[A-Za-z0-9_-]{1,30}$/, "@")) {
    return "A Venmo username is letters and numbers, without the @.";
  }
  if (filled(body.cashTag) && !cleanHandle(body.cashTag, /^[A-Za-z0-9]{1,20}$/, "$")) {
    return "A Cash App tag is letters and numbers, without the $.";
  }
  if (filled(body.stripeLink) && !httpsOn(body.stripeLink, ["buy.stripe.com", "donate.stripe.com", "book.stripe.com"])) {
    return "Use the https link from Stripe. It looks like buy.stripe.com.";
  }
  if (filled(body.squareLink) && !httpsOn(body.squareLink, ["square.link", "squareup.com", "square.site"])) {
    return "Use the https link from Square.";
  }
  if (filled(body.chimeSign) && !cleanHandle(body.chimeSign, CHIME_SIGN, "$")) {
    return "A $ChimeSign is letters and numbers, without the $.";
  }
  if (filled(body.bookkeeperEmail) && !cleanEmail(body.bookkeeperEmail)) {
    return "The bookkeeper email should look like a real address.";
  }
  if (filled(body.googleBusiness) && !businessLink(body.googleBusiness)) {
    return "Paste the https link from your Google Business profile.";
  }
  if (filled(body.instagram) && !httpsOn(body.instagram, ["instagram.com"])) {
    return "That Instagram link has to be on instagram.com.";
  }
  if (filled(body.facebook) && !httpsOn(body.facebook, ["facebook.com", "fb.com"])) {
    return "That Facebook link has to be on facebook.com.";
  }
  const clientTool = body.clientTool === "dubsado" ? "dubsado" : "honeybook";
  if (filled(body.clientUrl) && !httpsOn(body.clientUrl, CLIENT_HOSTS[clientTool])) {
    const name = clientTool === "dubsado" ? "Dubsado" : "HoneyBook";
    return `That address has to be an https link on ${name.toLowerCase()}.com.`;
  }
  return null;
}

export function deskPicture(jobs: readonly DeskJob[], today: string): DeskPicture {
  const quoted = jobs.filter((job) => isQuote(job));
  const booked = jobs.filter((job) => isBooked(job));
  const upcoming = jobs
    .filter((job) => job.scheduledOn && job.scheduledOn >= today && !isFinished(job))
    .slice()
    .sort((a, b) => (a.scheduledOn ?? "").localeCompare(b.scheduledOn ?? ""));
  return {
    quotedCount: quoted.length,
    quotedCents: sum(quoted),
    bookedCount: booked.length,
    bookedCents: sum(booked),
    finishedCount: jobs.filter((job) => isFinished(job)).length,
    next: upcoming[0] ?? null,
  };
}

export function spokenDate(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(date);
}

export function googleCalendarUrl(handoff: Handoff): string | null {
  const day = handoff.scheduledOn.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!day) return null;
  const start = `${day[1]}${day[2]}${day[3]}`;
  const endDate = new Date(Date.UTC(Number(day[1]), Number(day[2]) - 1, Number(day[3]) + 1));
  const end = endDate.toISOString().slice(0, 10).replace(/-/g, "");
  const timed = Boolean(handoff.startsAt && handoff.endsAt);
  const clock = (value: string) => `${value.replace(":", "")}00`;
  const dates = timed ? `${start}T${clock(handoff.startsAt ?? "")}/${start}T${clock(handoff.endsAt ?? "")}` : `${start}/${end}`;
  const url = new URL("https://calendar.google.com/calendar/render");
  url.searchParams.set("action", "TEMPLATE");
  const who = handoff.clientName.trim();
  url.searchParams.set("text", `${handoff.serviceName}${who ? `, ${who}` : ""}`.slice(0, 200));
  url.searchParams.set("dates", dates);
  url.searchParams.set("details", quoteText(handoff).slice(0, 2000));
  const town = handoff.town.trim();
  if (town) url.searchParams.set("location", town.slice(0, 200));
  return url.toString();
}

export function paymentUrl(connections: Connections, handoff: Handoff): string | null {
  if (connections.payWith === "venmo") return venmoUrl(connections.venmo, handoff);
  if (connections.payWith === "cash") return cashAppUrl(connections.cashTag, handoff);
  if (connections.payWith === "stripe") return stripePayUrl(connections.stripeLink);
  if (connections.payWith === "square") return squarePayUrl(connections.squareLink);
  return null;
}

// Chime documents no per-handle pay URL, so the link is its public Pay Anyone page
// and the $ChimeSign and amount travel as words beside it.
export const CHIME_PAY_PAGE = "https://www.chime.com/pay-anyone/";

export function chimeSign(connections: Connections): string | null {
  if (connections.payWith !== "chime") return null;
  const sign = cleanHandle(connections.chimeSign, CHIME_SIGN, "$");
  return sign ? `$${sign}` : null;
}

/** Chime has no payment link for an amount, only a member's $ChimeSign. */
export function payInstruction(connections: Connections, cents: number): string | null {
  const sign = chimeSign(connections);
  if (!sign) return null;
  const amount = cents > 0 ? `${dollarsWords(cents)} ` : "";
  return `Pay ${amount}to ${sign} with Chime Pay Anyone (from a Chime account): ${CHIME_PAY_PAGE}`;
}

export function payReady(connections: Connections): boolean {
  return paymentUrl(connections, blankHandoff()) !== null || payInstruction(connections, 0) !== null;
}

export function booksMailto(connections: Connections, handoff: Handoff): string | null {
  const email = connections.bookkeeperEmail.trim();
  if (!email) return null;
  const who = handoff.clientName.trim() || "A client";
  const business = clientBusinessName(handoff.businessName);
  const subject = business ? `${business} — ${who}` : who;
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(quoteText(handoff))}`;
}

export function booksCsv(jobs: readonly DeskJob[]): string {
  const header = ["Date", "Client", "Service", "Town", "Status", "Labor", "Materials", "Travel", "Client pays", "Paid"];
  const rows = jobs.map((job) =>
    [
      job.scheduledOn ?? "",
      job.clientName,
      job.serviceName,
      job.town,
      stateName(stateOf(job)),
      dollars(job.laborCents),
      dollars(job.materialsCents),
      dollars(job.travelCents),
      dollars(job.totalCents),
      job.paidOn ?? "",
    ].map(csvCell),
  );
  return [header.join(","), ...rows.map((row) => row.join(","))].join("\r\n") + "\r\n";
}

/** Paid jobs only, in the columns a bookkeeper can import. Not a live QuickBooks sign-in. */
export function quickBooksCsv(jobs: readonly DeskJob[]): string {
  const header = ["Date", "Description", "Amount"];
  const rows = jobs
    .filter((job) => Boolean(job.paidOn))
    .map((job) =>
      [job.paidOn ?? "", `${job.serviceName} ${job.town}`.trim(), dollars(job.totalCents)].map(csvCell),
    );
  return [header.join(","), ...rows.map((row) => row.join(","))].join("\r\n") + "\r\n";
}

export function clientHome(connections: Connections): string {
  return connections.clientUrl || CLIENT_HOME[connections.clientTool];
}

export function clientBrief(handoff: Handoff): string {
  const lines = [
    handoff.clientName.trim(),
    handoff.phone.trim(),
    handoff.email.trim(),
    handoff.town.trim(),
    handoff.serviceName,
    handoff.scheduledOn,
    ...handoff.spoken,
  ].filter((line) => line !== "");
  return lines.join("\n");
}

export function callUrl(phone: string): string | null {
  const digits = phone.replace(/[^\d+]/g, "");
  const count = digits.replace(/\D/g, "").length;
  if (count < 10 || count > 15) return null;
  return `tel:${digits}`;
}

export function calendarHome(): string {
  return "https://calendar.google.com/calendar/r";
}

export const BIN_STORE = "https://www.containerstore.com/";
export const BIN_AMAZON = "https://www.amazon.com/s?k=storage+bins";

export function businessLink(value: unknown): string {
  if (typeof value !== "string" || value.trim() === "") return "";
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return "";
  }
  if (url.protocol !== "https:" || url.username || url.password) return "";
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (host === "g.page" || host.endsWith(".g.page")) return url.toString();
  if (host === "business.google.com" || host === "maps.app.goo.gl") return url.toString();
  if ((host === "google.com" || host === "maps.google.com") && url.pathname.startsWith("/maps")) return url.toString();
  return "";
}

export function supplyLinks(items: readonly { name: string; qty: number }[]): SupplyLink[] {
  return items
    .filter((item) => item.name.trim() !== "" && item.qty > 0)
    .slice(0, 24)
    .map((item) => {
      const name = item.name.trim().slice(0, 80);
      const query = encodeURIComponent(name);
      return {
        name,
        qty: item.qty,
        containerStore: `https://www.containerstore.com/s/search?q=${query}`,
        amazon: `https://www.amazon.com/s?k=${query}`,
      };
    });
}

export function suppliesFromLines(lines: readonly { label: string; detail: string }[]): SupplyLink[] {
  const items = lines.flatMap((line) => {
    const qty = line.detail.match(/^(\d+)\b/);
    if (!qty || !line.detail.includes(" at $")) return [];
    return [{ name: line.label, qty: Number(qty[1]) }];
  });
  return supplyLinks(items);
}

function venmoUrl(handle: string, handoff: Handoff): string | null {
  const user = cleanHandle(handle, /^[A-Za-z0-9_-]{1,30}$/, "@");
  if (!user) return null;
  const url = new URL("https://venmo.com/");
  url.searchParams.set("txn", "pay");
  url.searchParams.set("audience", "private");
  url.searchParams.set("recipients", user);
  url.searchParams.set("amount", dollars(handoff.totalCents));
  const business = clientBusinessName(handoff.businessName);
  url.searchParams.set("note", (business ? `${business}, ${handoff.serviceName}` : handoff.serviceName).slice(0, 200));
  return url.toString();
}

function cashAppUrl(tag: string, handoff: Handoff): string | null {
  const cashtag = cleanHandle(tag, /^[A-Za-z0-9]{1,20}$/, "$");
  if (!cashtag) return null;
  return `https://cash.app/$${cashtag}/${dollars(handoff.totalCents)}`;
}

// The client types her own email on Stripe's page, so the link carries no name or address.
function stripePayUrl(link: string): string | null {
  return httpsOn(link, ["buy.stripe.com", "donate.stripe.com", "book.stripe.com"]) || null;
}

function squarePayUrl(link: string): string | null {
  return httpsOn(link, ["square.link", "squareup.com", "square.site"]) || null;
}

function quoteText(handoff: Handoff): string {
  const lines = [...handoff.spoken];
  if (handoff.totalCents > 0) lines.push(`Client pays ${dollarsWords(handoff.totalCents)}.`);
  return lines.join("\n");
}

function dollarsWords(cents: number): string {
  const whole = Math.round(cents);
  const dollarsPart = Math.floor(Math.abs(whole) / 100).toLocaleString("en-US");
  const remainder = Math.abs(whole) % 100;
  const sign = whole < 0 ? "-" : "";
  if (remainder === 0) return `${sign}$${dollarsPart}`;
  return `${sign}$${dollarsPart}.${String(remainder).padStart(2, "0")}`;
}

function dollars(cents: number): string {
  return (Math.round(cents) / 100).toFixed(2);
}

function sum(jobs: readonly DeskJob[]): number {
  return jobs.reduce((total, job) => total + job.totalCents, 0);
}

function blankHandoff(): Handoff {
  return {
    clientName: "",
    email: "",
    phone: "",
    town: "",
    serviceName: "The job",
    scheduledOn: "",
    spoken: [],
    totalCents: 0,
  };
}

function filled(value: unknown): boolean {
  return typeof value === "string" && value.trim() !== "";
}

function cleanHandle(value: unknown, pattern: RegExp, mark: string): string {
  if (typeof value !== "string") return "";
  const handle = value.trim().replace(new RegExp(`^\\${mark}+`), "");
  return pattern.test(handle) ? handle : "";
}

function cleanEmail(value: unknown): string {
  if (typeof value !== "string") return "";
  const email = value.trim().slice(0, 120);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
}

function httpsOn(value: unknown, hosts: readonly string[]): string {
  if (typeof value !== "string" || value.trim() === "") return "";
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return "";
  }
  if (url.protocol !== "https:" || url.username || url.password) return "";
  const host = url.hostname.toLowerCase();
  const allowed = hosts.some((item) => host === item || host.endsWith(`.${item}`));
  if (!allowed) return "";
  return url.toString();
}

function csvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}
