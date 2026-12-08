// The organizer's sign-in lives on this phone. The password is stored as a hash.

export const DECOY_SALT = "00000000000000000000000000000000";

/** One organizer on the sign-in screen, so the book can be opened without creating an account. */
export const DEMO_ORGANIZER = {
  username: "organizer",
  password: "neatly-os",
  passwordSalt: "d4e0a000000000000000000000000001",
  passwordHash: "0e871810f64eb4921708348fcf6a18b81ff27c3da5cd1001436546d3065c9abd",
} as const;

export function cleanUsername(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().toLowerCase().slice(0, 40);
}

export function usernameProblem(value: string): string | null {
  const name = cleanUsername(value);
  if (name.length < 3) return "Use at least 3 letters or numbers.";
  if (!/^[a-z][a-z0-9._-]{2,39}$/.test(name)) return "Start with a letter, then letters, numbers, dots, or dashes.";
  return null;
}

export function passwordProblem(value: string): string | null {
  if (value.length < 8 || value.trim().length < 8) return "Use 8 or more characters.";
  if (value.length > 80) return "Use 80 characters or fewer.";
  return null;
}

export function nameFromUsername(username: string): string {
  const name = cleanUsername(username);
  if (name === "") return "";
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function looksLikeSalt(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{32}$/.test(value);
}

export function looksLikeHash(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

export function newSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${password}`));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function sealPassword(password: string): Promise<{ passwordSalt: string; passwordHash: string }> {
  const passwordSalt = newSalt();
  return { passwordSalt, passwordHash: await hashPassword(password, passwordSalt) };
}

export function memberHasLogin(member: { username?: string; passwordHash?: string; passwordSalt?: string } | undefined): boolean {
  return Boolean(member?.username && looksLikeHash(member.passwordHash) && looksLikeSalt(member.passwordSalt));
}
