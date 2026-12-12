import { createJob, listJobs } from "../../../lib/store";
import { bookFailed, json, ownerKey, requireViewer } from "../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const viewer = await requireViewer(request);
    if (viewer instanceof Response) return viewer;
    return json({ jobs: await listJobs(ownerKey(viewer)) });
  } catch (error) {
    return bookFailed(error);
  }
}

export async function POST(request: Request) {
  try {
    const viewer = await requireViewer(request);
    if (viewer instanceof Response) return viewer;
    const job = await createJob(ownerKey(viewer), await request.json().catch(() => null));
    if ("error" in job) return json({ error: job.error }, 400);
    return json({ job }, 201);
  } catch (error) {
    return bookFailed(error);
  }
}
