// Three things she can post, taken from the book. Not one floating line.

export type DeskPost = { title: string; body: string };

export function deskPosts(facts: {
  town?: string;
  room?: string;
  when?: string;
  reviewName?: string;
  reviewLine?: string;
  offerName?: string;
  offerAmount?: string;
  offerRoom?: string;
  /** A space has an after photo paired with the one from the walkthrough. */
  reveal?: boolean;
}): DeskPost[] {
  const town = facts.town?.trim() || "";
  const room = facts.room?.trim() || "home";
  const when = facts.when?.trim() || "";
  const visit = town
    ? `A ${town} ${room}.${when ? ` ${when}.` : ""} One day.${facts.reveal ? " The before and after are ready to post with this." : ""}`
    : `One day in a home. That's the work.${facts.reveal ? " The before and after are ready to post with this." : ""}`;
  const quote = facts.reviewLine?.trim()
    ? `"${facts.reviewLine.trim()}" ${facts.reviewName?.trim() || ""}`.trim()
    : "A short note from a client helps the next person find the work.";
  const offer = facts.offerName && facts.offerAmount
    ? `${facts.offerName}'s ${facts.offerRoom || "room"} is ${facts.offerAmount}. Half holds the day.`
    : "The price is said in the room, before the work starts.";
  return [
    { title: "This week", body: visit },
    { title: "In their words", body: quote },
    { title: "The open price", body: offer },
  ];
}
