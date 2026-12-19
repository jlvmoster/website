import { expect, test } from "bun:test";
import { SLUG_PATTERN } from "../lib/siteMeta";
import {
  getAdjacentProjects,
  getProjectBySlug,
  type Project,
  projects,
} from "./projects";

function stub(slug: string): Project {
  return {
    slug,
    name: slug,
    description: slug,
    link: { href: "https://example.com", label: slug },
    logo: "/images/logos/moster.svg",
    caseStudy: {
      description: slug,
      sections: [{ heading: slug, body: slug }],
    },
  };
}

test("projects include the moster.dev and LLM Wiki Harness case studies", () => {
  expect(projects.map((project) => project.slug)).toEqual([
    "moster-dev",
    "llm-wiki-harness",
  ]);
  expect(getProjectBySlug("moster-dev")?.name).toBe("moster.dev");
  expect(getProjectBySlug("llm-wiki-harness")?.name).toBe("LLM Wiki Harness");
  expect(getProjectBySlug("todo")).toBeUndefined();
  expect(getAdjacentProjects("moster-dev")).toEqual({
    previous: projects[1],
  });
  expect(getAdjacentProjects("llm-wiki-harness")).toEqual({
    next: projects[0],
  });
});

test("project slugs are unique single path segments", () => {
  const slugs = projects.map((project) => project.slug);
  expect(new Set(slugs).size).toBe(slugs.length);
  for (const slug of slugs) {
    expect(slug).toMatch(SLUG_PATTERN);
  }
});

test("getAdjacentProjects hides neighbors for a single project", () => {
  expect(getAdjacentProjects("only", [stub("only")])).toEqual({});
});

test("getAdjacentProjects returns previous and next in article list direction", () => {
  const list = [stub("first"), stub("middle"), stub("last")];

  expect(getAdjacentProjects("first", list)).toEqual({
    next: undefined,
    previous: list[1],
  });
  expect(getAdjacentProjects("middle", list)).toEqual({
    next: list[0],
    previous: list[2],
  });
  expect(getAdjacentProjects("last", list)).toEqual({
    next: list[1],
    previous: undefined,
  });
  expect(getAdjacentProjects("missing", list)).toEqual({});
});
