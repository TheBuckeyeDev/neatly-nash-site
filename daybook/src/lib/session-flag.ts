/** A non-secret flag so the phone knows a server session cookie is set. The token itself stays HttpOnly. */
export const SESSION_FLAG = "neatly_session_on";

const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export function flagCookie(secure: boolean): string {
  const flags = [`${SESSION_FLAG}=1`, "Path=/", "SameSite=Lax", `Max-Age=${MAX_AGE_SECONDS}`];
  if (secure) flags.push("Secure");
  return flags.join("; ");
}

export function clearFlagCookie(secure: boolean): string {
  const flags = [`${SESSION_FLAG}=`, "Path=/", "SameSite=Lax", "Max-Age=0"];
  if (secure) flags.push("Secure");
  return flags.join("; ");
}

/** True when this browser has signed in to the server, not only to the book on the phone. */
export function serverSessionOn(cookie = typeof document === "undefined" ? "" : document.cookie): boolean {
  return cookie.split(";").some((part) => part.trim().startsWith(`${SESSION_FLAG}=`));
}
