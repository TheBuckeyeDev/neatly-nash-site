// Server only. The phone still keeps its own hash. A second copy here lets the same
// username and password open a session the API routes accept.

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { DECOY_SALT, cleanUsername, hashPassword, nameFromUsername, passwordProblem, sealPassword, usernameProblem } from "./auth";
import { sql } from "./db";
import { clearFlagCookie, flagCookie } from "./session-flag";

export const SESSION_COOKIE = "neatly_session";

const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
export const SESSION_MISMATCH = "That username or password doesn't match.";
const MISMATCH = SESSION_MISMATCH;

export type OpenedSession = { token: string; username: string };
export type SessionError = { error: string; status: number };

export type OrganizerViewer = {
  sub: string;
  kind: "person";
  name: string;
  email: string;
  stage: "production";
};

export function readCookie(header: string, name: string): string {
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key !== name) continue;
    const value = rest.join("=");
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return "";
}

export function sessionCookie(token: string, secure: boolean): string {
  const flags = [`${SESSION_COOKIE}=${token}`, "Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${MAX_AGE_SECONDS}`];
  if (secure) flags.push("Secure");
  return flags.join("; ");
}

export function clearSessionCookie(secure: boolean): string {
  const flags = [`${SESSION_COOKIE}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (secure) flags.push("Secure");
  return flags.join("; ");
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function sameHash(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
}

export async function openSession(username: string, password: string, enroll: boolean): Promise<OpenedSession | SessionError> {
  const problem = usernameProblem(username) ?? passwordProblem(password);
  if (problem) return { error: problem, status: 400 };
  const name = cleanUsername(username);
  const rows = await sql<{ password_salt: string; password_hash: string }>(
    "select password_salt, password_hash from organizer_logins where username = $1",
    [name],
  );
  const row = rows[0];
  const hash = await hashPassword(password, row?.password_salt ?? DECOY_SALT);
  if (!row) {
    if (!enroll) return { error: MISMATCH, status: 401 };
    const sealed = await sealPassword(password);
    await sql(
      "insert into organizer_logins (username, password_salt, password_hash) values ($1, $2, $3) on conflict (username) do nothing",
      [name, sealed.passwordSalt, sealed.passwordHash],
    );
    const again = await sql<{ password_salt: string; password_hash: string }>(
      "select password_salt, password_hash from organizer_logins where username = $1",
      [name],
    );
    const saved = again[0];
    if (!saved) return { error: "The book server didn't sign you in.", status: 500 };
    const savedHash = await hashPassword(password, saved.password_salt);
    if (!sameHash(savedHash, saved.password_hash)) return { error: "That username is already in use.", status: 409 };
    return issue(name);
  }
  if (!sameHash(hash, row.password_hash)) {
    return { error: enroll ? "That username is already in use." : MISMATCH, status: enroll ? 409 : 401 };
  }
  return issue(name);
}

async function issue(username: string): Promise<OpenedSession> {
  const token = randomBytes(32).toString("base64url");
  await sql("insert into organizer_sessions (token_hash, username, expires_at) values ($1, $2, now() + interval '30 days')", [
    tokenHash(token),
    username,
  ]);
  return { token, username };
}

export async function organizerViewer(request: Request): Promise<OrganizerViewer | null> {
  const token = readCookie(request.headers.get("cookie") ?? "", SESSION_COOKIE);
  if (token === "") return null;
  const rows = await sql<{ username: string }>(
    "select username from organizer_sessions where token_hash = $1 and expires_at > now()",
    [tokenHash(token)],
  );
  const username = rows[0]?.username ?? "";
  if (username === "") return null;
  return {
    sub: `organizer:${username}`,
    kind: "person",
    name: nameFromUsername(username),
    email: "",
    stage: "production",
  };
}

export async function closeSession(request: Request, secure: boolean): Promise<string[]> {
  const token = readCookie(request.headers.get("cookie") ?? "", SESSION_COOKIE);
  if (token !== "") await sql("delete from organizer_sessions where token_hash = $1", [tokenHash(token)]);
  return [clearSessionCookie(secure), clearFlagCookie(secure)];
}

export function sessionHeaders(token: string, secure: boolean): string[] {
  return [sessionCookie(token, secure), flagCookie(secure)];
}
