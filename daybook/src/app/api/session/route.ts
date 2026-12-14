import { passwordProblem, usernameProblem } from "../../../lib/auth";
import { callerKey, endpointLimited } from "../../../lib/ratelimit";
import { closeSession, openSession, sessionHeaders } from "../../../lib/session";
import { bookFailed, json } from "../../../lib/viewer";

export const dynamic = "force-dynamic";

const TOO_MANY = "Too many tries. Wait, then try again.";

function secureRequest(request: Request): boolean {
  return new URL(request.url).protocol === "https:";
}

function withCookies(body: unknown, cookies: string[], status = 200): Response {
  const headers = new Headers({ "content-type": "application/json", "cache-control": "private, no-store" });
  for (const cookie of cookies) headers.append("set-cookie", cookie);
  return new Response(JSON.stringify(body), { status, headers });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as { username?: unknown; password?: unknown; enroll?: unknown } | null;
    const username = typeof body?.username === "string" ? body.username : "";
    const password = typeof body?.password === "string" ? body.password : "";
    const enroll = body?.enroll === true;
    // Validate before any database work so a missing schema cannot turn a bad
    // password into a 500 before the password is checked.
    const problem = usernameProblem(username) ?? passwordProblem(password);
    if (problem) return json({ error: problem }, 400);
    if (await endpointLimited(callerKey(request), "session")) return json({ error: TOO_MANY }, 429);
    const opened = await openSession(username, password, enroll);
    if ("error" in opened) return json({ error: opened.error }, opened.status);
    return withCookies({ ok: true, username: opened.username }, sessionHeaders(opened.token, secureRequest(request)));
  } catch (error) {
    return bookFailed(error);
  }
}

export async function DELETE(request: Request) {
  try {
    return withCookies({ ok: true }, await closeSession(request, secureRequest(request)));
  } catch (error) {
    return bookFailed(error);
  }
}
