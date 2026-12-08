import { ProviderError } from "../../../../lib/connectors";
import { isPayProvider } from "../../../../lib/pay";
import { disconnect } from "../../../../lib/paylinks";
import { PRODUCT_NAME } from "../../../../lib/product";
import { json, ownerKey, requireViewer } from "../../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function DELETE(request: Request, context: { params: Promise<{ provider: string }> }) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { provider } = await context.params;
  if (!isPayProvider(provider)) return json({ error: `That account isn't one ${PRODUCT_NAME} connects.` }, 404);
  try {
    await disconnect(provider, ownerKey(viewer));
    return json({ ok: true });
  } catch (error) {
    const message = error instanceof ProviderError ? error.message : "That didn't disconnect. Try again.";
    return json({ error: message }, 502);
  }
}
