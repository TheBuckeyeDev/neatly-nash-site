// Optional model. Daybook only calls out when both the address and the key are set,
// and only over https to a public host. A bad answer is dropped. The note reader still runs.

import { mergeNote, sanitizeModelFill, type NoteFill } from "./note";

const TIMEOUT_MS = 12_000;

export function modelConfigured(): boolean {
  return Boolean(modelUrl() && process.env.DAYBOOK_AI_KEY);
}

export async function readWithModel(note: string, towns: readonly string[], local: NoteFill): Promise<NoteFill | null> {
  const url = modelUrl();
  const key = process.env.DAYBOOK_AI_KEY;
  if (!url || !key) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: process.env.DAYBOOK_AI_MODEL || "gpt-4o-mini",
        temperature: 0,
        messages: [
          {
            role: "system",
            content:
              "You turn a home-organizing walkthrough note into JSON. Use only details that are in the note. Do not invent a client, a town, a date, or a price. " +
              'Reply with JSON only: {"clientName":"","town":"","phone":"","email":"","service":"","spaceIds":[],"rooms":0,"condition":"","scheduledOn":"","ownedCreditCents":0,"skipMaterials":false,"materialQty":{},"understood":""}. ' +
              "service is reset, weekday-fix, whole-home, move-in, dorm, or tune-up. " +
              "spaceIds use pantry, closet, kids-closet, playroom, kitchen, garage, mudroom, office, other, drop-zone, laundry, linen, bedroom, lunch. " +
              "condition is kept-up, typical, no-system, or packed. scheduledOn is YYYY-MM-DD. ownedCreditCents is cents. " +
              "materialQty maps bin-small, bin-medium, bin-large, basket, hangers, hooks, dividers, liner, or labels to a count. " +
              "understood is one short sentence.",
          },
          {
            role: "user",
            content: `Towns she already serves: ${towns.join(", ") || "none listed"}.\n\nNote:\n${note.slice(0, 4000)}`,
          },
        ],
      }),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) return null;
    const parsed = JSON.parse(stripFence(content)) as unknown;
    return mergeNote(local, sanitizeModelFill(parsed));
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function modelUrl(): string | null {
  const raw = process.env.DAYBOOK_AI_BASE_URL?.trim();
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (privateHost(url.hostname)) return null;
  const path = url.pathname.replace(/\/$/, "");
  if (!path.endsWith("/chat/completions")) url.pathname = `${path}/chat/completions`;
  return url.toString();
}

function privateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return true;
  const match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return false;
  const [a, b] = [Number(match[1]), Number(match[2])];
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

function stripFence(value: string): string {
  const fenced = value.match(/```(?:json)?\s*([\s\S]*?)```/);
  return (fenced?.[1] ?? value).trim();
}
