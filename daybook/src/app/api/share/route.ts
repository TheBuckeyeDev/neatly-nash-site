import { readShared, writeShared } from "../../../lib/shares";
import { callerKey, endpointLimited } from "../../../lib/ratelimit";
import { json, requireViewer } from "../../../lib/viewer";

export const dynamic = "force-dynamic";

const TOO_MANY = "Too many tries. Wait, then try again.";

export async function GET(request: Request) {
  if (await endpointLimited(callerKey(request), "share")) return json({ error: TOO_MANY }, 429);
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const code = new URL(request.url).searchParams.get("code") ?? "";
  const shelf = await readShared(code);
  if (!shelf) return json({ error: "No book is shared with that code." }, 404);
  return json({ shelf });
}

export async function POST(request: Request) {
  if (await endpointLimited(callerKey(request), "share")) return json({ error: TOO_MANY }, 429);
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json().catch(() => null)) as { code?: unknown; shelf?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code : "";
  const shelf = typeof body?.shelf === "string" ? body.shelf : "";
  const saved = await writeShared(code, shelf);
  if ("error" in saved) return json({ error: saved.error }, 400);
  return json(saved);
}
