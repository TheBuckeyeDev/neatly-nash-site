import { ProviderError } from "../../../../lib/connectors";
import { plaidConfig } from "../../../../lib/payconfig";
import { plaidLinkToken } from "../../../../lib/plaid";
import { json, ownerKey, requireViewer } from "../../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const config = plaidConfig();
  if (!config) return json({ error: "Bank connections aren't set up on this server." }, 404);
  try {
    return json({ linkToken: await plaidLinkToken(config, ownerKey(viewer)) });
  } catch (error) {
    return json({ error: error instanceof ProviderError ? error.message : "Plaid didn't start. Try again." }, 502);
  }
}
