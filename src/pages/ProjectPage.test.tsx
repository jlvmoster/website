import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { App } from "../App";
import { getProjectBySlug, type Project } from "../content/projects";
import { ProjectPage } from "./ProjectPage";

function render(path: string) {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [path] }, createElement(App)),
  );
}

test("project cards link to the case study", () => {
  const html = render("/projects");

  expect(html).toContain('href="/projects/moster-dev"');
  expect(html).toContain('href="/projects/llm-wiki-harness"');
  expect(html).not.toContain('href="/projects/todo"');
  expect(html).not.toContain('href="https://github.com/jlvmoster/website"');
});

test("the moster.dev case study shows back and the later neighbor", () => {
  const html = render("/projects/moster-dev");

  expect(html).not.toContain("<title");
  expect(html).toContain("learning on agentic development");
  const spotlight =
    getProjectBySlug("moster-dev")?.caseStudy.attributions?.[0]?.links[0]?.href;
  expect(spotlight).toBeTruthy();
  expect(html).toContain(spotlight ?? "");
  expect(html).toContain('rel="noopener noreferrer"');
  expect(html).toContain("Back to projects");
  expect(html).toContain('href="/projects"');
  expect(html).toContain("More projects");
  expect(html).toContain("Read project");
  expect(html).toContain(">Previous<");
  expect(html).not.toContain(">Next<");
  expect(html).toContain('href="/projects/llm-wiki-harness"');
  expect(html).toContain('href="https://github.com/jlvmoster/website"');
});

test("the LLM Wiki Harness case study shows the earlier neighbor", () => {
  const html = render("/projects/llm-wiki-harness");

  expect(html).not.toContain("<title");
  expect(html).toContain("each layer has one owner");
  expect(html).toContain("Back to projects");
  expect(html).toContain("More projects");
  expect(html).toContain(">Next<");
  expect(html).not.toContain(">Previous<");
  expect(html).toContain('href="/projects/moster-dev"');
  expect(html).toContain(
    'href="https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f"',
  );
});

function stub(slug: string, name: string): Project {
  return {
    slug,
    name,
    description: `${name} blurb`,
    link: { href: "https://example.com", label: name },
    logo: "/images/logos/moster.svg",
    caseStudy: {
      description: `${name} dek`,
      sections: [{ heading: "Why", body: `${name} body` }],
    },
  };
}

const stubs = [
  stub("alpha", "Alpha"),
  stub("bravo", "Bravo"),
  stub("charlie", "Charlie"),
];

function renderStub(slug: string) {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [`/projects/${slug}`] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: "/projects/:slug",
          element: createElement(ProjectPage, { projects: stubs }),
        }),
      ),
    ),
  );
}

function neighborNav(html: string) {
  const start = html.indexOf('<nav aria-labelledby="more-projects-heading"');
  expect(start).toBeGreaterThan(-1);
  const end = html.indexOf("</nav>", start);
  expect(end).toBeGreaterThan(start);
  return html.slice(start, end);
}

test("a middle project uses the article neighbor shell", () => {
  const nav = neighborNav(renderStub("bravo"));

  expect(nav).toContain(
    '<h2 id="more-projects-heading" class="text-sm font-semibold text-zinc-800 dark:text-zinc-100">More projects</h2>',
  );
  expect(nav).toContain(
    '<div class="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2">',
  );
  expect(nav.match(/<h2/g)?.length).toBe(1);
  expect(nav.match(/<h3/g)?.length).toBe(2);
  expect(nav).toContain(">Read project<");
  expect(nav).not.toContain("Next project");
  expect(nav).not.toContain("Previous project");
  expect(nav).toContain(">Next</p>");
  expect(nav).toContain(">Previous</p>");
  expect(nav).toContain("Alpha blurb");
  expect(nav).toContain("Charlie blurb");
  expect(nav.indexOf('href="/projects/alpha"')).toBeLessThan(
    nav.indexOf('href="/projects/charlie"'),
  );
  expect(nav).not.toContain("https://example.com");
});

test("the first project shows only Previous in the two-column grid", () => {
  const nav = neighborNav(renderStub("alpha"));

  expect(nav).toContain(
    '<div class="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2">',
  );
  expect(nav.match(/<h3/g)?.length).toBe(1);
  expect(nav).toContain(">Previous</p>");
  expect(nav).not.toContain(">Next</p>");
  expect(nav).toContain('href="/projects/bravo"');
  expect(nav).toContain(">Read project<");
});

test("the last project shows only Next in the two-column grid", () => {
  const nav = neighborNav(renderStub("charlie"));

  expect(nav).toContain(
    '<div class="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2">',
  );
  expect(nav.match(/<h3/g)?.length).toBe(1);
  expect(nav).toContain(">Next</p>");
  expect(nav).not.toContain(">Previous</p>");
  expect(nav).toContain('href="/projects/bravo"');
  expect(nav).toContain(">Read project<");
});

test("an unknown project slug renders the site not-found page", () => {
  const html = render("/projects/this-slug-does-not-exist");

  expect(html).toContain("Page not found.");
  expect(html).not.toContain("<title");
  expect(html).not.toContain("Back to projects");
  expect(html).not.toContain("agentic development");
});
