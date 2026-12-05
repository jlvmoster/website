import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { App } from "../App";
import { getProjectBySlug } from "../content/projects";

function render(path: string) {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [path] }, createElement(App)),
  );
}

test("project cards link to the case study", () => {
  const html = render("/projects");

  expect(html).toContain('href="/projects/moster-dev"');
  expect(html).not.toContain('href="/projects/todo"');
  expect(html).not.toContain('href="https://github.com/jlvmoster/website"');
});

test("the only case study shows back and hides the neighbor nav", () => {
  const html = render("/projects/moster-dev");

  expect(html).toContain("<title>moster.dev — Jalo Moster</title>");
  expect(html).toContain("learning on agentic development");
  const spotlight =
    getProjectBySlug("moster-dev")?.caseStudy.attributions?.[0]?.links[0]?.href;
  expect(spotlight).toBeTruthy();
  expect(html).toContain(spotlight ?? "");
  expect(html).toContain('rel="noopener noreferrer"');
  expect(html).toContain("Back to projects");
  expect(html).toContain('href="/projects"');
  expect(html).not.toContain('aria-label="More projects"');
  expect(html).not.toContain(">Next<");
  expect(html).not.toContain(">Previous<");
  expect(html).toContain('href="https://github.com/jlvmoster/website"');
});

test("an unknown project slug renders the site not-found page", () => {
  const html = render("/projects/this-slug-does-not-exist");

  expect(html).toContain("Page not found.");
  expect(html).toContain("<title>Not found — Jalo Moster</title>");
  expect(html).not.toContain("Back to projects");
  expect(html).not.toContain("agentic development");
});
