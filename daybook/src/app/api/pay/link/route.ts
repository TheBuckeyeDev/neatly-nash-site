import { ProviderError } from "../../../../lib/connectors";
import { cleanPayRequest } from "../../../../lib/pay";
import { mintLink } from "../../../../lib/paylinks";
import { json, ownerKey, requireViewer } from "../../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const parsed = cleanPayRequest(await request.json().catch(() => null));
  if ("error" in parsed) return json({ error: parsed.error }, 400);
  try {
    return json({ url: await mintLink(ownerKey(viewer), parsed) });
  } catch (error) {
    if (error instanceof ProviderError) return json({ error: error.message, attention: error.attention }, error.attention ? 409 : 502);
    console.error(`pay link ${parsed.provider}:`, error instanceof Error ? error.message : "unknown");
    return json({ error: "The pay link didn't make. The pasted link still works." }, 502);
  }
}
