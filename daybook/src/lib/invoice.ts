// One invoice for a visit. The number stays with the job.

import { formatMoney, SPACES } from "./pricing";
import { spokenDate } from "./connections";
import { clientBusinessName } from "./handoff";

export type InvoiceJob = {
  id: string;
  clientName: string;
  town: string;
  serviceName: string;
  laborCents: number;
  materialsCents: number;
  travelCents: number;
  totalCents: number;
  scheduledOn: string | null;
  paidOn?: string | null;
  visit?: { spaceIds: string[] };
};

export type InvoiceDocument = {
  number: string;
  business: string;
  billTo: string;
  town: string;
  room: string;
  lines: { label: string; amount: string }[];
  total: string;
  due: string;
  paid: boolean;
  paidOn: string;
  text: string;
};

export function invoiceNumber(id: string): string {
  const tail = id.replace(/[^0-9a-f]/gi, "").slice(-4).toUpperCase();
  return `DB-${tail || "1000"}`;
}

export function invoiceDocument(job: InvoiceJob, business: string): InvoiceDocument {
  const roomId = job.visit?.spaceIds[0];
  const room = SPACES.find((space) => space.id === roomId)?.name ?? job.serviceName;
  const lines = [{ label: job.serviceName || room, amount: formatMoney(job.laborCents) }];
  if (job.materialsCents > 0) lines.push({ label: "Materials", amount: formatMoney(job.materialsCents) });
  if (job.travelCents > 0) lines.push({ label: "Travel", amount: formatMoney(job.travelCents) });
  const due = job.scheduledOn ? spokenDate(job.scheduledOn) : "when the visit is done";
  const total = formatMoney(job.totalCents);
  const number = invoiceNumber(job.id);
  const first = job.clientName.trim().split(/\s+/)[0] || "there";
  return {
    number,
    business: clientBusinessName(business),
    billTo: job.clientName,
    town: job.town,
    room,
    lines,
    total,
    due,
    paid: Boolean(job.paidOn),
    paidOn: job.paidOn ? spokenDate(job.paidOn) : "",
    text: `Hi ${first}, invoice ${number} for the ${room.toLowerCase()} is ${total}, due ${due}.`,
  };
}
