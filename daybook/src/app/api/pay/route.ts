import { accountViews } from "../../../lib/accounts";
import { available } from "../../../lib/payconfig";
import { json, ownerKey, requireViewer } from "../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const open = available();
  if (!open.stripe && !open.square && !open.plaid) return json({ available: open, accounts: [] });
  return json({ available: open, accounts: await accountViews(ownerKey(viewer)) });
}
