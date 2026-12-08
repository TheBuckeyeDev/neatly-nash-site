import { ProviderError } from "../../../../../lib/connectors";
import { isPayProvider } from "../../../../../lib/pay";
import { appOrigin } from "../../../../../lib/payconfig";
import { finishConnect } from "../../../../../lib/paylinks";
import { readState, tokenKey } from "../../../../../lib/secrets";
import { ownerKey, requireViewer } from "../../../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ provider: string }> }) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { provider } = await context.params;
  const origin = appOrigin(request);
  const back = (result: "ok" | "denied" | "failed") =>
    new Response(null, {
      status: 302,
      headers: {
        location: `${origin}/?connect=${isPayProvider(provider) ? provider : "pay"}&result=${result}`,
        "cache-control": "private, no-store",
        "set-cookie": `sortlight_oauth=; Path=/api/pay/${isPayProvider(provider) ? provider : "pay"}; Max-Age=0; HttpOnly; SameSite=Lax`,
      },
    });
  const key = tokenKey();
  if (!isPayProvider(provider) || !key) return back("failed");
  const query = new URL(request.url).searchParams;
  if (query.get("error")) return back("denied");
  const state = readState(query.get("state") ?? "", key);
  const nonce = cookie(request, "sortlight_oauth");
  const owner = ownerKey(viewer);
  if (!state || state.provider !== provider || state.owner !== owner || !nonce || nonce !== state.nonce) return back("failed");
  const code = query.get("code") ?? "";
  if (!/^[A-Za-z0-9_.-]{1,512}$/.test(code)) return back("failed");
  try {
    await finishConnect(provider, owner, code, origin);
    return back("ok");
  } catch (error) {
    if (!(error instanceof ProviderError)) console.error(`pay connect ${provider}:`, error instanceof Error ? error.message : "unknown");
    return back("failed");
  }
}

function cookie(request: Request, name: string): string {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return "";
}
