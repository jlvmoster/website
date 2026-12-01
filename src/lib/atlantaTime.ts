const atlantaHourMinute = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Place label, including the separator. The clock sits beside it, outside this string. */
export const ATLANTA_PREFIX = "Atlanta, GA · ";

/** Fixed-width sample. The footer reserves this so the live label does not shift layout. */
export const ATLANTA_TIME_SLOT = `${ATLANTA_PREFIX}00:00 ET`;

export function formatAtlantaClock(date: Date): string {
  const parts = atlantaHourMinute.formatToParts(date);
  const hour = (
    parts.find((part) => part.type === "hour")?.value ?? "00"
  ).padStart(2, "0");
  const minute = (
    parts.find((part) => part.type === "minute")?.value ?? "00"
  ).padStart(2, "0");
  return `${hour}:${minute} ET`;
}

export function formatAtlantaTime(date: Date): string {
  return `${ATLANTA_PREFIX}${formatAtlantaClock(date)}`;
}
