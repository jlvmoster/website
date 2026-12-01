import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { App } from "../App";

function render(path: string) {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [path] }, createElement(App)),
  );
}

test("project cards link to the case study", () => {
  const html = render("/projects");

  expect(html).toContain('href="/projects/moster-dev"');
  expect(html).toContain('href="/projects/todo"');
  expect(html).not.toContain('href="https://github.com/jlvmoster/website"');
});

test("a known project slug renders the case study, next link, and back link", () => {
  const html = render("/projects/moster-dev");

  expect(html).toContain("<title>moster.dev — Jalo Moster</title>");
  expect(html).toContain("TODO for Jalo: context");
  expect(html).toContain("Back to projects");
  expect(html).toContain('href="/projects"');
  expect(html).toContain(">Next<");
  expect(html).toContain('href="/projects/todo"');
  expect(html).not.toContain(">Previous<");
  expect(html).toContain('href="https://github.com/jlvmoster/website"');
});

test("the following project links back to the previous case study", () => {
  const html = render("/projects/todo");

  expect(html).toContain(">Previous<");
  expect(html).toContain('href="/projects/moster-dev"');
  expect(html).toContain("Back to projects");
  expect(html).not.toContain(">Next<");
});

test("an unknown project slug renders the site not-found page", () => {
  const html = render("/projects/this-slug-does-not-exist");

  expect(html).toContain("Page not found.");
  expect(html).toContain("<title>Not found — Jalo Moster</title>");
  expect(html).not.toContain("Back to projects");
  expect(html).not.toContain("TODO for Jalo");
});
