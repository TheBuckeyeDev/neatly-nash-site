// Network calls wait here when the phone has no signal, and go out when it does.
// The queue is stored on the phone, so a waiting call still sends after a reload.

const KEY = "neatly-nash-daybook-outbox";

export type Pending = {
  url: string;
  body: string;
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
};

type Row = { id: string; url: string; body: string };

type Memory = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
};

export function createOutbox(post: (url: string, body: string) => Promise<unknown>, memory: Memory = privateMemory()) {
  const waiting = new Map<string, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();

  function read(): Row[] {
    try {
      const parsed = JSON.parse(memory.getItem(KEY) ?? "[]") as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (item): item is Row =>
          Boolean(item) && typeof item === "object" && typeof (item as Row).id === "string" && typeof (item as Row).url === "string" && typeof (item as Row).body === "string",
      );
    } catch {
      return [];
    }
  }

  function save(rows: Row[]) {
    memory.setItem(KEY, JSON.stringify(rows));
  }

  async function flush(): Promise<number> {
    const batch = read();
    save([]);
    let sent = 0;
    for (const item of batch) {
      try {
        const value = await post(item.url, item.body);
        waiting.get(item.id)?.resolve(value);
        waiting.delete(item.id);
        sent += 1;
      } catch (error) {
        const reason = error instanceof Error ? error : new Error("That didn't send.");
        const waiter = waiting.get(item.id);
        waiting.delete(item.id);
        if (waiter) waiter.reject(reason);
        else save([...read(), item]);
      }
    }
    return sent;
  }

  function send(url: string, body: string, online: boolean): Promise<unknown> {
    if (!online) {
      const id = crypto.randomUUID();
      save([...read(), { id, url, body }]);
      return new Promise((resolve, reject) => {
        waiting.set(id, { resolve, reject });
      });
    }
    return post(url, body);
  }

  return {
    send,
    flush,
    pending: () => read().length,
  };
}

function privateMemory(): Memory {
  if (typeof localStorage !== "undefined") return localStorage;
  const blank = new Map<string, string>();
  return {
    getItem: (key) => blank.get(key) ?? null,
    setItem: (key, value) => {
      blank.set(key, value);
    },
    removeItem: (key) => {
      blank.delete(key);
    },
  };
}

/** Drops waiting network calls stored with the book on this phone. */
export function clearOutbox(memory: Memory = privateMemory()): void {
  if (typeof memory.removeItem === "function") memory.removeItem(KEY);
  else memory.setItem(KEY, "[]");
}

/** The one queue the app uses. Posts go out again when the phone is back online. */
export const networkOutbox = createOutbox(async (url, body) => {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body,
  });
  const parsed = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) throw new Error(parsed?.error ?? "That didn't save.");
  return parsed;
});
