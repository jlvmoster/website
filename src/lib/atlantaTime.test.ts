import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { Footer } from "../components/Footer";
import { ATLANTA_TIME_SLOT, formatAtlantaTime } from "./atlantaTime";

test("formatAtlantaTime prints Atlanta as 24-hour ET", () => {
  expect(formatAtlantaTime(new Date("2026-01-15T15:04:00Z"))).toBe(
    "Atlanta, GA · 10:04 ET",
  );
  expect(formatAtlantaTime(new Date("2026-07-15T16:30:00Z"))).toBe(
    "Atlanta, GA · 12:30 ET",
  );
  expect(formatAtlantaTime(new Date("2026-01-15T05:00:00Z"))).toBe(
    "Atlanta, GA · 00:00 ET",
  );
  expect(formatAtlantaTime(new Date("2026-01-15T04:59:00Z"))).toBe(
    "Atlanta, GA · 23:59 ET",
  );
});

test("formatAtlantaTime stays the reserved width across the DST transitions", () => {
  for (const iso of [
    "2026-03-08T06:59:00Z",
    "2026-03-08T07:00:00Z",
    "2026-11-01T05:59:00Z",
    "2026-11-01T06:00:00Z",
  ]) {
    const label = formatAtlantaTime(new Date(iso));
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
  expect(html).toContain('<time class="col-start-1 row-start-1"></time>');
  expect(html).not.toContain("datetime=");
});
