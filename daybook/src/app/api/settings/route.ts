import { readSettings, writeSettings } from "../../../lib/store";
import { parseSettings } from "../../../lib/records";
import { bookFailed, json, ownerKey, requireViewer } from "../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const viewer = await requireViewer(request);
    if (viewer instanceof Response) return viewer;
    return json(await readSettings(ownerKey(viewer)));
  } catch (error) {
    return bookFailed(error);
  }
}

export async function PUT(request: Request) {
  try {
    const viewer = await requireViewer(request);
    if (viewer instanceof Response) return viewer;
    const parsed = parseSettings(await request.json().catch(() => null));
    if ("error" in parsed) return json({ error: parsed.error }, 400);
    await writeSettings(ownerKey(viewer), parsed);
    return json(parsed);
  } catch (error) {
    return bookFailed(error);
  }
}
