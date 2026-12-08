import { isPayProvider } from "../../../../../lib/pay";
import { appOrigin } from "../../../../../lib/payconfig";
import { authorizeUrl } from "../../../../../lib/paylinks";
import { newNonce, signState, tokenKey } from "../../../../../lib/secrets";
import { json, ownerKey, requireViewer } from "../../../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ provider: string }> }) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { provider } = await context.params;
  const key = tokenKey();
  if (!isPayProvider(provider) || !key) return json({ error: "That account isn't set up on this server." }, 404);
  const nonce = newNonce();
  const state = signState(ownerKey(viewer), provider, nonce, key);
  const url = authorizeUrl(provider, state, appOrigin(request));
  if (!url) return json({ error: "That account isn't set up on this server." }, 404);
  const secure = new URL(appOrigin(request)).protocol === "https:" ? "; Secure" : "";
  return new Response(null, {
    status: 302,
    headers: {
      location: url,
      "cache-control": "private, no-store",
      "set-cookie": `sortlight_oauth=${nonce}; Path=/api/pay/${provider}; Max-Age=600; HttpOnly; SameSite=Lax${secure}`,
    },
  });
}
