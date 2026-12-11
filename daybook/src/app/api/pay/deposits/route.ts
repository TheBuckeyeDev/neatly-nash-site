import { applyDepositsToShelf, clearDepositPaid, listDepositPaid } from "../../../../lib/pay-deposit";
import { json, ownerKey, requireViewer } from "../../../../lib/viewer";

export const dynamic = "force-dynamic";

/** Pulls deposit payments the server recorded, folds them into the shelf, and clears the queue. */
export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json().catch(() => null)) as { shelf?: unknown } | null;
  const shelf = typeof body?.shelf === "string" ? body.shelf : "";
  if (shelf === "") return json({ error: "That book didn't read." }, 400);
  const owner = ownerKey(viewer);
  const pending = await listDepositPaid(owner);
  if (pending.length === 0) return json({ shelf, applied: [] as string[] });
  const merged = applyDepositsToShelf(shelf, pending);
  const applied = pending.map((row) => row.jobId);
  if (merged !== shelf) await clearDepositPaid(owner, applied);
  return json({ shelf: merged, applied });
}