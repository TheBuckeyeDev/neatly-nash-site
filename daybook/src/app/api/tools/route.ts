import { listAccounts } from "../../../lib/accounts";
import { toolAvailability } from "../../../lib/toolconfig";
import { isToolId } from "../../../lib/tools";
import { bookFailed, json, ownerKey, requireViewer } from "../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const viewer = await requireViewer(request);
    if (viewer instanceof Response) return viewer;
    const accounts = (await listAccounts(ownerKey(viewer))).flatMap((account) => {
      if (!isToolId(account.provider)) return [];
      return [{ id: account.provider, state: account.state, label: account.label, detail: account.detail, connectedAt: account.connectedAt }];
    });
    return json({ available: toolAvailability(), accounts });
  } catch (error) {
    return bookFailed(error);
  }
}
