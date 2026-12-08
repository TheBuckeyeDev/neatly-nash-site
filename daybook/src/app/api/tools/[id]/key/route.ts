import { ProviderError } from "../../../../../lib/connectors";
import { toolConfig } from "../../../../../lib/toolconfig";
import { connectJotform, connectQuo, connectTrello, unpackOauthCookie } from "../../../../../lib/toolconnect";
import { saveTool } from "../../../../../lib/toollinks";
import { isToolId } from "../../../../../lib/tools";
import { readState, tokenKey } from "../../../../../lib/secrets";
import { json, ownerKey, requireViewer } from "../../../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  if (id !== "quo" && id !== "trello" && id !== "jotform") return json({ error: "That account isn't set up on this server." }, 404);
  const config = toolConfig(id);
  if (!config) return json({ error: "That account isn't set up on this server." }, 404);
  const body = (await request.json().catch(() => null)) as { key?: unknown; token?: unknown; state?: unknown } | null;
  const owner = ownerKey(viewer);
  try {
    if (id === "quo" || id === "jotform") {
      if (typeof body?.key !== "string") return json({ error: id === "quo" ? "Paste the Quo API key." : "Paste the Jotform API key." }, 400);
      const finished = id === "quo" ? await connectQuo(body.key) : await connectJotform(body.key);
      await saveTool(owner, id, finished);
      return json({ ok: true, label: finished.label });
    }
    const key = tokenKey();
    const state = key && typeof body?.state === "string" ? readState(body.state, key) : null;
    const cookie = unpackOauthCookie(readCookie(request, "sortlight_oauth"));
    if (!state || !isToolId(state.provider) || state.provider !== "trello" || state.owner !== owner || !cookie.nonce || cookie.nonce !== state.nonce) {
      return json({ error: "Trello didn't finish. Try again." }, 400);
    }
    if (typeof body?.token !== "string") return json({ error: "Trello didn't finish. Try again." }, 400);
    const finished = await connectTrello(config, body.token);
    await saveTool(owner, "trello", finished);
    return Response.json(
      { ok: true, label: finished.label },
      {
        headers: {
          "cache-control": "private, no-store",
          "set-cookie": "sortlight_oauth=; Path=/api/tools/trello; Max-Age=0; HttpOnly; SameSite=Lax",
        },
      },
    );
  } catch (error) {
    const message = error instanceof ProviderError ? error.message : "That didn't connect. Try again.";
    const status = error instanceof ProviderError && error.attention ? 400 : 502;
    return json({ error: message }, status);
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
