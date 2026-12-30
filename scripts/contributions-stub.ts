import type { ContributionsPayload } from "../api/contributions";

function iso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function addUtcDays(start: string, offset: number): string {
  const year = Number(start.slice(0, 4));
  const month = Number(start.slice(5, 7));
  const day = Number(start.slice(8, 10));
  const next = new Date(Date.UTC(year, month - 1, day + offset));
  return iso(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
}

function levelFor(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count < 3) return 1;
  if (count < 6) return 2;
  if (count < 10) return 3;
  return 4;
}

// Deterministic fixture for local screenshots and stubbed tests. Not live GitHub data.
export function contributionsStub(): ContributionsPayload {
  const start = "2025-12-28";
  const end = "2026-12-30";
  const days: ContributionsPayload["days"] = [];
  let cursor = start;
  let total = 0;
  let i = 0;
  while (cursor <= end) {
    const wave = (i * 17 + cursor.charCodeAt(8) * 3) % 13;
    const count = wave === 0 || wave === 4 ? 0 : wave === 12 ? 11 : wave % 9;
    total += count;
    days.push({ date: cursor, count, level: levelFor(count) });
    cursor = addUtcDays(cursor, 1);
    i += 1;
  }
  return { total, days };
}
