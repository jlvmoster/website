export type ContributionLevel = 0 | 1 | 2 | 3 | 4;

export type ContributionDay = {
  date: string;
  count: number;
  level: ContributionLevel;
};

export type Contributions = {
  total: number;
  days: ContributionDay[];
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function parseCalendarDate(
  iso: string,
): { year: number; month: number; day: number } | null {
  if (!DATE.test(iso)) return null;
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function weekdaySunday0(iso: string): number | null {
  const parts = parseCalendarDate(iso);
  if (!parts) return null;
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
}

export function formatCalendarDate(iso: string): string | null {
  const parts = parseCalendarDate(iso);
  if (!parts) return null;
  return `${MONTHS[parts.month - 1]} ${parts.day}, ${parts.year}`;
}

export function monthLabel(iso: string): string | null {
  const parts = parseCalendarDate(iso);
  if (!parts) return null;
  return MONTHS[parts.month - 1] ?? null;
}

function isLevel(value: unknown): value is ContributionLevel {
  return (
    value === 0 || value === 1 || value === 2 || value === 3 || value === 4
  );
}

export function parseContributions(payload: unknown): Contributions | null {
  if (typeof payload !== "object" || payload === null) return null;
  const record = payload as Record<string, unknown>;
  if (
    typeof record.total !== "number" ||
    !Number.isInteger(record.total) ||
    record.total < 0 ||
    !Array.isArray(record.days) ||
    record.days.length === 0
  ) {
    return null;
  }

  const days: ContributionDay[] = [];
  for (const item of record.days) {
    if (typeof item !== "object" || item === null) return null;
    const day = item as Record<string, unknown>;
    if (typeof day.date !== "string" || !parseCalendarDate(day.date)) {
      return null;
    }
    if (
      typeof day.count !== "number" ||
      !Number.isInteger(day.count) ||
      day.count < 0 ||
      !isLevel(day.level)
    ) {
      return null;
    }
    days.push({ date: day.date, count: day.count, level: day.level });
  }

  return { total: record.total, days };
}

export function groupWeeks(days: ContributionDay[]): ContributionDay[][] {
  const weeks: ContributionDay[][] = [];
  let current: ContributionDay[] = [];
  for (const day of days) {
    const weekday = weekdaySunday0(day.date);
    if (weekday === null) continue;
    if (current.length > 0 && weekday === 0) {
      weeks.push(current);
      current = [];
    }
    current.push(day);
  }
  if (current.length > 0) weeks.push(current);
  return weeks;
}

export function weekMonthLabel(
  week: ContributionDay[],
  previous: ContributionDay[] | undefined,
): string | null {
  const firstOfMonth = week.find((day) => day.date.endsWith("-01"));
  if (firstOfMonth) return monthLabel(firstOfMonth.date);
  if (!previous) return monthLabel(week[0]?.date ?? "");
  return null;
}

export function contributionLabel(day: ContributionDay): string {
  const formatted = formatCalendarDate(day.date) ?? day.date;
  const noun = day.count === 1 ? "contribution" : "contributions";
  return `${day.count} ${noun} on ${formatted}`;
}
