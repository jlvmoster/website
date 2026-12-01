import { expect, test } from "bun:test";
import { getAllArticles } from "../content/articles";
import {
  absoluteUrl,
  indexablePages,
  metaForPathname,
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
  "/projects",
  "/uses",
];

test("sitemap lists every route and every article slug", () => {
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
  expect(xml).not.toContain("this-slug-does-not-exist");
  expect(indexablePages().map((page) => page.path)).toEqual([
    "/",
    "/about",
    "/articles",
    "/projects",
    "/uses",
    ...getAllArticles().map((article) => `/articles/${article.slug}`),
  ]);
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
  expect(metaForPathname("/missing").title).toBe("Not found — Jalo Moster");
  expect(metaForPathname("/articles/missing").title).toBe(
    "Article not found — Jalo Moster",
  );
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
  expect(stamped).not.toContain('content="Old"');
  expect(stamped.match(/property="og:title"/g)?.length).toBe(1);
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
