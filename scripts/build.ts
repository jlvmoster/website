import { cp, mkdir, rm } from "node:fs/promises";
import tailwindPlugin from "bun-plugin-tailwind";
import { getAllArticles } from "../src/content/articles";
import { projects } from "../src/content/projects";
import {
  articleNotFoundShell,
  articlePageMeta,
  notFoundShell,
  type PageMeta,
  projectPageMeta,
  routeMeta,
  SLUG_PATTERN,
  sitemapXml,
  stampDocument,
} from "../src/lib/siteMeta";

await rm("dist", { recursive: true, force: true });

const result = await Bun.build({
  entrypoints: ["src/index.html"],
  outdir: "dist",
  publicPath: "/",
  minify: true,
  sourcemap: "linked",
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
  plugins: [tailwindPlugin],
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

await cp("public", "dist", { recursive: true });

const template = await Bun.file("dist/index.html").text();

async function emit(file: string, meta: PageMeta) {
  await mkdir(file.slice(0, file.lastIndexOf("/")), { recursive: true });
  await Bun.write(file, stampDocument(template, meta));
}

// Files win over vercel.json rewrites. trailingSlash is false and cleanUrls
// stays off, so dist/<route>/index.html is that URL. vercel.json redirects
// send /index.html and */index.html to the slashless path.
for (const page of Object.values(routeMeta)) {
  const file =
    page.path === "/" ? "dist/index.html" : `dist${page.path}/index.html`;
  await emit(file, page);
}

for (const article of getAllArticles()) {
  if (!SLUG_PATTERN.test(article.slug)) {
    throw new Error(
      `article slug is not a single path segment: ${article.slug}`,
    );
  }
  await emit(
    `dist/articles/${article.slug}/index.html`,
    articlePageMeta(article),
  );
}

for (const project of projects) {
  if (!SLUG_PATTERN.test(project.slug)) {
    throw new Error(
      `project slug is not a single path segment: ${project.slug}`,
    );
  }
  await emit(
    `dist/projects/${project.slug}/index.html`,
    projectPageMeta(project),
  );
}

// Vercel serves a root 404.html with status 404 when no file or rewrite matches.
// Same shell as the app, so the client `*` route still paints NotFoundPage.
await emit("dist/404.html", notFoundShell);
// Unknown /articles/<slug> rewrites here with status 404 so the raw shell
// matches the hydrated article-not-found title and description.
await emit("dist/article-404.html", articleNotFoundShell);
await Bun.write("dist/sitemap.xml", sitemapXml());
