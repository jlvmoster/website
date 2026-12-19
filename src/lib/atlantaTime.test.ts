import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { Footer, FooterClockFace } from "../components/Footer";
import {
  ATLANTA_PREFIX,
  ATLANTA_TIME_SLOT,
  formatAtlantaClock,
} from "./atlantaTime";

function atlantaLabel(date: Date): string {
  return `${ATLANTA_PREFIX}${formatAtlantaClock(date)}`;
}

test("ATLANTA_PREFIX + formatAtlantaClock prints Atlanta as 24-hour ET", () => {
  expect(atlantaLabel(new Date("2026-01-15T15:04:00Z"))).toBe(
    "Atlanta, GA · 10:04 ET",
  );
  expect(atlantaLabel(new Date("2026-07-15T16:30:00Z"))).toBe(
    "Atlanta, GA · 12:30 ET",
  );
  expect(atlantaLabel(new Date("2026-01-15T05:00:00Z"))).toBe(
    "Atlanta, GA · 00:00 ET",
  );
  expect(atlantaLabel(new Date("2026-01-15T04:59:00Z"))).toBe(
    "Atlanta, GA · 23:59 ET",
  );
});

test("ATLANTA_PREFIX + formatAtlantaClock stays the reserved width across the DST transitions", () => {
  for (const iso of [
    "2026-03-08T06:59:00Z",
    "2026-03-08T07:00:00Z",
    "2026-11-01T05:59:00Z",
    "2026-11-01T06:00:00Z",
  ]) {
    const label = atlantaLabel(new Date(iso));
    expect(label).toHaveLength(ATLANTA_TIME_SLOT.length);
    expect(label).toMatch(/^Atlanta, GA · \d{2}:\d{2} ET$/);
  }
});

test("footer clock reserves its slot and omits a live time during SSR", () => {
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/"] },
      createElement(Footer),
    ),
  );

  expect(html.match(/Atlanta, GA · 00:00 ET/g)?.length).toBe(1);
  const timeText = html.match(/<time\b[^>]*>([^<]*)<\/time>/)?.[1];
  expect(timeText).toBe("");
  expect(html).not.toContain("datetime=");
});

test("footer time element contains only the clock", () => {
  const html = renderToStaticMarkup(
    createElement(FooterClockFace, {
      instant: new Date("2026-01-15T15:04:00Z"),
    }),
  );
  const timeText = html.match(/<time\b[^>]*>([^<]*)<\/time>/)?.[1];
  expect(timeText).toBe("10:04 ET");
  expect(timeText).toBe(formatAtlantaClock(new Date("2026-01-15T15:04:00Z")));
  expect(timeText).not.toContain("Atlanta");
  expect(html).toContain(`${ATLANTA_PREFIX}<time`);
  expect(html).toContain(ATLANTA_TIME_SLOT);
  expect(html).toContain("2026-01-15T15:04:00.000Z");
});
