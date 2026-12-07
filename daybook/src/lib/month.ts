// A month she can read in the app. Dates stay on the day she picked, not the phone's clock.

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export type MonthMark = { date: string; name: string };

export type MonthCell = {
  date: string;
  day: number;
  inMonth: boolean;
  names: string[];
};

export function monthOf(anchor: string, marks: readonly MonthMark[]): { title: string; weeks: MonthCell[][] } {
  const parsed = parseIso(anchor) ?? parseIso("2026-12-01");
  if (!parsed) return { title: "", weeks: [] };
  const { year, month } = parsed;
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const prevDays = new Date(Date.UTC(year, month - 1, 0)).getUTCDate();
  const cells: MonthCell[] = [];
  for (let index = 0; index < firstWeekday; index += 1) {
    const day = prevDays - firstWeekday + index + 1;
    const date = shiftMonth(year, month, -1, day);
    cells.push({ date, day, inMonth: false, names: namesOn(date, marks) });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = iso(year, month, day);
    cells.push({ date, day, inMonth: true, names: namesOn(date, marks) });
  }
  while (cells.length % 7 !== 0) {
    const day = cells.length - (firstWeekday + daysInMonth) + 1;
    const date = shiftMonth(year, month, 1, day);
    cells.push({ date, day, inMonth: false, names: namesOn(date, marks) });
  }
  const weeks: MonthCell[][] = [];
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7));
  return { title: `${MONTHS[month - 1]} ${year}`, weeks };
}

function namesOn(date: string, marks: readonly MonthMark[]): string[] {
  return marks.filter((mark) => mark.date === date).map((mark) => mark.name.trim().split(/\s+/)[0] || mark.name);
}

function shiftMonth(year: number, month: number, delta: number, day: number): string {
  const date = new Date(Date.UTC(year, month - 1 + delta, day));
  return iso(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

function iso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseIso(value: string): { year: number; month: number; day: number } | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}
