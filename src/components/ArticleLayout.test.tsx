import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Link, MemoryRouter, Route, Routes, useParams } from "react-router-dom";
import type { ArticleWithSlug } from "../content/articles";
import { ArticleLayout } from "./ArticleLayout";

function NullArticle() {
  return null;
}

function articleStub(slug: string, title: string): ArticleWithSlug {
  return {
    slug,
    title,
    description: `${title} dek`,
    date: "2026-05-18",
    readingMinutes: 1,
    Component: NullArticle,
  };
}

function RouterPost() {
  const { slug } = useParams<{ slug: string }>();
  return (
    <p>
      <Link to="/articles">Linked {slug}</Link>
    </p>
  );
}

test("article body may use Link and useParams without throwing", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={["/articles/hello-world"]}>
      <Routes>
        <Route
          path="/articles/:slug"
          element={
            <ArticleLayout
              article={{
                title: "Hello, world",
                description: "Why this site exists and what's coming.",
                date: "2026-05-18",
              }}
              readingMinutes={1}
            >
              <RouterPost />
            </ArticleLayout>
          }
        />
      </Routes>
    </MemoryRouter>,
  );

  expect(html).toContain("Linked hello-world");
  expect(html).toContain("1 min read");
  expect(html).not.toContain("More writing");
});

test("article neighbor nav keeps the heading, two-column grid, and read label", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <ArticleLayout
        article={{
          title: "Middle",
          description: "Dek",
          date: "2026-05-18",
        }}
        readingMinutes={1}
        next={articleStub("newer", "Newer")}
        previous={articleStub("older", "Older")}
      >
        <p>Body</p>
      </ArticleLayout>
    </MemoryRouter>,
  );

  expect(html).toContain(
    '<nav aria-labelledby="more-writing-heading" class="mt-16"><h2 id="more-writing-heading" class="text-sm font-semibold text-zinc-800 dark:text-zinc-100">More writing</h2><div class="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2">',
  );
  expect(html).toContain(">Read article<");
  expect(html).toContain(">Next</p>");
  expect(html).toContain(">Previous</p>");
  expect(html.indexOf('href="/articles/newer"')).toBeLessThan(
    html.indexOf('href="/articles/older"'),
  );
});

test("one article neighbor still uses the two-column grid", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <ArticleLayout
        article={{
          title: "Newest",
          description: "Dek",
          date: "2026-12-01",
        }}
        readingMinutes={3}
        previous={articleStub("older", "Older")}
      >
        <p>Body</p>
      </ArticleLayout>
    </MemoryRouter>,
  );

  expect(html).toContain(
    '<div class="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2">',
  );
  expect(html).toContain(">Previous</p>");
  expect(html).not.toContain(">Next</p>");
  expect(html).toContain('href="/articles/older"');
});
