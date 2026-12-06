import { readSettings } from "../../../lib/store";
import { readWithModel } from "../../../lib/model";
import { readNote } from "../../../lib/note";
import { json, ownerKey, requireViewer } from "../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json().catch(() => null)) as { note?: unknown } | null;
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 4000) : "";
  if (note === "") return json({ error: "Paste a note first." }, 400);

  const settings = await readSettings(ownerKey(viewer));
  const local = readNote(note, settings.serviceTowns);
  const model = await readWithModel(note, settings.serviceTowns, local);
  const fill = model ?? local;
  return json({ fill, source: model ? "model" : "note" });
}
