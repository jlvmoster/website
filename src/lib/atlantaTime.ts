const atlantaHourMinute = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Fixed-width sample. The footer reserves this so the live label does not shift layout. */
export const ATLANTA_TIME_SLOT = "Atlanta, GA · 00:00 ET";

export function formatAtlantaTime(date: Date): string {
  const parts = atlantaHourMinute.formatToParts(date);
  const hour = (
    parts.find((part) => part.type === "hour")?.value ?? "00"
  ).padStart(2, "0");
  const minute = (
    parts.find((part) => part.type === "minute")?.value ?? "00"
  ).padStart(2, "0");
  return `Atlanta, GA · ${hour}:${minute} ET`;
}
