// Three things she can post, taken from the book. Not one floating line.

export type DeskPost = { title: string; body: string; beforeId?: string; afterId?: string };

export type RevealPhoto = { beforeId?: string; afterId: string };

/** The after photo, and the walkthrough photo when the request still has one. */
export function revealPair(
  jobs: readonly { id: string; photoRelease?: string; checklist?: readonly { afterId?: string }[] }[],
  requests: readonly { jobId?: string | null; imageIds?: readonly string[] }[],
): RevealPhoto | null {
  for (const job of jobs) {
    if ((job.photoRelease ?? "dont_post") === "dont_post") continue;
    const afterId = job.checklist?.find((row) => row.afterId)?.afterId;
    if (!afterId) continue;
    const beforeId = requests.find((item) => item.jobId === job.id)?.imageIds?.[0];
    return beforeId ? { beforeId, afterId } : { afterId };
  }
  return null;
}

export function deskPosts(facts: {
  town?: string;
  room?: string;
  when?: string;
  reviewName?: string;
  reviewLine?: string;
  offerAmount?: string;
  offerRoom?: string;
  offerTown?: string;
  /** A space has an after photo paired with the one from the walkthrough. */
  reveal?: boolean;
  /** When set, the post carries the photos instead of only saying they are ready. */
  photos?: RevealPhoto | null;
}): DeskPost[] {
  const town = facts.town?.trim() || "";
  const room = facts.room?.trim() || "home";
  const when = facts.when?.trim() || "";
  const named = facts.photos ? "" : facts.reveal ? " The before and after are ready to post with this." : "";
  const visit = town
    ? `A ${town} ${room}.${when ? ` ${when}.` : ""} One day.${named}`
    : `One day in a home. That's the work.${named}`;
  const quote = facts.reviewLine?.trim()
    ? `"${facts.reviewLine.trim()}"`
    : "A short note from a client helps the next person find the work.";
  const place = facts.offerTown?.trim() || town || "Nashville";
  const offer = facts.offerAmount
    ? `A ${place} ${facts.offerRoom || "room"} is open at ${facts.offerAmount}. Half holds the day.`
    : "The price is said in the room, before the work starts.";
  return [
    {
      title: "This week",
      body: visit,
      ...(facts.photos?.beforeId ? { beforeId: facts.photos.beforeId } : {}),
      ...(facts.photos?.afterId ? { afterId: facts.photos.afterId } : {}),
    },
    { title: "In their words", body: quote },
    { title: "The open price", body: offer },
  ];
}
