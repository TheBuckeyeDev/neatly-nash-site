// Network calls wait here when the phone has no signal, and go out when it does.
// Photo bodies stay out of the queue: the on-phone read covers the price until the cloud read can run.

export type Pending = {
  url: string;
  body: string;
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
};

export function createOutbox(post: (url: string, body: string) => Promise<unknown>) {
  const waiting: Pending[] = [];

  async function flush(): Promise<number> {
    const batch = waiting.splice(0, waiting.length);
    for (const item of batch) {
      try {
        item.resolve(await post(item.url, item.body));
      } catch (error) {
        item.reject(error instanceof Error ? error : new Error("That didn't send."));
      }
    }
    return batch.length;
  }

  function send(url: string, body: string, online: boolean): Promise<unknown> {
    if (!online) {
      return new Promise((resolve, reject) => {
        waiting.push({ url, body, resolve, reject });
      });
    }
    return post(url, body);
  }

  return {
    send,
    flush,
    pending: () => waiting.length,
  };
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
