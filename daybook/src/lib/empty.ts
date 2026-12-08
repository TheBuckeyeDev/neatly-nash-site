// One line on an empty screen: the next thing to do.

export const EMPTY = {
  home: "Tap New from photos when a client sends some.",
  homeQuiet: "New photos from a client start here.",
  week: "Book a visit and it shows in this week.",
  waiting: "Send an estimate and it waits here.",
  today: "Price a room, or write who the job is for.",
  clientJob: "Price a room and it lands here.",
  clients: "On Home, tap New from photos and the first client is added.",
  clientsSearch: "Try another name.",
  bookings: "On Home, tap New from photos.",
  bookingsSearch: "Try another name or town.",
  day: "Book a visit and it shows here.",
  thread: "Write a message below and tap Send.",
  invoice: "Mark a visit done and the bill opens here.",
  review: "After a visit, ask in a text and save what they reply.",
  ledger: "A paid visit or a supply receipt lands here.",
  crew: "Add a helper and you can pass them a visit.",
  crewVisits: "Book a visit and it shows up here to pass.",
  capture: "Tap a client to tie these photos.",
  planGroups: "Add the first thing that will live here.",
  planLabels: "Add a group and its label shows up here.",
  planBins: "Give a group a bin and it shows up here.",
  supplies: "Start the list and the products show up here.",
  materials: "Change a cost to what you actually pay.",
  rates: "New quotes use the day rate saved here.",
} as const;

export function helperEmpty(owner: string): string {
  return `When ${owner} passes you a visit, it shows up here.`;
}

export function isOneLine(line: string): boolean {
  const text = line.trim();
  if (text === "" || text.includes("\n")) return false;
  return text.split(/(?<=[.!?])\s+/).filter(Boolean).length === 1;
}
