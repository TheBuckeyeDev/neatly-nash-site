import { readSettings, writeSettings } from "../../../lib/store";
import { parseSettings } from "../../../lib/records";
import { json, ownerKey, requireViewer } from "../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  return json(await readSettings(ownerKey(viewer)));
}

export async function PUT(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const parsed = parseSettings(await request.json().catch(() => null));
  if ("error" in parsed) return json({ error: parsed.error }, 400);
  await writeSettings(ownerKey(viewer), parsed);
  return json(parsed);
}
