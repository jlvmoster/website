import { expect, test } from "bun:test";
import { getAllArticles } from "../content/articles";
import { projects } from "../content/projects";
import { careerExperiencePhrase } from "./careerYears";
import {
  absoluteUrl,
  indexablePages,
  metaForPathname,
  notFoundShell,
  OG_IMAGE_ALT,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_PATH,
  OG_IMAGE_WIDTH,
  routeMeta,
  SITE_ORIGIN,
  sitemapXml,
  socialMetaEntries,
  stampDocument,
} from "./siteMeta";

const routes = [
  "/",
  "/about",
  "/articles",
  "/articles/hello-world",
  "/articles/building-a-trustworthy-llm-wiki",
  "/projects",
  "/projects/moster-dev",
  "/projects/llm-wiki-harness",
  "/uses",
];

test("sitemap lists every route, every article slug, and every project slug", () => {
  const xml = sitemapXml();
  for (const path of routes) {
    expect(xml).toContain(`<loc>${absoluteUrl(path)}</loc>`);
  }
  for (const article of getAllArticles()) {
    expect(xml).toContain(
      `<loc>${absoluteUrl(`/articles/${article.slug}`)}</loc>`,
    );
    expect(xml).toContain(`<lastmod>${article.date}</lastmod>`);
  }
  for (const project of projects) {
    expect(xml).toContain(
      `<loc>${absoluteUrl(`/projects/${project.slug}`)}</loc>`,
    );
  }
  expect(xml).not.toContain("this-slug-does-not-exist");
  expect(indexablePages().map((page) => page.path)).toEqual([
    "/",
    "/about",
    "/articles",
    "/projects",
    "/uses",
    ...getAllArticles().map((article) => `/articles/${article.slug}`),
    ...projects.map((project) => `/projects/${project.slug}`),
  ]);
});

test("about description uses the career experience phrase", () => {
  const phrase = careerExperiencePhrase();
  const lead = phrase.charAt(0).toUpperCase() + phrase.slice(1);
  expect(routeMeta.about.description).toBe(
    `Sr. Lead Software Engineer at Chick-fil-A. ${lead} building data-intensive systems in Spark, Databricks, and Delta Lake.`,
  );
});

test("social meta covers title, description, url, image, alt, and card type", () => {
  const keys = socialMetaEntries(routeMeta.home).map((entry) => entry.key);
  expect(keys).toEqual([
    "og:title",
    "og:description",
    "og:url",
    "og:image",
    "og:image:alt",
    "og:image:width",
    "og:image:height",
    "og:type",
    "twitter:card",
    "twitter:title",
    "twitter:description",
    "twitter:url",
    "twitter:image",
    "twitter:image:alt",
  ]);

  const article = metaForPathname("/articles/hello-world");
  expect(article.type).toBe("article");
  expect(article.title).toBe("Hello, world — Jalo Moster");
  const entries = socialMetaEntries(article);
  expect(entries.find((entry) => entry.key === "og:url")?.content).toBe(
    `${SITE_ORIGIN}/articles/hello-world`,
  );
  expect(entries.find((entry) => entry.key === "og:image")?.content).toBe(
    `${SITE_ORIGIN}${OG_IMAGE_PATH}`,
  );
  expect(entries.find((entry) => entry.key === "og:image:alt")?.content).toBe(
    OG_IMAGE_ALT,
  );
  expect(entries.find((entry) => entry.key === "twitter:card")?.content).toBe(
    "summary_large_image",
  );
  const project = metaForPathname("/projects/moster-dev");
  expect(project.type).toBe("website");
  expect(project.title).toBe("moster.dev — Jalo Moster");
  expect(project.description).toContain("agentic development");
  expect(
    socialMetaEntries(project).find((entry) => entry.key === "og:url")?.content,
  ).toBe(`${SITE_ORIGIN}/projects/moster-dev`);
  expect(metaForPathname("/missing").title).toBe("Not found — Jalo Moster");
  expect(metaForPathname("/missing").omitUrl).toBe(true);
  expect(metaForPathname("/articles/missing").title).toBe(
    "Article not found — Jalo Moster",
  );
  expect(metaForPathname("/articles/missing").description).toBe(
    "That article does not exist (yet).",
  );
  expect(metaForPathname("/articles/missing").omitUrl).toBe(true);
  expect(metaForPathname("/projects/missing").title).toBe(
    "Not found — Jalo Moster",
  );
  expect(metaForPathname("/projects/missing").omitUrl).toBe(true);
  expect(
    socialMetaEntries(notFoundShell).map((entry) => entry.key),
  ).not.toContain("og:url");
  expect(
    socialMetaEntries(notFoundShell).map((entry) => entry.key),
  ).not.toContain("twitter:url");
});

test("stampDocument replaces title and social tags", () => {
  const stamped = stampDocument(
    '<!doctype html><head><title>Old</title><meta property="og:title" content="Old" /></head><body></body>',
    {
      ...routeMeta.home,
      title: 'Tom & "Jerry"',
      description: "a <b> & c",
    },
  );

  expect(stamped).toContain('<title>Tom &amp; "Jerry"</title>');
  expect(stamped).toContain(
    'property="og:description" content="a &lt;b&gt; &amp; c"',
  );
  expect(stamped).toContain('name="description" content="a &lt;b&gt; &amp; c"');
  expect(stamped).toContain('rel="canonical" href="https://moster.dev/"');
  expect(stamped).not.toContain('content="Old"');
  expect(stamped.match(/property="og:title"/g)?.length).toBe(1);
  expect(stamped.match(/name="description"/g)?.length).toBe(1);
  expect(stamped.match(/rel="canonical"/g)?.length).toBe(1);
  expect(stamped.match(/rel="icon"/g)?.length).toBe(1);
  expect(stamped).toContain('<link rel="icon" href="/favicon.ico" />');
});

test("build shells stamp one description and a clean canonical", () => {
  const shell =
    "<!doctype html><head><title>Old</title><!-- site-meta --></head><body></body>";

  for (const page of indexablePages()) {
    const html = stampDocument(shell, page);
    const url = absoluteUrl(page.path);
    expect(html.match(/<meta\b[^>]*name="description"/g)).toHaveLength(1);
    expect(html).toContain(
      `<meta name="description" content="${page.description}" />`,
    );
    expect(html.match(/rel="canonical"/g)).toHaveLength(1);
    expect(html).toContain(`<link rel="canonical" href="${url}" />`);
    expect(html.match(/rel="icon"/g)).toHaveLength(1);
    expect(html).toContain('<link rel="icon" href="/favicon.ico" />');
    expect(html).not.toContain("index.html");
    expect(url.endsWith("/")).toBe(page.path === "/");
    const again = stampDocument(html, page);
    expect(again.match(/name="description"/g)).toHaveLength(1);
    expect(again.match(/rel="canonical"/g)).toHaveLength(1);
    expect(again.match(/rel="icon"/g)).toHaveLength(1);
  }

  const missing = stampDocument(shell, notFoundShell);
  expect(missing.match(/name="description"/g)).toHaveLength(1);
  expect(missing).toContain(
    `<meta name="description" content="${notFoundShell.description}" />`,
  );
  expect(missing).not.toContain("og:url");
  expect(missing).not.toContain("twitter:url");
  expect(missing).not.toContain("canonical");
  expect(missing.match(/rel="icon"/g)).toHaveLength(1);
  expect(missing).toContain('<link rel="icon" href="/favicon.ico" />');

  const articleMissing = stampDocument(
    shell,
    metaForPathname("/articles/this-slug-does-not-exist"),
  );
  expect(articleMissing).toContain(
    "<title>Article not found — Jalo Moster</title>",
  );
  expect(articleMissing).toContain(
    '<meta name="description" content="That article does not exist (yet)." />',
  );
  expect(articleMissing).toContain(
    'property="og:title" content="Article not found — Jalo Moster"',
  );
  expect(articleMissing).toContain(
    'property="og:description" content="That article does not exist (yet)."',
  );
  expect(articleMissing).toContain(
    'name="twitter:title" content="Article not found — Jalo Moster"',
  );
  expect(articleMissing).toContain(
    'name="twitter:description" content="That article does not exist (yet)."',
  );
  expect(articleMissing).not.toContain("og:url");
  expect(articleMissing).not.toContain("twitter:url");
  expect(articleMissing).not.toContain("canonical");
  expect(absoluteUrl(metaForPathname("/about/").path)).toBe(
    "https://moster.dev/about",
  );
});

test("robots.txt points at the sitemap and the og image is 1200x630", async () => {
  const robots = await Bun.file("public/robots.txt").text();
  expect(robots).toContain(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`);

  const bytes = new Uint8Array(await Bun.file("public/og-1.png").arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  expect(String.fromCharCode(...bytes.slice(12, 16))).toBe("IHDR");
  expect(view.getUint32(16)).toBe(OG_IMAGE_WIDTH);
  expect(view.getUint32(20)).toBe(OG_IMAGE_HEIGHT);
});
