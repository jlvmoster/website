import { expect, test } from "bun:test";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { SLUG_PATTERN } from "../src/lib/siteMeta";

async function filesUnder(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await filesUnder(path)));
    else files.push(path);
  }
  return files;
}

test("vercel.json rewrites only the registered client routes to the SPA shell", async () => {
  const config = await Bun.file("vercel.json").json();

  // cleanUrls would publish 404.html at /404 with status 200. Leave it off.
  expect(config.cleanUrls ?? false).toBe(false);
  expect(config.trailingSlash).toBe(false);
  expect(config.routes).toBeUndefined();
  expect(config.redirects).toEqual([
    { source: "/index.html", destination: "/", permanent: true },
    {
      source: "/:path+/index.html",
      destination: "/:path+",
      permanent: true,
    },
  ]);
  // Known /articles/<slug> and /projects/<slug> paths are files emitted by the build, not a rewrite.
  // The article slug rewrite runs only after a filesystem miss and keeps HTTP 404.
  expect(config.rewrites).toEqual([
    { source: "/about", destination: "/index.html" },
    { source: "/articles", destination: "/index.html" },
    { source: "/projects", destination: "/index.html" },
    { source: "/uses", destination: "/index.html" },
    {
      source: "/articles/:slug([a-z0-9]+(?:-[a-z0-9]+)*)",
      destination: "/article-404.html",
      statusCode: 404,
    },
  ]);
  expect(SLUG_PATTERN.source).toBe("^[a-z0-9]+(?:-[a-z0-9]+)*$");
});

test("api/ contains no test or spec files", async () => {
  const leaked = (await filesUnder("api")).filter((file) => {
    const name = file.split("/").pop() ?? "";
    return name.includes(".test.") || name.includes(".spec.");
  });
  expect(leaked).toEqual([]);
});
