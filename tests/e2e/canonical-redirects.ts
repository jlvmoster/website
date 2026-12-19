import { type APIRequestContext, expect } from "@playwright/test";

const BASE = "http://127.0.0.1";

function locationUrl(location: string | undefined) {
  return new URL(location ?? "", BASE);
}

function expectSafeLocation(location: string | undefined) {
  const raw = location ?? "";
  expect(raw.startsWith("/")).toBe(true);
  expect(raw.startsWith("//")).toBe(false);
  const url = locationUrl(raw);
  expect(url.origin).toBe(BASE);
  expect(url.pathname.startsWith("/")).toBe(true);
  expect(url.pathname.startsWith("//")).toBe(false);
}

async function followCanonicalRedirects(
  request: APIRequestContext,
  path: string,
) {
  let current = path;
  const hops: string[] = [];

  for (let i = 0; i < 4; i++) {
    const response = await request.get(current, { maxRedirects: 0 });
    if (response.status() !== 308) {
      return { response, hops, finalPath: current };
    }
    const location = response.headers().location;
    expectSafeLocation(location);
    const next = locationUrl(location);
    current = `${next.pathname}${next.search}`;
    hops.push(current);
  }

  throw new Error(`too many redirects from ${path}`);
}

export async function expectLowercaseCanonicalRedirects(
  request: APIRequestContext,
) {
  const direct: Array<[string, string]> = [
    ["/About", "/about"],
    ["/ABOUT", "/about"],
    ["/Articles", "/articles"],
    ["/Projects", "/projects"],
    ["/Uses", "/uses"],
    ["/Articles?foo=1", "/articles?foo=1"],
    ["/Articles/hello-world", "/articles/hello-world"],
    ["/articles/Hello-World", "/articles/hello-world"],
    ["/Projects/moster-dev", "/projects/moster-dev"],
    ["/Projects/llm-wiki-harness", "/projects/llm-wiki-harness"],
    ["/Projects/LLM-Wiki-Harness", "/projects/llm-wiki-harness"],
  ];

  for (const [from, to] of direct) {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status(), from).toBe(308);
    const location = response.headers().location;
    expectSafeLocation(location);
    const url = locationUrl(location);
    expect(`${url.pathname}${url.search}`, from).toBe(to);
  }

  const slashed = await followCanonicalRedirects(request, "/About/?foo=1");
  expect(slashed.hops.length).toBeGreaterThan(0);
  expect(slashed.hops.at(-1)).toBe("/about?foo=1");
  expect(slashed.response.status()).toBe(200);

  const mixedArticle = await followCanonicalRedirects(
    request,
    "/Articles/hello-world/",
  );
  expect(mixedArticle.hops.at(-1)).toBe("/articles/hello-world");
  expect(mixedArticle.response.status()).toBe(200);

  const avatar = await request.get("/images/avatar.jpg");
  expect(avatar.status()).toBe(200);
  const favicon = await request.get("/favicon.ico");
  expect(favicon.status()).toBe(200);
  const cv = await request.get("/cv.pdf");
  expect(cv.status()).toBe(200);

  const unknown = await request.get("/FOO", { maxRedirects: 0 });
  expect(unknown.status()).toBe(404);

  const missingArticle = await followCanonicalRedirects(
    request,
    "/Articles/this-slug-does-not-exist",
  );
  expect(missingArticle.hops).toContain("/articles/this-slug-does-not-exist");
  expect(missingArticle.response.status()).toBe(404);
}
