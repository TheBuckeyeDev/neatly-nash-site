import { readSettings } from "../../../lib/store";
import { modelConfigured, parsePhotos, readWithModel } from "../../../lib/model";
import { readNote } from "../../../lib/note";
import { json, ownerKey, requireViewer } from "../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  return json({ model: modelConfigured() });
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json().catch(() => null)) as { note?: unknown; photos?: unknown } | null;
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 4000) : "";
  const photos = parsePhotos(body?.photos);
  if ("error" in photos) return json({ error: photos.error }, 400);
  if (note === "" && photos.images.length === 0) return json({ error: "Add a photo or paste a note first." }, 400);
  if (photos.images.length > 0 && !modelConfigured()) {
    return json({ error: "A photo needs the model connected. A written note can still be priced on this phone." }, 400);
  }

  const settings = await readSettings(ownerKey(viewer));
  const local = readNote(note, settings.serviceTowns);
  const model = await readWithModel(note, photos.images, settings.serviceTowns, local);
  if (photos.images.length > 0 && !model) {
    return json({ error: "The photo didn't read. Try again, or type what you saw." }, 502);
  }
  const fill = model ?? local;
  return json({ fill, source: model ? "model" : "note" });
}
