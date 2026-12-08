import { ProviderError } from "../../../../../lib/connectors";
import { appOrigin } from "../../../../../lib/payconfig";
import { toolConfig } from "../../../../../lib/toolconfig";
import { cleanAuthCode, finishTool, unpackOauthCookie } from "../../../../../lib/toolconnect";
import { saveTool } from "../../../../../lib/toollinks";
import { ORGANIZER_TOOLS, isToolId } from "../../../../../lib/tools";
import { readState, tokenKey } from "../../../../../lib/secrets";
import { ownerKey, requireViewer } from "../../../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const origin = appOrigin(request);
  const back = (result: "ok" | "denied" | "failed") =>
    new Response(null, {
      status: 302,
      headers: {
        location: `${origin}/?connect=${isToolId(id) ? id : "tool"}&result=${result}`,
        "cache-control": "private, no-store",
        "set-cookie": `sortlight_oauth=; Path=/api/tools/${isToolId(id) ? id : "tool"}; Max-Age=0; HttpOnly; SameSite=Lax`,
      },
    });
  const key = tokenKey();
  const tool = ORGANIZER_TOOLS.find((item) => item.id === id);
  if (!tool || tool.auth === "api_key" || tool.id === "trello" || !key) return back("failed");
  const provider = tool.id;
  const config = toolConfig(provider);
  if (!config) return back("failed");
  const query = new URL(request.url).searchParams;
  if (query.get("error")) return back("denied");
  const state = readState(query.get("state") ?? "", key);
  const cookie = unpackOauthCookie(readCookie(request, "sortlight_oauth"));
  const owner = ownerKey(viewer);
  if (!state || state.provider !== provider || state.owner !== owner || !cookie.nonce || cookie.nonce !== state.nonce) return back("failed");
  const code = cleanAuthCode(query.get("code") ?? "");
  if (!code) return back("failed");
  try {
    const finished = await finishTool(provider, config, { code, redirect: `${origin}/api/tools/${provider}/callback`, verifier: cookie.verifier, realmId: query.get("realmId") ?? "" });
    await saveTool(owner, provider, finished);
    return back("ok");
  } catch (error) {
    if (!(error instanceof ProviderError)) console.error(`tool connect ${id}:`, error instanceof Error ? error.message : "unknown");
    return back("failed");
  }
}

function readCookie(request: Request, name: string): string {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}
