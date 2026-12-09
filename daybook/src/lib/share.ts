// Two phones open one book. The code is 128 random bits, so guessing it is not
// a way in. A newer edit of the same job wins. A job that exists on only one
// phone stays. Passwords never travel with the shared copy.

const CODE = /^[0-9a-f]{32}$/;
const LOGIN_FIELDS = ["passwordHash", "passwordSalt", "passcode"] as const;

export function makeShareCode(bytes: ArrayLike<number>): string {
  if (bytes.length < 16) throw new Error("A share code needs 16 random bytes.");
  let raw = "";
  for (let i = 0; i < 16; i += 1) raw += (bytes[i] ?? 0).toString(16).padStart(2, "0");
  return `${raw.slice(0, 8)}-${raw.slice(8, 16)}-${raw.slice(16, 24)}-${raw.slice(24)}`;
}

export function normalizeShareCode(code: string): string {
  return code.trim().toLowerCase().replace(/-/g, "");
}

export function validShareCode(code: string): boolean {
  return CODE.test(normalizeShareCode(code));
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
    if (!have || stamp(remote, id) > stamp(local, id)) map.set(id, keepLogin(have, item));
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

function keepLogin(local: unknown, remote: unknown): unknown {
  if (!local || typeof local !== "object" || !remote || typeof remote !== "object" || Array.isArray(remote)) return remote;
  const next = { ...(remote as Row) };
  const prior = local as Row;
  for (const key of LOGIN_FIELDS) {
    if ((next[key] == null || next[key] === "") && prior[key] != null && prior[key] !== "") next[key] = prior[key];
  }
  return next;
}

function stripSecrets(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripSecrets);
  if (!value || typeof value !== "object") return value;
  const out: Row = {};
  for (const [key, item] of Object.entries(value as Row)) {
    if (key === "signedIn" || (LOGIN_FIELDS as readonly string[]).includes(key)) continue;
    out[key] = stripSecrets(item);
  }
  return out;
}

/** The copy that may leave the phone. Passwords, passcodes, and who is signed in stay behind. */
export function stripSharedShelf(raw: string): string {
  return JSON.stringify(stripSecrets(asShelf(raw)));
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
