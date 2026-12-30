import { expect, test } from "bun:test";
import {
  formatCalendarDate,
  groupWeeks,
  parseContributions,
  weekdaySunday0,
} from "./contributions";

test("calendar dates stay on the same day regardless of local time zone", () => {
  expect(formatCalendarDate("2026-12-30")).toBe("Dec 30, 2026");
  expect(weekdaySunday0("2026-12-30")).toBe(3);
  expect(formatCalendarDate("2026-02-30")).toBeNull();
});

test("parseContributions accepts the API shape and rejects malformed data", () => {
  expect(
    parseContributions({
      total: 2,
      days: [{ date: "2026-12-30", count: 2, level: 1 }],
    }),
  ).toEqual({
    total: 2,
    days: [{ date: "2026-12-30", count: 2, level: 1 }],
  });
  expect(parseContributions({ total: 2, days: [] })).toBeNull();
  expect(
    parseContributions({
      total: 2,
      days: [{ date: "2026-12-30", count: 2, level: 9 }],
    }),
  ).toBeNull();
  expect(parseContributions({ error: "Contributions unavailable" })).toBeNull();
});

test("groupWeeks starts a new column on Sunday", () => {
  const weeks = groupWeeks([
    { date: "2026-12-26", count: 1, level: 1 },
    { date: "2026-12-27", count: 0, level: 0 },
    { date: "2026-12-28", count: 2, level: 2 },
  ]);
  expect(weeks).toHaveLength(2);
  expect(weeks[0]?.map((day) => day.date)).toEqual(["2026-12-26"]);
  expect(weeks[1]?.map((day) => day.date)).toEqual([
    "2026-12-27",
    "2026-12-28",
  ]);
});
