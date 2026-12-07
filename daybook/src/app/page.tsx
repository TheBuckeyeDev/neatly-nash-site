import { Daybook, type Tab } from "../components/daybook";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const params = await searchParams;
  const raw = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const initialTab: Tab = raw === "today" ? "flat" : raw === "clients" ? "people" : raw === "business" ? "desk" : "home";
  return <Daybook initialTab={initialTab} />;
}
