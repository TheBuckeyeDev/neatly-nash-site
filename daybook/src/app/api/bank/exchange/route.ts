import { forgetAccount, openToken, readAccount, saveAccount, sealToken } from "../../../../lib/accounts";
import { ProviderError } from "../../../../lib/connectors";
import { plaidConfig } from "../../../../lib/payconfig";
import { plaidExchange, plaidRemove } from "../../../../lib/plaid";
import { json, ownerKey, requireViewer } from "../../../../lib/viewer";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const config = plaidConfig();
  if (!config) return json({ error: "Bank connections aren't set up on this server." }, 404);
  const body = (await request.json().catch(() => null)) as { publicToken?: unknown; institution?: unknown } | null;
  const publicToken = typeof body?.publicToken === "string" ? body.publicToken.trim() : "";
  if (!/^public-[a-z]+-[A-Za-z0-9-]{8,120}$/.test(publicToken)) return json({ error: "Plaid didn't finish. Try again." }, 400);
  const institution =
    typeof body?.institution === "string" ? body.institution.replace(/[^\p{L}\p{N} &'.,-]/gu, "").trim().slice(0, 80) : "";
  const owner = ownerKey(viewer);
  try {
    const grant = await plaidExchange(config, publicToken);
    const previous = await readAccount(owner, "plaid");
    const old = previous ? openToken<{ access: string }>(previous) : null;
    if (old?.access) await plaidRemove(config, old.access).catch(() => undefined);
    await forgetAccount(owner, "plaid");
    await saveAccount({
      owner,
      provider: "plaid",
      state: "connected",
      label: institution || "Your bank",
      externalAccountId: grant.itemId,
      settings: {},
      tokenCipher: sealToken({ access: grant.access }),
      tokenExpiresAt: null,
      detail: "",
      connectedAt: new Date().toISOString(),
    });
    return json({ ok: true, label: institution || "Your bank" });
  } catch (error) {
    return json({ error: error instanceof ProviderError ? error.message : "Plaid didn't finish. Try again." }, 502);
  }
}
