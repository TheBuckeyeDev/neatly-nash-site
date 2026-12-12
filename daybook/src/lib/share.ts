// Two phones open one book. The code is the only key. A newer edit of the same
// job wins. A job that exists on only one phone stays.

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/;

export function makeShareCode(bytes: ArrayLike<number>): string {
  let out = "";
  for (let i = 0; i < 8; i += 1) {
    if (i === 4) out += "-";
    out += ALPHABET[(bytes[i] ?? 0) % ALPHABET.length];
  }
  return out;
}

export function validShareCode(code: string): boolean {
  return CODE.test(code.trim().toUpperCase());
}

/** Words the other phone shows when opening a shared copy fails. */
export function joinShareError(status: number, error?: string): string {
  if (status === 401) return "Sign in before opening a shared copy.";
  if (status >= 500) return "The book server failed. Try again.";
  return error?.trim() || "No shared copy uses that code.";
}

type Row = Record<string, unknown>;

function asShelf(raw: string): Row {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Row) : {};
  } catch {
    return {};
  }
}

function idOf(item: unknown): string {
  if (!item || typeof item !== "object") return "";
  const id = (item as Row).id;
  return typeof id === "string" ? id : "";
}

function stamp(shelf: Row, id: string): string {
  const touches = shelf.touches;
  if (touches && typeof touches === "object" && typeof (touches as Row)[id] === "string") return (touches as Row)[id] as string;
  return typeof shelf.savedAt === "string" ? shelf.savedAt : "";
}

/** Keeps this phone's password fields when the other copy left them out. */
function withLocalLogin(local: unknown, remote: unknown): unknown {
  if (!remote || typeof remote !== "object") return remote;
  if (!local || typeof local !== "object") return remote;
  const left = local as Row;
  const right = { ...(remote as Row) };
  if (typeof right.passwordSalt !== "string" && typeof left.passwordSalt === "string") {
    right.passwordSalt = left.passwordSalt;
    if (typeof left.passwordHash === "string") right.passwordHash = left.passwordHash;
  }
  if (typeof right.passcode !== "string" && typeof left.passcode === "string") right.passcode = left.passcode;
  return right;
}

function union(local: Row, remote: Row, key: string): unknown[] {
  const left = Array.isArray(local[key]) ? (local[key] as unknown[]) : [];
  const right = Array.isArray(remote[key]) ? (remote[key] as unknown[]) : [];
  const map = new Map<string, unknown>();
  for (const item of left) {
    const id = idOf(item);
    if (id) map.set(id, item);
  }
  for (const item of right) {
    const id = idOf(item);
    if (!id) continue;
    const have = map.get(id);
    if (!have || stamp(remote, id) > stamp(local, id)) {
      map.set(id, key === "crew" ? withLocalLogin(have, item) : item);
    }
  }
  return [...map.values()];
}

function laterShelf(local: Row, remote: Row): Row {
  const left = typeof local.savedAt === "string" ? local.savedAt : "";
  const right = typeof remote.savedAt === "string" ? remote.savedAt : "";
  return right > left ? remote : local;
}

/** Merges two copies of the book. Who is signed in on this phone stays put. */
export function mergeShelfJson(localRaw: string, remoteRaw: string): string {
  const local = asShelf(localRaw);
  const remote = asShelf(remoteRaw);
  if (Object.keys(remote).length === 0) return localRaw || "{}";
  if (Object.keys(local).length === 0 || (local.sample === true && remote.sample === false)) {
    return JSON.stringify({ ...remote, signedIn: null });
  }
  if (remote.sample === true && local.sample === false) return localRaw;
  const newer = laterShelf(local, remote);
  const touches = { ...(typeof local.touches === "object" && local.touches ? (local.touches as Row) : {}) };
  const remoteTouches = typeof remote.touches === "object" && remote.touches ? (remote.touches as Row) : {};
  for (const [id, at] of Object.entries(remoteTouches)) {
    if (typeof at === "string" && at > (typeof touches[id] === "string" ? (touches[id] as string) : "")) touches[id] = at;
  }
  const merged: Row = { ...local };
  if (newer.settings !== undefined) merged.settings = newer.settings;
  if (newer.connections !== undefined) merged.connections = newer.connections;
  for (const key of ["jobs", "clients", "crew", "messages", "waiting", "expenses", "requests", "feed"] as const) {
    if (Array.isArray(local[key]) || Array.isArray(remote[key])) merged[key] = union(local, remote, key);
  }
  if (Array.isArray(local.posted) || Array.isArray(remote.posted)) {
    merged.posted = [...new Set([...(Array.isArray(local.posted) ? local.posted : []), ...(Array.isArray(remote.posted) ? remote.posted : [])])].slice(-20);
  }
  if (local.invoiceSeq !== undefined || remote.invoiceSeq !== undefined) {
    merged.invoiceSeq = Math.max(Number(local.invoiceSeq) || 0, Number(remote.invoiceSeq) || 0);
  }
  if (local.sample === false || remote.sample === false) merged.sample = false;
  else if (local.sample === true) merged.sample = true;
  merged.shareCode = typeof local.shareCode === "string" ? local.shareCode : (remote.shareCode ?? null);
  merged.signedIn = "signedIn" in local ? local.signedIn : null;
  merged.touches = touches;
  merged.revised = Math.max(Number(local.revised) || 0, Number(remote.revised) || 0);
  merged.savedAt = typeof newer.savedAt === "string" ? newer.savedAt : "";
  return JSON.stringify(merged);
}

/** Everything except who is signed in on this phone, so a pull can tell whether the book moved. */
export function shelfCore(raw: string): string {
  const shelf = asShelf(raw);
  delete shelf.signedIn;
  delete shelf.revised;
  delete shelf.savedAt;
  delete shelf.touches;
  return JSON.stringify(shelf);
}
