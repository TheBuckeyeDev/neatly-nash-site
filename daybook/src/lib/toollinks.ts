// Server only. Save and drop a tool connection. The sealed token stays in the account row.

import { forgetAccount, openToken, readAccount, saveAccount, sealToken } from "./accounts";
import { ProviderError } from "./connectors";
import { toolConfig } from "./toolconfig";
import { disconnectTool, type ToolFinished } from "./toolconnect";
import type { ToolId } from "./tools";

export async function saveTool(owner: string, id: ToolId, finished: ToolFinished): Promise<void> {
  await forgetAccount(owner, id);
  await saveAccount({
    owner,
    provider: id,
    state: "connected",
    label: finished.label,
    externalAccountId: finished.externalAccountId,
    settings: finished.settings,
    tokenCipher: sealToken(finished.token),
    tokenExpiresAt: finished.tokenExpiresAt,
    detail: "",
    connectedAt: new Date().toISOString(),
  });
}

export async function dropTool(owner: string, id: ToolId): Promise<void> {
  const record = await readAccount(owner, id);
  if (!record) return;
  try {
    await disconnectTool(id, toolConfig(id), openToken(record), fetch);
  } catch (error) {
    // A grant the provider already dropped still has to leave this server.
    if (!(error instanceof ProviderError) || !error.attention) throw error;
  }
  await forgetAccount(owner, id);
}
