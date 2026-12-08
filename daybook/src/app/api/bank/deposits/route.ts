import { markAttention, markSynced, openToken, readAccount } from "../../../../lib/accounts";
import { ProviderError } from "../../../../lib/connectors";
import { plaidConfig } from "../../../../lib/payconfig";
import { plaidDeposits } from "../../../../lib/plaid";
import { json, ownerKey, requireViewer } from "../../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const config = plaidConfig();
  if (!config) return json({ error: "Bank connections aren't set up on this server." }, 404);
  const owner = ownerKey(viewer);
  const record = await readAccount(owner, "plaid");
  const token = record?.state === "connected" ? openToken<{ access: string }>(record) : null;
  if (!token?.access) return json({ error: "Connect your bank first.", attention: true }, 409);
  const asked = new URL(request.url).searchParams.get("today") ?? "";
  const today = /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : new Date().toISOString().slice(0, 10);
  try {
    const result = await plaidDeposits(config, token.access, today);
    await markSynced(owner, "plaid");
    return json(result);
  } catch (error) {
    if (error instanceof ProviderError) {
      if (error.attention) await markAttention(owner, "plaid", error.message);
      return json({ error: error.message, attention: error.attention }, error.attention ? 409 : 502);
    }
    return json({ error: "Plaid didn't answer. Try again." }, 502);
  }
}
