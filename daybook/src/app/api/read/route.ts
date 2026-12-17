import { readSettings } from "../../../lib/store";
import { modelConfigured, parsePhotos, readWithModel } from "../../../lib/model";
import { readNote } from "../../../lib/note";
import { callerKey, endpointLimited } from "../../../lib/ratelimit";
import { json, ownerKey, requireViewer } from "../../../lib/viewer";

export const dynamic = "force-dynamic";

const TOO_MANY = "Too many tries. Wait, then try again.";

function phoneTowns(value: unknown, fallback: readonly string[]): string[] {
  if (!Array.isArray(value)) return [...fallback];
  const towns = value.filter((item): item is string => typeof item === "string" && item.trim() !== "").map((item) => item.trim().slice(0, 80));
  return towns.slice(0, 40);
}

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  return json({ model: modelConfigured() });
}

export async function POST(request: Request) {
  if (await endpointLimited(callerKey(request), "read")) return json({ error: TOO_MANY }, 429);
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json().catch(() => null)) as {
    note?: unknown;
    photos?: unknown;
    towns?: unknown;
  } | null;
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 4000) : "";
  const photos = parsePhotos(body?.photos);
  if ("error" in photos) return json({ error: photos.error }, 400);
  if (photos.images.length > 0) {
    return json({ error: "A photo is priced on this phone. This version does not send it to a cloud reader." }, 400);
  }
  if (note === "") return json({ error: "Add a note first." }, 400);

  const settings = await readSettings(ownerKey(viewer));
  const towns = phoneTowns(body?.towns, settings.serviceTowns);
  const local = readNote(note, towns);
  const model = await readWithModel(note, [], towns, local);
  const fill = model ?? local;
  return json({ fill, source: model ? "model" : "note" });
}
