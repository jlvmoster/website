import { getAllArticles } from "../content/articles";
import { projects } from "../content/projects";
import { careerExperiencePhrase } from "./careerYears";

const experiencePhrase = careerExperiencePhrase();
const experienceLead =
  experiencePhrase.charAt(0).toUpperCase() + experiencePhrase.slice(1);

export const SITE_ORIGIN = "https://moster.dev";
export const OG_IMAGE_PATH = "/og-1.png";
export const OG_IMAGE_ALT =
  "Jalo Moster, software engineer at Chick-fil-A, moster.dev";
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

export type PageMeta = {
  path: string;
  title: string;
  description: string;
  type: "website" | "article";
  lastmod?: string;
  /** 404 shell: no canonical, og:url, or twitter:url. */
  omitUrl?: boolean;
};

export const routeMeta = {
  home: {
    path: "/",
    title: "Jalo Moster — Software Engineer at Chick-fil-A",
    description:
      "Personal site of Jalo Moster — Software Engineer at Chick-fil-A. Notes on data systems, projects, and the tools I use day to day.",
    type: "website",
  },
  about: {
    path: "/about",
    title: "About — Jalo Moster",
    description: `Sr. Lead Software Engineer at Chick-fil-A. ${experienceLead} building data-intensive systems in Spark, Databricks, and Delta Lake.`,
    type: "website",
  },
  articles: {
    path: "/articles",
    title: "Articles — Jalo Moster",
    description:
      "Notes on data systems, tooling, and the occasional latte — write-ups on the work I do at Chick-fil-A and the side projects that catch my attention.",
    type: "website",
  },
  projects: {
    path: "/projects",
    title: "Projects — Jalo Moster",
    description:
      "Things I've built — and a few that are still in flight. Side projects, write-ups, and infrastructure I've worked on outside of my day job.",
    type: "website",
  },
  uses: {
    path: "/uses",
    title: "Uses — Jalo Moster",
    description:
      "The hardware, software, and small luxuries I use to do my job — a running inventory of the tools I actually reach for day to day.",
    type: "website",
  },
} as const satisfies Record<string, PageMeta>;

export const notFoundShell = {
  path: "/",
  title: "Not found — Jalo Moster",
  description: "That page doesn't exist.",
  type: "website",
  omitUrl: true,
} as const satisfies PageMeta;

export const articleNotFound = {
  title: "Article not found — Jalo Moster",
  description: "That article does not exist (yet).",
} as const;

export const articleNotFoundShell = {
  path: "/",
  title: articleNotFound.title,
  description: articleNotFound.description,
  type: "website",
  omitUrl: true,
} as const satisfies PageMeta;

const SLUG_SOURCE = "[a-z0-9]+(?:-[a-z0-9]+)*";
export const SLUG_PATTERN = new RegExp(`^${SLUG_SOURCE}$`);
const ARTICLE_PATH = new RegExp(`^/articles/(${SLUG_SOURCE})$`);
const PROJECT_PATH = new RegExp(`^/projects/(${SLUG_SOURCE})$`);

export function articlePageMeta(article: {
  slug: string;
  title: string;
  description: string;
  date: string;
}): PageMeta {
  return {
    path: `/articles/${article.slug}`,
    title: `${article.title} — Jalo Moster`,
    description: article.description,
    type: "article",
    lastmod: article.date,
  };
}

export function projectPageMeta(project: {
  slug: string;
  name: string;
  caseStudy: { description: string };
}): PageMeta {
  return {
    path: `/projects/${project.slug}`,
    title: `${project.name} — Jalo Moster`,
    description: project.caseStudy.description,
    type: "website",
  };
}

export function indexablePages(): PageMeta[] {
  return [
    ...Object.values(routeMeta),
    ...getAllArticles().map((article) => articlePageMeta(article)),
    ...projects.map((project) => projectPageMeta(project)),
  ];
}

export function metaForPathname(pathname: string): PageMeta {
  const path =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname || "/";
  const known = Object.values(routeMeta).find((page) => page.path === path);
  if (known) return known;

  const slug = ARTICLE_PATH.exec(path)?.[1];
  if (slug) {
    const article = getAllArticles().find((entry) => entry.slug === slug);
    if (article) return articlePageMeta(article);
    return {
      ...articleNotFoundShell,
      path,
    };
  }

  const projectSlug = PROJECT_PATH.exec(path)?.[1];
  if (projectSlug) {
    const project = projects.find((entry) => entry.slug === projectSlug);
    if (project) return projectPageMeta(project);
    return {
      path,
      title: notFoundShell.title,
      description: notFoundShell.description,
      type: "website",
      omitUrl: true,
    };
  }

  return {
    path,
    title: notFoundShell.title,
    description: notFoundShell.description,
    type: "website",
    omitUrl: true,
  };
}

export function absoluteUrl(path: string): string {
  if (path === "/" || path === "") return `${SITE_ORIGIN}/`;
  return `${SITE_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}

export type SocialMetaEntry = {
  attr: "property" | "name";
  key: string;
  content: string;
};

export function socialMetaEntries(meta: PageMeta): SocialMetaEntry[] {
  const url = absoluteUrl(meta.path);
  const image = absoluteUrl(OG_IMAGE_PATH);
  const entries: SocialMetaEntry[] = [
    { attr: "property", key: "og:title", content: meta.title },
    { attr: "property", key: "og:description", content: meta.description },
    { attr: "property", key: "og:url", content: url },
    { attr: "property", key: "og:image", content: image },
    { attr: "property", key: "og:image:alt", content: OG_IMAGE_ALT },
    {
      attr: "property",
      key: "og:image:width",
      content: String(OG_IMAGE_WIDTH),
    },
    {
      attr: "property",
      key: "og:image:height",
      content: String(OG_IMAGE_HEIGHT),
    },
    { attr: "property", key: "og:type", content: meta.type },
    { attr: "name", key: "twitter:card", content: "summary_large_image" },
    { attr: "name", key: "twitter:title", content: meta.title },
    { attr: "name", key: "twitter:description", content: meta.description },
    { attr: "name", key: "twitter:url", content: url },
    { attr: "name", key: "twitter:image", content: image },
    { attr: "name", key: "twitter:image:alt", content: OG_IMAGE_ALT },
  ];
  if (!meta.omitUrl) return entries;
  return entries.filter(
    (entry) => entry.key !== "og:url" && entry.key !== "twitter:url",
  );
}

function escapeText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function escapeAttr(value: string): string {
  return escapeText(value).replaceAll('"', "&quot;");
}

export function socialMetaMarkup(meta: PageMeta): string {
  return socialMetaEntries(meta)
    .map(
      (entry) =>
        `<meta ${entry.attr}="${entry.key}" content="${escapeAttr(entry.content)}" />`,
    )
    .join("\n    ");
}

export function sitemapXml(pages: PageMeta[] = indexablePages()): string {
  const urls = pages
    .map((page) => {
      const lines = [`    <loc>${escapeText(absoluteUrl(page.path))}</loc>`];
      if (page.lastmod) {
        lines.push(`    <lastmod>${escapeText(page.lastmod)}</lastmod>`);
      }
      return `  <url>\n${lines.join("\n")}\n  </url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

function shellMarkup(meta: PageMeta): string {
  const tags = [
    `<meta name="description" content="${escapeAttr(meta.description)}" />`,
    `<link rel="icon" href="/favicon.ico" />`,
  ];
  if (!meta.omitUrl) {
    tags.push(
      `<link rel="canonical" href="${escapeAttr(absoluteUrl(meta.path))}" />`,
    );
  }
  tags.push(socialMetaMarkup(meta));
  return tags.join("\n    ");
}

export function stampDocument(html: string, meta: PageMeta): string {
  const title = `<title>${escapeText(meta.title)}</title>`;
  const block = shellMarkup(meta);
  const next = html
    .replace(/<title>[\s\S]*?<\/title>/i, title)
    .replace(
      /\s*<meta\b[^>]*\b(?:property|name)=["'](?:og:|twitter:)[^"']*["'][^>]*>/gi,
      "",
    )
    .replace(/\s*<meta\b[^>]*\bname=["']description["'][^>]*>/gi, "")
    .replace(/\s*<link\b[^>]*\brel=["']canonical["'][^>]*>/gi, "")
    .replace(/\s*<link\b[^>]*\brel=["']icon["'][^>]*>/gi, "");
  if (next.includes("<!-- site-meta -->")) {
    return next.replace(
      "<!-- site-meta -->",
      `<!-- site-meta -->\n    ${block}`,
    );
  }
  if (/<\/head>/i.test(next)) {
    return next.replace(/<\/head>/i, `    ${block}\n  </head>`);
  }
  return `${next}\n${block}`;
}
