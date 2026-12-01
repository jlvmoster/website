import { Link, useParams } from "react-router-dom";
import { ArticleLayout } from "../components/ArticleLayout";
import { Container } from "../components/Container";
import { getAdjacentArticles, getArticleBySlug } from "../content/articles";
import { articleNotFound, articlePageMeta } from "../lib/siteMeta";

export function ArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const article = slug ? getArticleBySlug(slug) : undefined;

  if (!article) {
    return (
      <Container className="mt-16 sm:mt-32">
        <title>{articleNotFound.title}</title>
        <meta name="description" content={articleNotFound.description} />
        <h1 className="text-4xl font-bold tracking-tight text-zinc-800 sm:text-5xl dark:text-zinc-100">
          Article not found.
        </h1>
        <p className="mt-6 text-base text-zinc-600 dark:text-zinc-400">
          That article does not exist (yet).{" "}
          <Link
            to="/articles"
            className="text-accent transition hover:opacity-80"
          >
            Back to all articles
          </Link>
          .
        </p>
      </Container>
    );
  }

  const { previous, next } = getAdjacentArticles(article.slug);
  const meta = articlePageMeta(article);
  return (
    <ArticleLayout
      article={article}
      readingMinutes={article.readingMinutes}
      previous={previous}
      next={next}
    >
      <title>{meta.title}</title>
      <meta name="description" content={meta.description} />
      <article.Component />
    </ArticleLayout>
  );
}
