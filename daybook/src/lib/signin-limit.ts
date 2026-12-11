// Slows guessing on the phone lock. The count stays on this phone only.

const KEY = "neatly-nash-signin-tries";
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 12;

type Memory = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

type Row = { fails: number; until: number };

function memory(): Memory {
  if (typeof localStorage !== "undefined") return localStorage;
  const blank = new Map<string, string>();
  return {
    getItem: (key) => blank.get(key) ?? null,
    setItem: (key, value) => {
      blank.set(key, value);
    },
  };
}

function read(mem: Memory): Row {
  const raw = mem.getItem(KEY);
  if (!raw) return { fails: 0, until: 0 };
  try {
    const parsed = JSON.parse(raw) as Row;
    if (typeof parsed.fails !== "number" || typeof parsed.until !== "number") return { fails: 0, until: 0 };
    return parsed;
  } catch {
    return { fails: 0, until: 0 };
  }
}

export function signInLimited(mem: Memory = memory()): boolean {
  const row = read(mem);
  const now = Date.now();
  if (row.until > now) return true;
  if (row.until > 0 && row.until <= now) {
    mem.setItem(KEY, JSON.stringify({ fails: 0, until: 0 }));
  }
  return row.fails >= MAX_FAILS;
}

export function recordSignInTry(ok: boolean, mem: Memory = memory()): void {
  if (ok) {
    mem.setItem(KEY, JSON.stringify({ fails: 0, until: 0 }));
    return;
  }
  const row = read(mem);
  const now = Date.now();
  if (row.until > now) return;
  let fails = row.fails;
  if (row.until > 0 && row.until <= now) fails = 0;
  fails += 1;
  const until = fails >= MAX_FAILS ? now + WINDOW_MS : 0;
  mem.setItem(KEY, JSON.stringify({ fails, until }));
}