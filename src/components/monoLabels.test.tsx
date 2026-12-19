import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { App } from "../App";

function render(path: string): string {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [path] }, createElement(App)),
  );
}

test("dates, nav chips, and tags use the mono label face", () => {
  const home = render("/");
  expect(home).toMatch(/<ul class="[^"]*rounded-full[^"]*font-mono/);
  expect(home).toMatch(/<time[^>]*class="[^"]*font-mono/);
  const menu = home.match(
    /<button type="button" class="([^"]*)"[^>]*aria-label="Open menu"/,
  );
  expect(menu?.[1]).toContain("font-mono");

  const about = render("/about");
  expect(about).toMatch(/class="[^"]*font-mono[^"]*uppercase/);

  const uses = render("/uses");
  expect(uses).toMatch(
    /aria-label="Uses categories"[^>]*class="[^"]*font-mono/,
  );
});

test("mono labels keep the same tracking in light and dark", async () => {
  const files = [
    "src/components/ArticleLayout.tsx",
    "src/components/Card.tsx",
    "src/components/Header.tsx",
    "src/components/MobileNavigation.tsx",
    "src/components/home/Resume.tsx",
    "src/pages/AboutPage.tsx",
    "src/pages/ProjectPage.tsx",
    "src/pages/UsesPage.tsx",
  ];
  for (const file of files) {
    const source = await Bun.file(file).text();
    expect(source).toContain("tracking-wide");
    expect(source).not.toContain("dark:tracking-wider");
    expect(source).not.toContain("tracking-wider");
  }

  const uses = render("/uses");
  expect(uses).toMatch(
    /aria-label="Uses categories"[^>]*class="[^"]*tracking-wide/,
  );
  expect(uses).not.toContain("tracking-wider");

  const home = render("/");
  const menu = home.match(
    /<button type="button" class="([^"]*)"[^>]*aria-label="Open menu"/,
  );
  expect(menu?.[1]).toContain("tracking-wide");
  expect(menu?.[1]).not.toContain("tracking-wider");
});

test("mono stack is the system face, not a self-referential theme token", async () => {
  const css = await Bun.file(
    new URL("../styles/globals.css", import.meta.url),
  ).text();
  const stack = 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace';
  expect(css).toContain(stack);
  expect(css).not.toContain("--font-mono: var(--font-mono)");
});
