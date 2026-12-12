import { Daybook, type Tab } from "../components/daybook";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const params = await searchParams;
  const raw = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const asked: Tab | null = raw === "today" ? "flat" : raw === "clients" ? "people" : raw === "business" ? "desk" : null;
  const initialTab: Tab = asked ?? "home";
  return <Daybook initialTab={initialTab} startOnToday={asked === null} />;
}
