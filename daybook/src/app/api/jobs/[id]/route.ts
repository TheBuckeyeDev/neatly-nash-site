import { deleteJob, updateJob } from "../../../../lib/store";
import { json, ownerKey, requireViewer } from "../../../../lib/viewer";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const job = await updateJob(ownerKey(viewer), id, await request.json().catch(() => null));
  if (job === null) return json({ error: "That job isn't in your book." }, 404);
  if ("error" in job) return json({ error: job.error }, 400);
  return json({ job });
}

export async function DELETE(request: Request, context: Context) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const removed = await deleteJob(ownerKey(viewer), id);
  if (!removed) return json({ error: "That job isn't in your book." }, 404);
  return json({ ok: true });
}
