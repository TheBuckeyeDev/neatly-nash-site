import { Daybook, type Tab } from "../components/daybook";

export const dynamic = "force-dynamic";

function askedUsername(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 40);
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[]; username?: string | string[]; start?: string | string[] }>;
}) {
  const params = await searchParams;
  const start = Array.isArray(params.start) ? params.start[0] : params.start;
  const raw = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const asked: Tab | null = raw === "today" ? "flat" : raw === "clients" ? "people" : raw === "business" ? "money" : null;
  const initialTab: Tab = asked ?? "flat";
  return (
    <Daybook
      initialTab={initialTab}
      startOnToday={asked === null}
      initialUsername={askedUsername(params.username)}
      startCreate={start === "create"}
    />
  );
}
