// Hands a quote to the tools she already uses: mail, a text, and a calendar.
// Nothing here signs into those tools. The file and the links open them.

import { formatMoney } from "./pricing";

export type Handoff = {
  clientName: string;
  email: string;
  phone: string;
  town: string;
  serviceName: string;
  scheduledOn: string;
  spoken: string[];
  totalCents: number;
  businessName?: string;
  startsAt?: string;
  endsAt?: string;
  deposit?: { cents: number; payUrl: string | null; payNote?: string | null; terms: string };
};

// Earlier builds saved the app's own name as her business. A client never sees it.
const PRODUCT_NAMES = new Set(["sortlight", "daybook"]);

/** Her business name as a client should see it, or "" when she hasn't set one. */
export function clientBusinessName(value: string | undefined): string {
  const name = value?.trim() ?? "";
  return PRODUCT_NAMES.has(name.toLowerCase()) ? "" : name;
}

export function helloText(name: string, business?: string): string {
  const first = name.trim().split(/\s+/)[0] || "there";
  const from = clientBusinessName(business);
  return from ? `Hi ${first}, this is ${from}.` : `Hi ${first}.`;
}

export function mailtoQuote(handoff: Handoff): string {
  const business = clientBusinessName(handoff.businessName);
  const who = handoff.clientName || "you";
  const subject = business ? `${business} quote for ${who}` : `Quote for ${who}`;
  const body = quoteBody(handoff);
  const to = handoff.email.trim();
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function smsQuote(handoff: Handoff): string {
  const phone = handoff.phone.replace(/[^\d+]/g, "");
  const body = quoteBody(handoff);
  return `sms:${encodeURIComponent(phone)}?body=${encodeURIComponent(body)}`;
}

export function smsHello(name: string, phone: string, business = ""): string {
  const digits = phone.replace(/[^\d+]/g, "");
  return `sms:${encodeURIComponent(digits)}?body=${encodeURIComponent(helloText(name, business))}`;
}

export function textOnPhone(phone: string, body: string): string | null {
  const digits = phone.replace(/[^\d+]/g, "");
  const count = digits.replace(/\D/g, "").length;
  if (count < 10 || count > 15) return null;
  return `sms:${encodeURIComponent(digits)}?body=${encodeURIComponent(body)}`;
}

export function icsForQuote(handoff: Handoff): { filename: string; body: string } | null {
  const day = handoff.scheduledOn.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!day) return null;
  const start = `${day[1]}${day[2]}${day[3]}`;
  const timed = Boolean(handoff.startsAt && handoff.endsAt);
  const endDate = new Date(Date.UTC(Number(day[1]), Number(day[2]) - 1, Number(day[3]) + 1));
  const end = endDate.toISOString().slice(0, 10).replace(/-/g, "");
  const clock = (value: string) => value.replace(":", "") + "00";
  const summary = `${handoff.serviceName}${handoff.clientName ? `, ${handoff.clientName}` : ""}`;
  const description = quoteBody(handoff);
  const location = handoff.town.trim();
  const uid = `daybook-${slug(handoff.clientName)}-${start}@daybook`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sortlight//EN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp()}`,
    timed ? `DTSTART:${start}T${clock(handoff.startsAt ?? "")}` : `DTSTART;VALUE=DATE:${start}`,
    timed ? `DTEND:${start}T${clock(handoff.endsAt ?? "")}` : `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${icsEscape(summary)}`,
    location ? `LOCATION:${icsEscape(location)}` : "",
    `DESCRIPTION:${icsEscape(description)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);
  const filename = `sortlight-${slug(handoff.clientName) || "quote"}.ics`;
  return { filename, body: `${lines.join("\r\n")}\r\n` };
}

export function quoteBody(handoff: Handoff): string {
  const lines = [...handoff.spoken];
  const total = formatMoney(handoff.totalCents);
  if (handoff.totalCents > 0 && !lines.some((line) => line.includes(total))) lines.push(`The total is ${total}.`);
  const deposit = handoff.deposit;
  if (deposit && deposit.cents > 0) {
    lines.push(deposit.terms);
    const holds = `${formatMoney(deposit.cents)} holds the day`;
    lines.push(deposit.payUrl ? `${holds}: ${deposit.payUrl}` : `${holds}.`);
    if (!deposit.payUrl && deposit.payNote) lines.push(deposit.payNote);
  }
  return lines.join("\n");
}

function icsEscape(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

function stamp(): string {
  return new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}
