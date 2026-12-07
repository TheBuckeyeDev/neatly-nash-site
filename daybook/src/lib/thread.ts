// A thread is the texts and calls with one person, oldest first. Home shows the newest line.

export type ThreadMessage = {
  id: string;
  clientId: string;
  name: string;
  kind: "text" | "call";
  who: "them" | "her";
  body: string;
  at: string;
};

export function threadFor(messages: readonly ThreadMessage[], clientId: string): ThreadMessage[] {
  return messages.filter((message) => message.clientId === clientId).slice().sort((a, b) => a.at.localeCompare(b.at));
}

export function latestThreads(messages: readonly ThreadMessage[]): ThreadMessage[] {
  const ordered = messages.slice().sort((a, b) => b.at.localeCompare(a.at));
  const seen = new Set<string>();
  const latest: ThreadMessage[] = [];
  for (const message of ordered) {
    if (!message.clientId || seen.has(message.clientId)) continue;
    seen.add(message.clientId);
    latest.push(message);
  }
  return latest;
}
