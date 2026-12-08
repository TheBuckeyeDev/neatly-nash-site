import { ProviderError } from "../../../../lib/connectors";
import { dropTool } from "../../../../lib/toollinks";
import { isToolId } from "../../../../lib/tools";
import { json, ownerKey, requireViewer } from "../../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  if (!isToolId(id)) return json({ error: "That account isn't one this app connects." }, 404);
  try {
    await dropTool(ownerKey(viewer), id);
    return json({ ok: true });
  } catch (error) {
    const message = error instanceof ProviderError ? error.message : "That didn't disconnect. Try again.";
    return json({ error: message }, 502);
  }
}
