import { stat } from "node:fs/promises";
import { lowercaseCanonicalLocation } from "../src/lib/canonicalPath";
import { contributionsResponse } from "./contributions-route";

// Files in dist/ win (Vercel checks the filesystem before rewrites).
// With cleanUrls off and trailingSlash false, /dir serves dist/dir/index.html.
// trailingSlash runs first, then mixed-case canonical routes 308 to lowercase,
// matching Vercel: trailingSlash, vercel.json redirects, then Routing Middleware.
// vercel.json redirects send /index.html and */index.html to the slashless URL.
// vercel.json rewrites then serve fallback shells; a rewrite statusCode is kept.
// Anything else is dist/404.html at 404 — Vercel's root 404 page.

const DIST = "dist";

type Redirect = {
  source: string;
  destination: string;
  permanent?: boolean;
  statusCode?: number;
};
type Rewrite = { source: string; destination: string; statusCode?: number };

const config = (await Bun.file("vercel.json").json()) as {
  redirects?: Redirect[];
  rewrites?: Rewrite[];
  trailingSlash?: boolean;
};

const redirects = config.redirects ?? [];
const rewrites = config.rewrites ?? [];

async function isFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

async function staticFile(pathname: string): Promise<string | null> {
  if (pathname !== "/" && (await isFile(DIST + pathname))) {
    return DIST + pathname;
  }
  const index =
    pathname === "/" ? `${DIST}/index.html` : `${DIST}${pathname}/index.html`;
  return (await isFile(index)) ? index : null;
}

function escapeRegex(value: string): string {
  return value.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
}

function compileSource(source: string): { re: RegExp; keys: string[] } {
  const keys: string[] = [];
  let i = 0;
  let out = "^";
  while (i < source.length) {
    if (source[i] !== ":") {
      out += escapeRegex(source[i] ?? "");
      i += 1;
      continue;
    }
    i += 1;
    let name = "";
    while (i < source.length && /[A-Za-z0-9_]/.test(source[i] ?? "")) {
      name += source[i];
      i += 1;
    }
    keys.push(name);
    if (source[i] === "(") {
      let depth = 0;
      do {
        if (source[i] === "(") depth += 1;
        if (source[i] === ")") depth -= 1;
        out += source[i];
        i += 1;
      } while (i < source.length && depth > 0);
    } else if (source[i] === "+") {
      i += 1;
      out += "(.+)";
    } else if (source[i] === "*") {
      i += 1;
      out += "(.*)";
    } else {
      out += "([^/]+)";
    }
  }
  return { re: new RegExp(`${out}$`), keys };
}

function interpolate(
  destination: string,
  keys: string[],
  match: RegExpMatchArray,
): string {
  let dest = destination;
  keys.forEach((key, index) => {
    const value = match[index + 1] ?? "";
    dest = dest.replaceAll(`/:${key}+`, `/${value}`);
    dest = dest.replaceAll(`/:${key}*`, `/${value}`);
    dest = dest.replaceAll(`/:${key}`, `/${value}`);
  });
  return dest;
}

function matchRule(
  source: string,
  pathname: string,
): { keys: string[]; match: RegExpMatchArray } | null {
  const { re, keys } = compileSource(source);
  const match = pathname.match(re);
  return match ? { keys, match } : null;
}

function redirectStatus(rule: Redirect): number {
  if (rule.statusCode) return rule.statusCode;
  return rule.permanent === false ? 307 : 308;
}

const server = Bun.serve({
  port: Number(process.env.PORT ?? 4173),
  async fetch(req) {
    const url = new URL(req.url);
    const { pathname } = url;
    if (pathname === "/api/contributions") {
      return contributionsResponse(req);
    }
    // Same rule as vercel.json trailingSlash: false. `/` is unchanged.
    if (
      config.trailingSlash === false &&
      pathname.length > 1 &&
      pathname.endsWith("/")
    ) {
      url.pathname = pathname.slice(0, -1);
      return new Response(null, {
        status: 308,
        headers: { Location: `${url.pathname}${url.search}` },
      });
    }

    const lowercaseLocation = lowercaseCanonicalLocation(pathname, url.search);
    if (
      lowercaseLocation?.startsWith("/") &&
      !lowercaseLocation.startsWith("//")
    ) {
      return new Response(null, {
        status: 308,
        headers: { Location: lowercaseLocation },
      });
    }

    for (const rule of redirects) {
      const matched = matchRule(rule.source, pathname);
      if (!matched) continue;
      const destination = interpolate(
        rule.destination,
        matched.keys,
        matched.match,
      );
      return new Response(null, {
        status: redirectStatus(rule),
        headers: { Location: `${destination}${url.search}` },
      });
    }

    const file = await staticFile(pathname);
    if (file) return new Response(Bun.file(file));

    for (const rewrite of rewrites) {
      const matched = matchRule(rewrite.source, pathname);
      if (!matched) continue;
      const destination = interpolate(
        rewrite.destination,
        matched.keys,
        matched.match,
      );
      return new Response(Bun.file(DIST + destination), {
        status: rewrite.statusCode ?? 200,
      });
    }

    return new Response(Bun.file(`${DIST}/404.html`), { status: 404 });
  },
});

console.log(`preview server: ${server.url}`);
