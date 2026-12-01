import { cp, mkdir, rm } from "node:fs/promises";
import tailwindPlugin from "bun-plugin-tailwind";
import { getAllArticles } from "../src/content/articles";
import { projects } from "../src/content/projects";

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
// Vercel serves a root 404.html with status 404 when no file or rewrite matches.
// Same shell as index.html, so the client `*` route still paints NotFoundPage.
await cp("dist/index.html", "dist/404.html");
// cleanUrls stays off, so <segment>/<slug>.html would not be /<segment>/<slug>.
// <segment>/<slug>/index.html is that URL when trailingSlash is false.
await emitSlugShells(
  "articles",
  getAllArticles().map((article) => article.slug),
);
await emitSlugShells(
  "projects",
  projects.map((project) => project.slug),
);

async function emitSlugShells(segment: string, slugs: string[]) {
  for (const slug of slugs) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new Error(`${segment} slug is not a single path segment: ${slug}`);
    }
    const dir = `dist/${segment}/${slug}`;
    await mkdir(dir, { recursive: true });
    await cp("dist/index.html", `${dir}/index.html`);
  }
}
