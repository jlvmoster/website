import type { ComponentType } from "react";
import { getAdjacent } from "../adjacent";
import * as helloWorld from "./hello-world";
import * as howIBuiltMosterDev from "./how-i-built-moster-dev";

export type ArticleMeta = {
  title: string;
  description: string;
  date: string;
};

export type ArticleWithSlug = ArticleMeta & {
  slug: string;
  Component: ComponentType;
  readingMinutes: number;
};

const modules: Record<
  string,
  { meta: ArticleMeta; default: ComponentType; readingMinutes: number }
> = {
  "hello-world": helloWorld,
  "how-i-built-moster-dev": howIBuiltMosterDev,
};

export function getAllArticles(): ArticleWithSlug[] {
  return Object.entries(modules)
    .map(([slug, m]) => ({
      slug,
      Component: m.default,
      ...m.meta,
      readingMinutes: m.readingMinutes,
    }))
    .sort((a, b) => +new Date(b.date) - +new Date(a.date));
}

export function getArticleBySlug(slug: string): ArticleWithSlug | undefined {
  return getAllArticles().find((a) => a.slug === slug);
}

export function getAdjacentArticles(
  slug: string,
  articles: ArticleWithSlug[] = getAllArticles(),
): { previous?: ArticleWithSlug; next?: ArticleWithSlug } {
  return getAdjacent(slug, articles);
}
