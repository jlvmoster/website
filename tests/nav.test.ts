import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { App } from "../src/App";

const navHrefs = ["/about", "/articles", "/projects", "/uses"] as const;
const underline =
  'class="absolute inset-x-1 -bottom-px h-px bg-linear-to-r from-accent/0 via-accent/70 to-accent/0"';

function render(path: string) {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [path] }, createElement(App)),
  );
}

function region(html: string, tag: "header" | "footer") {
  const start = html.indexOf(`<${tag}`);
  const end = html.indexOf(`</${tag}>`);
  return html.slice(start, end);
}

function openingTags(html: string, href: string) {
  return (
    html.match(new RegExp(`<a\\b(?=[^>]*\\bhref="${href}")[^>]*>`, "g")) ?? []
  );
}

function classTokens(tag: string) {
  return tag.match(/\bclass="([^"]*)"/)?.[1]?.split(/\s+/) ?? [];
}

function expectActive(html: string, href: string) {
  for (const tag of ["header", "footer"] as const) {
    const tags = openingTags(region(html, tag), href);
    expect(tags).toHaveLength(1);
    expect(tags[0]).toContain('aria-current="page"');
    const tokens = classTokens(tags[0] ?? "");
    expect(tokens).toContain("text-accent");
    expect(tokens).not.toContain("hover:text-accent");
    expect(tokens).not.toContain("active");
  }
}

function expectInactive(html: string, href: string) {
  for (const tag of ["header", "footer"] as const) {
    const tags = openingTags(region(html, tag), href);
    expect(tags).toHaveLength(1);
    expect(tags[0]).not.toContain("aria-current");
    const tokens = classTokens(tags[0] ?? "");
    expect(tokens).toContain("hover:text-accent");
    expect(tokens).not.toContain("text-accent");
    expect(tokens).not.toContain("active");
  }
}

test("nav active state follows the child path and stays case-sensitive", () => {
  const home = render("/");
  for (const href of navHrefs) expectInactive(home, href);
  expect(region(home, "header")).not.toContain(underline);

  const about = render("/about");
  expectActive(about, "/about");
  for (const href of navHrefs) {
    if (href !== "/about") expectInactive(about, href);
  }

  for (const path of ["/articles", "/articles/hello-world"]) {
    const html = render(path);
    expectActive(html, "/articles");
    for (const href of navHrefs) {
      if (href !== "/articles") expectInactive(html, href);
    }
    expect(region(html, "header").split(underline).length - 1).toBe(1);
    expect(region(html, "footer")).not.toContain(underline);
  }

  for (const path of [
    "/Articles",
    "/Articles/hello-world",
    "/articles-extra",
  ]) {
    const html = render(path);
    for (const href of navHrefs) expectInactive(html, href);
    expect(region(html, "header")).not.toContain(underline);
  }

  const project = render("/projects/moster-dev");
  expectActive(project, "/projects");
  for (const href of navHrefs) {
    if (href !== "/projects") expectInactive(project, href);
  }
  expect(region(project, "header").split(underline).length - 1).toBe(1);
});
