import { expect, test } from "@playwright/test";
import {
  parseCalendarDate,
  parseContributions,
} from "../../src/lib/contributions";
import { expectLowercaseCanonicalRedirects } from "./canonical-redirects";
import { expectGraphVisible } from "./github-activity";
import { expectMobileMenuAboveAvatar } from "./mobile-menu-stack";
import { expectThemeColorFollowsTheme } from "./theme-color";

test("production serves the SPA shell over HTTPS", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  expect(response?.url().startsWith("https://")).toBe(true);
  await expect(page.locator("#root")).toBeAttached();
});

// The only check that the vercel.json `headers` block is actually live —
// scripts/preview.ts does not serve them, so built.e2e.ts cannot cover this.
test("production sends the vercel.json security headers", async ({
  request,
}) => {
  const headers = (await request.get("/")).headers();
  expect(headers["strict-transport-security"]).toContain("max-age=");
  expect(headers["content-security-policy"]).toContain("default-src 'self'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
  expect(headers["permissions-policy"]).toContain("camera=()");
});

test("production renders the canonical hero copy verbatim", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByText("It's my pleasure to invite you into my portfolio."),
  ).toBeVisible();
});

test("production exposes the three canonical social links", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "Follow on GitHub" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Follow on Instagram" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Follow on LinkedIn" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Email Jalo" })).toBeVisible();
});

test("production applies Tailwind utility classes", async ({ page }) => {
  await page.goto("/");

  const heroHeading = page.getByRole("heading", {
    name: "Jalo Moster",
    exact: true,
  });
  const heroHeadingStyles = await heroHeading.evaluate((el) => {
    const cs = getComputedStyle(el);
    return {
      fontSize: parseFloat(cs.fontSize),
      fontWeight: Number(cs.fontWeight),
      marginTop: parseFloat(cs.marginTop),
    };
  });
  expect(heroHeadingStyles.fontSize).toBeGreaterThanOrEqual(36);
  expect(heroHeadingStyles.fontWeight).toBeGreaterThanOrEqual(700);
  expect(heroHeadingStyles.marginTop).toBe(0);

  const ghLinkPadding = await page
    .getByRole("link", { name: "Follow on GitHub" })
    .evaluate((el) => parseFloat(getComputedStyle(el).paddingTop));
  expect(ghLinkPadding).toBeGreaterThan(0);
});

test("theme-color meta follows the saved theme instead of the OS scheme", async ({
  browser,
  baseURL,
}) => {
  await expectThemeColorFollowsTheme(browser, baseURL);
});

test("production applies dark mode via prefers-color-scheme", async ({
  browser,
}) => {
  const readBodyBackground = async (colorScheme: "light" | "dark") => {
    const context = await browser.newContext({ colorScheme });
    const page = await context.newPage();
    try {
      await page.goto("/");
      return await page
        .locator("body")
        .evaluate((el) => getComputedStyle(el).backgroundColor);
    } finally {
      await context.close();
    }
  };

  const lightBg = await readBodyBackground("light");
  const darkBg = await readBodyBackground("dark");

  expect(lightBg).not.toBe(darkBg);
});

test("unknown project slugs return 404 and a known slug returns 200", async ({
  page,
}) => {
  const known = await page.goto("/projects/moster-dev");
  expect(known?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { name: "moster.dev", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "More projects" }),
  ).toBeVisible();

  const missing = await page.goto("/projects/this-slug-does-not-exist");
  expect(missing?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "Page not found." }),
  ).toBeVisible();
});

test("unknown article slugs return 404 and a known slug returns 200", async ({
  page,
}) => {
  const slug = "hello-world";

  const known = await page.goto(`/articles/${slug}`);
  expect(known?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { name: "Hello, world", level: 1 }),
  ).toBeVisible();

  const slashed = await page.request.get(`/articles/${slug}/`, {
    maxRedirects: 0,
  });
  expect(slashed.status()).toBe(308);
  expect(
    new URL(slashed.headers().location ?? "", "http://127.0.0.1").pathname,
  ).toBe(`/articles/${slug}`);

  const articles = await page.request.get("/articles/", { maxRedirects: 0 });
  expect(articles.status()).toBe(308);
  expect(
    new URL(articles.headers().location ?? "", "http://127.0.0.1").pathname,
  ).toBe("/articles");

  const missing = await page.goto("/articles/this-slug-does-not-exist");
  expect(missing?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "Article not found." }),
  ).toBeVisible();
  await expect(page).toHaveTitle("Article not found — Jalo Moster");
  await expect(page.locator("meta[name='description']")).toHaveAttribute(
    "content",
    "That article does not exist (yet).",
  );
  await expect(page.locator("link[rel='canonical']")).toHaveCount(0);

  const raw = await page.request.get("/articles/this-slug-does-not-exist");
  expect(raw.status()).toBe(404);
  const html = await raw.text();
  expect(html).toContain("<title>Article not found — Jalo Moster</title>");
  expect(html).toContain(
    '<meta name="description" content="That article does not exist (yet)." />',
  );
  expect(html).not.toContain('rel="canonical"');
  expect(html).not.toContain('property="og:url"');
  expect(html).not.toContain('name="twitter:url"');
});

test("production mobile menu links paint above the hero avatar", async ({
  page,
}) => {
  await test.step("home", async () => {
    await expectMobileMenuAboveAvatar(page, "/");
  });
  await test.step("home scrolled 400px", async () => {
    await expectMobileMenuAboveAvatar(page, "/", 400);
  });
  await test.step("/uses", async () => {
    await expectMobileMenuAboveAvatar(page, "/uses");
  });
});

test("production returns 200 for known routes and 404 for unknown paths", async ({
  page,
}) => {
  const known = [
    "/",
    "/about",
    "/articles",
    "/articles/hello-world",
    "/articles/how-i-built-moster-dev",
    "/articles/building-a-trustworthy-llm-wiki",
    "/projects",
    "/projects/moster-dev",
    "/projects/llm-wiki-harness",
    "/uses",
  ];
  for (const path of known) {
    await test.step(path, async () => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
    });
  }

  await test.step("/about/", async () => {
    const redirect = await page.request.get("/about/", { maxRedirects: 0 });
    expect(redirect.status()).toBe(308);
    const location = redirect.headers().location ?? "";
    expect(new URL(location, "http://127.0.0.1").pathname).toBe("/about");

    const followed = await page.goto("/about/");
    expect(followed?.status()).toBe(200);
    await expect(page).toHaveURL(/\/about$/);
  });

  const response = await page.goto("/some-unknown-path");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "Page not found." }),
  ).toBeVisible();

  const aboutIndex = await page.request.get("/about/index.html", {
    maxRedirects: 0,
  });
  expect(aboutIndex.status()).toBe(308);
  expect(
    new URL(aboutIndex.headers().location ?? "", "http://127.0.0.1").pathname,
  ).toBe("/about");
});

test("mixed-case canonical routes 308 to the lowercase slashless URL", async ({
  request,
}) => {
  await expectLowercaseCanonicalRedirects(request);
});

// One API request and one Home load. CI does not run this suite.
test("production serves a live contributions calendar and Home graph", async ({
  page,
  request,
}) => {
  const response = await request.get("/api/contributions");
  expect(response.status()).toBe(200);
  const payload = parseContributions(await response.json());
  expect(payload).not.toBeNull();
  if (!payload) return;

  expect(payload.days.length).toBeGreaterThanOrEqual(360);
  expect(payload.days.length).toBeLessThanOrEqual(380);
  let summed = 0;
  for (const day of payload.days) {
    expect(parseCalendarDate(day.date)).not.toBeNull();
    expect(day.count).toBeGreaterThanOrEqual(0);
    summed += day.count;
  }
  expect(payload.total).toBeGreaterThanOrEqual(0);
  expect(payload.total).toBeLessThan(100_000);
  expect(payload.total).toBe(summed);

  await page.goto("/");
  await expectGraphVisible(page);
  await expect(page.getByText("Couldn't load GitHub activity.")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  const graph = page.getByRole("region", {
    name: "GitHub contribution graph, scroll for earlier weeks",
  });
  await expect(graph).toBeVisible();
  expect(await graph.locator("span[title]").count()).toBeGreaterThan(300);
  const months = (await graph.locator("[data-month-label]").allTextContents())
    .map((label) => label.trim())
    .filter((label) => label.length > 0);
  expect(months.length).toBeGreaterThan(0);
});
