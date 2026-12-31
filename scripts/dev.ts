import index from "../src/index.html";
import {
  metaForPathname,
  sitemapXml,
  stampDocument,
} from "../src/lib/siteMeta";
import { contributionsResponse } from "./contributions-route";

// Bun bundles the HTML import and injects the dev client only when that
// import is itself a route. Page routes stamp the shell the same way the build does.
const shellPath = "/__shell";

async function page(req: Request): Promise<Response> {
  const shell = await fetch(new URL(shellPath, req.url));
  const html = stampDocument(
    await shell.text(),
    metaForPathname(new URL(req.url).pathname),
  ).replace(
    '<script type="module"',
    '<script>globalThis.process||={env:{NODE_ENV:"development"}}</script><script type="module"',
  );
  const headers = new Headers(shell.headers);
  headers.delete("content-length");
  headers.delete("etag");
  return new Response(html, { status: shell.status, headers });
}

async function publicAsset(pathname: string): Promise<Response> {
  const path = decodeURIComponent(pathname);
  if (path.includes("..") || path.includes("\\")) {
    return new Response("Not found", { status: 404 });
  }

  const file = Bun.file(`public${path}`);
  if (!(await file.exists())) return new Response("Not found", { status: 404 });
  return new Response(file);
}

const server = Bun.serve({
  port: 3000,
  development: {
    hmr: true,
    console: true,
  },
  routes: {
    [shellPath]: index,
    "/": (req) => page(req),
    "/api/contributions": (req) => contributionsResponse(req),
    "/images/*": (req) => publicAsset(new URL(req.url).pathname),
    "/cv.pdf": new Response(Bun.file("public/cv.pdf")),
    "/favicon.ico": new Response(Bun.file("public/favicon.ico")),
    "/robots.txt": new Response(Bun.file("public/robots.txt")),
    "/sitemap.xml": () =>
      new Response(sitemapXml(), {
        headers: { "content-type": "application/xml; charset=utf-8" },
      }),
    "/og-1.png": new Response(Bun.file("public/og-1.png")),
    "/*": (req) => page(req),
  },
});

console.log(`dev server: ${server.url}`);
