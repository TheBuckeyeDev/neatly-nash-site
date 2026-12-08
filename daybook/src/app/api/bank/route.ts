import { forgetAccount, openToken, readAccount } from "../../../lib/accounts";
import { plaidConfig } from "../../../lib/payconfig";
import { plaidRemove } from "../../../lib/plaid";
import { json, ownerKey, requireViewer } from "../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function DELETE(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const owner = ownerKey(viewer);
  const record = await readAccount(owner, "plaid");
  const config = plaidConfig();
  const token = record ? openToken<{ access: string }>(record) : null;
  if (config && token?.access) {
    // A grant Plaid already dropped still has to leave this server.
    await plaidRemove(config, token.access).catch(() => undefined);
  }
  await forgetAccount(owner, "plaid");
  return json({ ok: true });
}
