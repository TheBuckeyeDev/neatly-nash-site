import { appOrigin } from "../../../../../lib/payconfig";
import { toolConfig } from "../../../../../lib/toolconfig";
import { authorizeTool, callbackPath, newVerifier, pkceChallenge, toolUsesPkce } from "../../../../../lib/toolconnect";
import { ORGANIZER_TOOLS } from "../../../../../lib/tools";
import { newNonce, signState, tokenKey } from "../../../../../lib/secrets";
import { json, ownerKey, requireViewer } from "../../../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id: raw } = await context.params;
  const key = tokenKey();
  const tool = ORGANIZER_TOOLS.find((item) => item.id === raw);
  if (!tool || tool.auth === "api_key") return json({ error: "That account isn't set up on this server." }, 404);
  const id = tool.id;
  const config = toolConfig(id);
  if (!config || !key) return json({ error: "That account isn't set up on this server." }, 404);
  const nonce = newNonce();
  const verifier = toolUsesPkce(id) ? newVerifier() : "";
  const state = signState(ownerKey(viewer), id, nonce, key);
  const origin = appOrigin(request);
  const redirect = id === "trello" ? `${origin}/tools/trello` : `${origin}${callbackPath(id)}`;
  const url = authorizeTool(id, config, state, redirect, verifier ? pkceChallenge(verifier) : "");
  const secure = new URL(origin).protocol === "https:" ? "; Secure" : "";
  const cookie = verifier ? `${nonce}.${verifier}` : nonce;
  return new Response(null, {
    status: 302,
    headers: {
      location: url,
      "cache-control": "private, no-store",
      "set-cookie": `sortlight_oauth=${cookie}; Path=/api/tools/${id}; Max-Age=600; HttpOnly; SameSite=Lax${secure}`,
    },
  });
}
