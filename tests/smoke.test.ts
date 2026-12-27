import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { App } from "../src/App";
import { careerExperiencePhrase } from "../src/lib/careerYears";

test("App renders without throwing and contains the canonical home content", () => {
  const html = renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: ["/"] }, createElement(App)),
  );
  const text = html.replace(/&#x27;/g, "'");

  expect(text).toContain("It's my pleasure to invite you into my portfolio.");
  expect(text).toContain(
    "Software engineer building data systems at Chick-fil-A.",
  );
  expect(html).toMatch(/<h2[^>]*>Writing<\/h2>/);
  expect(html).toMatch(/<h3[^>]*>[\s\S]*Hello, world/);
  expect(html).toMatch(/href="\/articles"[^>]*>View all/);
  expect(html).toContain("focus-visible:text-accent");

  for (const url of [
    "https://github.com/jlvmoster",
    "https://instagram.com/jlvmoster",
    "https://linkedin.com/in/jlvmoster",
    "mailto:jalo@moster.dev",
  ]) {
    expect(html).toContain(url);
  }

  expect(html).toContain("Jalo Moster");
  expect(html).toContain("Back to top");
});

test("HomePage leaves the document title to the shell", () => {
  const html = renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: ["/"] }, createElement(App)),
  );

  expect(html).not.toContain("<title");
  expect(html).not.toMatch(/<meta\b[^>]*\bname="description"/);
});

test("UsesPage lists i-have-adhd between ponytail and context7, and Mobbin with the UI/UX skills", () => {
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/uses"] },
      createElement(App),
    ),
  );

  const ponytail = html.indexOf('href="https://ponytail.dev/"');
  const adhd = html.indexOf('href="https://github.com/ayghri/i-have-adhd"');
  const context7 = html.indexOf('href="https://context7.com/"');
  expect(ponytail).toBeGreaterThan(-1);
  expect(adhd).toBeGreaterThan(ponytail);
  expect(context7).toBeGreaterThan(adhd);
  expect(html).toContain("ADHD-friendly output skill.");

  const proMax = html.indexOf('href="https://uupm.cc/"');
  const taste = html.indexOf('href="https://github.com/Leonxlnx/taste-skill"');
  const impeccable = html.indexOf(
    'href="https://github.com/pbakaus/impeccable"',
  );
  const mobbin = html.indexOf('href="https://mobbin.com/"');
  const emil = html.indexOf('href="https://github.com/emilkowalski/skills"');
  expect(proMax).toBeGreaterThan(-1);
  expect(taste).toBeGreaterThan(proMax);
  expect(impeccable).toBeGreaterThan(taste);
  expect(mobbin).toBeGreaterThan(impeccable);
  expect(emil).toBeGreaterThan(mobbin);
});

test("AboutPage renders the career length", () => {
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/about"] },
      createElement(App),
    ),
  );

  expect(html).not.toContain("<title");
  expect(html).toContain(careerExperiencePhrase());
  expect(html).toContain(
    "of experience designing and shipping data-intensive software.",
  );
  expect(html).toContain("mailto:jalo@moster.dev");
  expect(html).toContain("I usually reply within two days");
  expect(html).toContain('aria-live="polite"');
  expect(html).toContain("basketball, golf, and pickleball");
  expect(html).toContain("starting golf from the ground up");
  expect(html).toContain("Rapsodo MLM2PRO");
  expect(html).toContain("Odyssey Ai-ONE putter");
  expect(html).not.toContain("disc golf");
});

test("article detail renders dek, datetime, reading time, and the newer article", () => {
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/articles/hello-world"] },
      createElement(App),
    ),
  );

  const text = html.replace(/&#x27;/g, "'");

  expect(text).toContain("Why this site exists and what's coming.");
  expect(html).toMatch(/<time[^>]*dateTime="2026-05-18"/);
  expect(html).toContain("1 min read");
  expect(html).toContain("More writing");
  expect(html).toContain("How I built moster.dev");
  expect(html).toContain('href="/articles/how-i-built-moster-dev"');
});

test("UsesPage lists the LLM Wiki Harness mention under AI tools", () => {
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/uses"] },
      createElement(App),
    ),
  );

  expect(html).toContain('href="/projects/llm-wiki-harness"');
  expect(html).toContain("LLM Wiki Harness");
  expect(html).toContain("Obsidian Headless");
  expect(html).toContain("qmd hybrid search");
  expect(html).toContain("git bundle");
});

test("LLM Wiki article renders its title, dek, and reading time", () => {
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/articles/building-a-trustworthy-llm-wiki"] },
      createElement(App),
    ),
  );

  expect(html).not.toContain("<title");
  expect(html).toContain(
    "How I keep agent-written notes auditable: four vault layers, separate roles, local search, and a human gate before anything learned from a session is kept.",
  );
  expect(html).toContain("12 min read");
  expect(html).toMatch(/<time[^>]*dateTime="2026-12-19"/);
  expect(html).toContain("Four-layer vault isolation");
  expect(html).toContain("41 of 57 facts");
});

test("how-i-built article renders its title, dek, and reading time", () => {
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/articles/how-i-built-moster-dev"] },
      createElement(App),
    ),
  );

  expect(html).not.toContain("<title");
  expect(html).toContain(
    "Why I built moster.dev, the stack I chose, and the bot team that helps me ship it.",
  );
  expect(html).toContain("3 min read");
  expect(html).toMatch(/<time[^>]*dateTime="2026-12-01"/);
});
