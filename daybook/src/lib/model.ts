// Optional model. Sortlight only calls out when both the address and the key are set,
// and only over https to a public host. A bad answer is dropped. The note reader still runs.

import { stripMetadata } from "./metadata";
import { mergeNote, sanitizeModelFill, type NoteFill } from "./note";

const TIMEOUT_MS = 12_000;
const PHOTO_TIMEOUT_MS = 25_000;
const MAX_PHOTOS = 4;
const MAX_PHOTO_CHARS = 1_500_000;

export function modelConfigured(): boolean {
  return Boolean(modelUrl() && process.env.DAYBOOK_AI_KEY);
}

/** Photos are data URLs the phone already shrunk and stripped. Anything else is refused, and metadata is dropped again. */
export function parsePhotos(value: unknown): { images: string[] } | { error: string } {
  if (value == null) return { images: [] };
  if (!Array.isArray(value)) return { error: "Photos should be a list." };
  if (value.length > MAX_PHOTOS) return { error: "You can send up to 4 photos." };
  const images: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || item.length > MAX_PHOTO_CHARS) {
      return { error: "One photo is too large. Take it again from a step back." };
    }
    if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(item)) {
      return { error: "Photos need to be a JPEG, PNG, or WebP." };
    }
    images.push(stripMetadata(item));
  }
  return { images };
}

/** What the model is told a picture is. A video is four moments of one room, not four rooms. */
export function pictureCue(fromVideo: boolean): string {
  return fromVideo
    ? "These photos are four moments from one video of a single space. Name that one room and how full it is. Do not treat each moment as a different room."
    : "The photos are the space. Name the room and how full it is from what you can see.";
}

export async function readWithModel(
  note: string,
  images: readonly string[],
  towns: readonly string[],
  local: NoteFill,
  fromVideo = false,
): Promise<NoteFill | null> {
  const url = modelUrl();
  const key = process.env.DAYBOOK_AI_KEY;
  if (!url || !key) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), images.length > 0 ? PHOTO_TIMEOUT_MS : TIMEOUT_MS);
  const text =
    `Towns she already serves: ${towns.join(", ") || "none listed"}.\n\n` +
    (note.trim() ? `Note:\n${note.slice(0, 4000)}` : "No written note. Use the photos.");
  const content =
    images.length === 0
      ? text
      : [
          { type: "text", text: `${text}\n\n${pictureCue(fromVideo)}` },
          ...images.map((image) => ({ type: "image_url", image_url: { url: image } })),
        ];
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
            content: SYSTEM_PROMPT,
          },
          { role: "user", content },
        ],
      }),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const answer = payload.choices?.[0]?.message?.content;
    if (!answer) return null;
    const parsed = JSON.parse(stripFence(answer)) as unknown;
    return fillFromModel(local, parsed, images.length > 0);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** What the model is told. Her rate, her clients, and street addresses are never in it. */
export const SYSTEM_PROMPT =
  "You turn a home-organizing walkthrough into JSON. Use only the note and the photos. Do not invent a client, a town, a date, or a dollar price. " +
  "Do not invent a room you cannot see; leave spaceIds empty when unsure. " +
  'Reply with JSON only: {"clientName":"","town":"","phone":"","email":"","service":"","spaceIds":[],"rooms":0,"condition":"","scheduledOn":"","ownedCreditCents":0,"skipMaterials":false,"materialQty":{},"tasks":[],"understood":""}. ' +
  "service is reset, weekday-fix, whole-home, move-in, dorm, or tune-up. " +
  "spaceIds use pantry, closet, kids-closet, playroom, kitchen, garage, mudroom, office, other, drop-zone, laundry, linen, bedroom, lunch. " +
  "condition is kept-up, typical, no-system, or packed. A full, overflowing room is packed. scheduledOn is YYYY-MM-DD. ownedCreditCents is cents, and only when the note states a dollar amount they already own. " +
  "materialQty maps bin-small, bin-medium, bin-large, basket, hangers, hooks, dividers, liner, or labels to a count you can actually see. " +
  "tasks lists the work the space needs from sort, contain, hang, label, unpack, donate, and tune-up. Donate only when you can see a lot to let go of. " +
  "understood is one short sentence about the space.";

/**
 * The model's answer, checked and merged over the note. Empty rooms from a photo mean "not sure"
 * and wait for her tap; a note alone with no room leaves her rooms as they are.
 */
export function fillFromModel(local: NoteFill, answer: unknown, fromPicture: boolean): NoteFill {
  const merged = mergeNote(local, sanitizeModelFill(answer));
  if (!fromPicture && merged.spaceIds?.length === 0) delete merged.spaceIds;
  return merged;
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
