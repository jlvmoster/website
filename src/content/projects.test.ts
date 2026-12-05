import { expect, test } from "bun:test";
import { SLUG_PATTERN } from "../lib/siteMeta";
import { type ArticleWithSlug, getAdjacentArticles } from "./articles";
import {
  getAdjacentProjects,
  getProjectBySlug,
  type Project,
  projects,
} from "./projects";

const NullArticle = () => null;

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

function articleStub(slug: string): ArticleWithSlug {
  return {
    slug,
    title: slug,
    description: slug,
    date: "2026-01-01",
    readingMinutes: 1,
    Component: NullArticle,
  };
}

test("projects include only the moster.dev case study", () => {
  expect(projects.map((project) => project.slug)).toEqual(["moster-dev"]);
  expect(getProjectBySlug("moster-dev")?.name).toBe("moster.dev");
  expect(getProjectBySlug("todo")).toBeUndefined();
  expect(getAdjacentProjects("moster-dev")).toEqual({});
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

test("getAdjacentProjects matches getAdjacentArticles on the same order", () => {
  const slugs = ["first", "middle", "last"];
  const list = slugs.map(stub);
  const articles = slugs.map(articleStub);

  for (const slug of [...slugs, "missing"]) {
    const projectNeighbors = getAdjacentProjects(slug, list);
    const articleNeighbors = getAdjacentArticles(slug, articles);
    expect(projectNeighbors.next?.slug).toBe(articleNeighbors.next?.slug);
    expect(projectNeighbors.previous?.slug).toBe(
      articleNeighbors.previous?.slug,
    );
  }

  const onlyProjects = getAdjacentProjects("only", [stub("only")]);
  const onlyArticles = getAdjacentArticles("only", [articleStub("only")]);
  expect(onlyProjects.next?.slug).toBe(onlyArticles.next?.slug);
  expect(onlyProjects.previous?.slug).toBe(onlyArticles.previous?.slug);
});
