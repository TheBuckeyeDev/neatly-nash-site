import { MAX_SHELF, readShared, shareLimited, writeShared } from "../../../lib/shares";
import { json } from "../../../lib/viewer";

export const dynamic = "force-dynamic";

const TOO_MANY = "Too many tries. Wait, then try that code again.";

function caller(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const raw = forwarded || request.headers.get("x-real-ip")?.trim() || "local";
  return raw.replace(/[^0-9a-fA-F:.]/g, "").slice(0, 64) || "local";
}

export async function GET(request: Request) {
  if (await shareLimited(caller(request))) return json({ error: TOO_MANY }, 429);
  const code = new URL(request.url).searchParams.get("code") ?? "";
  const shelf = await readShared(code);
  if (!shelf) return json({ error: "No book is shared with that code." }, 404);
  return json({ shelf });
}

export async function POST(request: Request) {
  if (await shareLimited(caller(request))) return json({ error: TOO_MANY }, 429);
  const raw = await request.text();
  if (raw.length > MAX_SHELF * 2 + 200) return json({ error: "That book is too big to share." }, 413);
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return json({ error: "That book didn't read." }, 400);
  }
  const body = parsed && typeof parsed === "object" ? (parsed as { code?: unknown; shelf?: unknown }) : null;
  const code = typeof body?.code === "string" ? body.code : "";
  const shelf = typeof body?.shelf === "string" ? body.shelf : "";
  const saved = await writeShared(code, shelf);
  if ("error" in saved) return json({ error: saved.error }, 400);
  return json(saved);
}
