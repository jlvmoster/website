import { expect, test } from "bun:test";
import { lowercaseCanonicalLocation } from "./canonicalPath";

test("lowercaseCanonicalLocation maps mixed-case routes to slashless lowercase paths", () => {
  expect(lowercaseCanonicalLocation("/About")).toBe("/about");
  expect(lowercaseCanonicalLocation("/ABOUT")).toBe("/about");
  expect(lowercaseCanonicalLocation("/Articles")).toBe("/articles");
  expect(lowercaseCanonicalLocation("/Projects")).toBe("/projects");
  expect(lowercaseCanonicalLocation("/Uses")).toBe("/uses");
  expect(lowercaseCanonicalLocation("/About/")).toBe("/about");
  expect(lowercaseCanonicalLocation("/Articles/hello-world")).toBe(
    "/articles/hello-world",
  );
  expect(lowercaseCanonicalLocation("/articles/Hello-World")).toBe(
    "/articles/hello-world",
  );
  expect(lowercaseCanonicalLocation("/Projects/moster-dev")).toBe(
    "/projects/moster-dev",
  );
  expect(lowercaseCanonicalLocation("/Projects/llm-wiki-harness")).toBe(
    "/projects/llm-wiki-harness",
  );
  expect(lowercaseCanonicalLocation("/Projects/LLM-Wiki-Harness")).toBe(
    "/projects/llm-wiki-harness",
  );
});

test("lowercaseCanonicalLocation preserves a query string", () => {
  expect(lowercaseCanonicalLocation("/Articles", "?foo=1")).toBe(
    "/articles?foo=1",
  );
  expect(lowercaseCanonicalLocation("/About/", "?foo=1&bar=2")).toBe(
    "/about?foo=1&bar=2",
  );
});

test("lowercaseCanonicalLocation leaves canonical, asset, and unknown paths alone", () => {
  expect(lowercaseCanonicalLocation("/about")).toBeNull();
  expect(lowercaseCanonicalLocation("/articles/hello-world")).toBeNull();
  expect(lowercaseCanonicalLocation("/")).toBeNull();
  expect(lowercaseCanonicalLocation("/images/avatar.jpg")).toBeNull();
  expect(lowercaseCanonicalLocation("/Images/avatar.jpg")).toBeNull();
  expect(lowercaseCanonicalLocation("/favicon.ico")).toBeNull();
  expect(lowercaseCanonicalLocation("/cv.pdf")).toBeNull();
  expect(lowercaseCanonicalLocation("/FOO")).toBeNull();
  expect(lowercaseCanonicalLocation("/Articles/Not_A_Slug")).toBeNull();
  expect(lowercaseCanonicalLocation("/Articles/this-slug-does-not-exist")).toBe(
    "/articles/this-slug-does-not-exist",
  );
});

test("lowercaseCanonicalLocation rejects open-redirect path shapes", () => {
  expect(lowercaseCanonicalLocation("//About")).toBeNull();
  expect(lowercaseCanonicalLocation("//evil.example/About")).toBeNull();
  expect(lowercaseCanonicalLocation("/\\About")).toBeNull();
  expect(lowercaseCanonicalLocation("https://evil.example/About")).toBeNull();
  expect(
    lowercaseCanonicalLocation("/About", "https://evil.example"),
  ).toBeNull();
});
