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
};

export function mailtoQuote(handoff: Handoff): string {
  const subject = `Neatly Nash quote for ${handoff.clientName || "you"}`;
  const body = quoteBody(handoff);
  const to = handoff.email.trim();
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function smsQuote(handoff: Handoff): string {
  const phone = handoff.phone.replace(/[^\d+]/g, "");
  const body = quoteBody(handoff);
  return `sms:${encodeURIComponent(phone)}?body=${encodeURIComponent(body)}`;
}

export function smsHello(name: string, phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  const first = name.trim().split(/\s+/)[0] || "there";
  return `sms:${encodeURIComponent(digits)}?body=${encodeURIComponent(`Hi ${first}, this is Neatly Nash.`)}`;
}

export function icsForQuote(handoff: Handoff): { filename: string; body: string } | null {
  const day = handoff.scheduledOn.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!day) return null;
  const start = `${day[1]}${day[2]}${day[3]}`;
  const endDate = new Date(Date.UTC(Number(day[1]), Number(day[2]) - 1, Number(day[3]) + 1));
  const end = endDate.toISOString().slice(0, 10).replace(/-/g, "");
  const summary = `${handoff.serviceName}${handoff.clientName ? `, ${handoff.clientName}` : ""}`;
  const description = quoteBody(handoff);
  const location = handoff.town.trim();
  const uid = `daybook-${slug(handoff.clientName)}-${start}@neatlynash.com`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Neatly Nash//Daybook//EN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp()}`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${icsEscape(summary)}`,
    location ? `LOCATION:${icsEscape(location)}` : "",
    `DESCRIPTION:${icsEscape(description)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);
  const filename = `neatly-nash-${slug(handoff.clientName) || "quote"}.ics`;
  return { filename, body: `${lines.join("\r\n")}\r\n` };
}

function quoteBody(handoff: Handoff): string {
  const lines = [...handoff.spoken];
  const total = formatMoney(handoff.totalCents);
  if (handoff.totalCents > 0 && !lines.some((line) => line.includes(total))) lines.push(`The total is ${total}.`);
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
