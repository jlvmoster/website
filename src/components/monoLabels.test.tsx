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

test("mono stack is the system face, not a self-referential theme token", async () => {
  const css = await Bun.file(
    new URL("../styles/globals.css", import.meta.url),
  ).text();
  const stack = 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace';
  expect(css).toContain(stack);
  expect(css).not.toContain("--font-mono: var(--font-mono)");
});
