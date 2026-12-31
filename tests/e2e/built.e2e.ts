import { expect, test } from "@playwright/test";
import { parseContributions } from "../../src/lib/contributions";
import { metaForPathname } from "../../src/lib/siteMeta";
import { expectLowercaseCanonicalRedirects } from "./canonical-redirects";
import {
  activityCardHeight,
  advanceSlowContributionsClock,
  CONTRIBUTIONS_TIMEOUT_MS,
  contributionsEndingOn,
  contributionsRequestAt,
  delayContributions,
  expectGraphError,
  expectGraphLoading,
  expectGraphVisible,
  expectHangShowsError,
  expectMonthLabelsIntact,
  expectNewestWeeks,
  failContributions,
  focusOutlineBox,
  graphScroll,
  hangContributions,
  hangContributionsBody,
  installContributionsClock,
  LANDSCAPE,
  lastWeekRightEdge,
  leftmostVisibleMonthWeeks,
  malformedContributions,
  monthLabelVisibility,
  openGraphAt,
  PORTRAIT,
  pauseContributionsClock,
  retryContributionsAfterFailure,
  rotateGraph,
  scrollGraphToward,
  scrollGraphWithKeys,
  skeletonAnimationName,
  stubContributions,
  stubContributionsPayload,
  weekdayAlignment,
  writingTop,
} from "./github-activity";
import { expectMobileMenuAboveAvatar } from "./mobile-menu-stack";
import { expectThemeColorFollowsTheme } from "./theme-color";

test("built artifact serves the SPA shell", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.locator("#root")).toBeAttached();
});

test("built artifact renders the canonical hero copy verbatim", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByText("It's my pleasure to invite you into my portfolio."),
  ).toBeVisible();
});

test("built artifact exposes the three canonical social links", async ({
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

test("built artifact applies Tailwind utility classes", async ({ page }) => {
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

test("built artifact applies dark mode via prefers-color-scheme", async ({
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

test("known routes return 200 and unknown paths return the not-found page at 404", async ({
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

  const asset = await page.request.get("/images/avatar.jpg");
  expect(asset.status()).toBe(200);

  await test.step("/about/", async () => {
    const redirect = await page.request.get("/about/", { maxRedirects: 0 });
    expect(redirect.status()).toBe(308);
    const location = redirect.headers().location ?? "";
    expect(new URL(location, "http://127.0.0.1").pathname).toBe("/about");

    const response = await page.goto("/about/");
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(/\/about$/);
  });

  const nested = await page.request.get("/articles/hello-world/more");
  expect(nested.status()).toBe(404);

  const missing = await page.goto("/some-unknown-path");
  expect(missing?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "Page not found." }),
  ).toBeVisible();
  await expect(page.locator("meta[property='og:url']")).toHaveCount(0);
  await expect(page.locator("meta[name='twitter:url']")).toHaveCount(0);
  await expect(page.locator("link[rel='canonical']")).toHaveCount(0);
  await expect(page.locator("meta[name='description']")).toHaveCount(1);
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
    page.getByRole("link", { name: "Back to projects" }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "More projects" }),
  ).toBeVisible();

  const harness = await page.goto("/projects/llm-wiki-harness");
  expect(harness?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { name: "LLM Wiki Harness", level: 1 }),
  ).toBeVisible();

  const removed = await page.goto("/projects/todo");
  expect(removed?.status()).toBe(404);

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

  const built = await page.goto("/articles/how-i-built-moster-dev");
  expect(built?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { name: "How I built moster.dev", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "The bot team" }),
  ).toBeVisible();

  const wiki = await page.goto("/articles/building-a-trustworthy-llm-wiki");
  expect(wiki?.status()).toBe(200);
  await expect(
    page.getByRole("heading", {
      name: "Building a trustworthy LLM Wiki: layers, roles, and human-gated learnings",
      level: 1,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Four-layer vault isolation" }),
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
  await expect(page.locator("meta[property='og:title']")).toHaveAttribute(
    "content",
    "Article not found — Jalo Moster",
  );
  await expect(page.locator("meta[property='og:description']")).toHaveAttribute(
    "content",
    "That article does not exist (yet).",
  );
  await expect(page.locator("meta[name='twitter:title']")).toHaveAttribute(
    "content",
    "Article not found — Jalo Moster",
  );
  await expect(
    page.locator("meta[name='twitter:description']"),
  ).toHaveAttribute("content", "That article does not exist (yet).");
  await expect(page.locator("meta[property='og:url']")).toHaveCount(0);
  await expect(page.locator("meta[name='twitter:url']")).toHaveCount(0);
  await expect(page.locator("link[rel='canonical']")).toHaveCount(0);
});

test("unknown article slug raw HTML already carries the article-not-found shell", async ({
  request,
}) => {
  const raw = await request.get("/articles/this-slug-does-not-exist");
  expect(raw.status()).toBe(404);
  const html = await raw.text();
  expect(html).toContain("<title>Article not found — Jalo Moster</title>");
  expect(html).toContain(
    '<meta name="description" content="That article does not exist (yet)." />',
  );
  expect(html).toContain(
    'property="og:title" content="Article not found — Jalo Moster"',
  );
  expect(html).toContain(
    'property="og:description" content="That article does not exist (yet)."',
  );
  expect(html).toContain(
    'name="twitter:title" content="Article not found — Jalo Moster"',
  );
  expect(html).toContain(
    'name="twitter:description" content="That article does not exist (yet)."',
  );
  expect(html).not.toContain('property="og:url"');
  expect(html).not.toContain('name="twitter:url"');
  expect(html).not.toContain('rel="canonical"');

  const known = await request.get("/articles/how-i-built-moster-dev");
  expect(known.status()).toBe(200);
  expect(await known.text()).toContain(
    "<title>How I built moster.dev — Jalo Moster</title>",
  );

  const articles = await request.get("/articles");
  expect(articles.status()).toBe(200);

  const other = await request.get("/does-not-exist");
  expect(other.status()).toBe(404);
  const otherHtml = await other.text();
  expect(otherHtml).toContain("<title>Not found — Jalo Moster</title>");
  expect(otherHtml).toContain(
    '<meta name="description" content="That page doesn\'t exist." />',
  );
});

test("built pages have one title in the shell and after hydration", async ({
  page,
}) => {
  const paths = [
    "/",
    "/about",
    "/articles/how-i-built-moster-dev",
    "/articles/building-a-trustworthy-llm-wiki",
    "/projects/moster-dev",
    "/projects/llm-wiki-harness",
    "/no-such-page",
  ];

  for (const path of paths) {
    const expected = metaForPathname(path).title;
    const raw = await page.request.get(path);
    const html = await raw.text();
    expect(
      [...html.matchAll(/<title>([^<]*)<\/title>/g)].map((match) => match[1]),
    ).toEqual([expected]);

    await page.goto(path);
    await expect(page.locator("#root")).toBeAttached();
    await expect(page).toHaveTitle(expected);
    expect(await page.locator("head > title").allTextContents()).toEqual([
      expected,
    ]);
  }

  await page.goto("/");
  await page.locator("footer a[href='/about']").click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page).toHaveTitle(metaForPathname("/about").title);
  expect(await page.locator("head > title").allTextContents()).toEqual([
    metaForPathname("/about").title,
  ]);
});

test("built artifact sets per-route document titles", async ({ page }) => {
  const routes: Array<{ path: string; title: RegExp }> = [
    { path: "/", title: /^Jalo Moster — Software Engineer at Chick-fil-A$/ },
    { path: "/about", title: /^About — Jalo Moster$/ },
    { path: "/articles", title: /^Articles — Jalo Moster$/ },
    { path: "/projects", title: /^Projects — Jalo Moster$/ },
    { path: "/uses", title: /^Uses — Jalo Moster$/ },
  ];

  for (const route of routes) {
    await page.goto(route.path);
    await expect(page).toHaveTitle(route.title);
  }
});

test("built mobile menu links paint above the hero avatar", async ({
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

test("served HTML lists every route in the sitemap and stamps social meta", async ({
  request,
}) => {
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(sitemap.headers()["content-type"] ?? "").toContain("xml");
  const xml = await sitemap.text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (match) => match[1],
  );
  const paths = [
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
  for (const path of paths) {
    const loc =
      path === "/" ? "https://moster.dev/" : `https://moster.dev${path}`;
    expect(locs).toContain(loc);
  }
  expect(locs.length).toBeGreaterThanOrEqual(paths.length);

  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toContain(
    "Sitemap: https://moster.dev/sitemap.xml",
  );

  const image = await request.get("/og-1.png");
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"] ?? "").toContain("image/png");
  expect((await image.body()).byteLength).toBeGreaterThan(1000);

  for (const loc of locs) {
    const path = new URL(loc ?? "https://moster.dev/").pathname;
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    const html = await response.text();
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
    expect(title).toBeTruthy();
    expect(html).toContain(`property="og:title" content="${title}"`);
    expect(html).toContain(`name="twitter:title" content="${title}"`);
    expect(html).toContain(`property="og:url" content="${loc}"`);
    expect(html).toContain(`name="twitter:url" content="${loc}"`);
    expect(html).toContain(
      'property="og:image" content="https://moster.dev/og-1.png"',
    );
    expect(html).toContain(
      'name="twitter:image" content="https://moster.dev/og-1.png"',
    );
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    const description = html.match(
      /property="og:description" content="([^"]+)"/,
    )?.[1];
    const alt = html.match(/property="og:image:alt" content="([^"]+)"/)?.[1];
    expect(description).toBeTruthy();
    expect(alt).toBeTruthy();
    expect(html).toContain(
      `name="twitter:description" content="${description}"`,
    );
    expect(html).toContain(`name="twitter:image:alt" content="${alt}"`);
    expect(html).toContain('property="og:image:width" content="1200"');
    expect(html).toContain('property="og:image:height" content="630"');
    expect(html.match(/<meta\b[^>]*\bname="description"/g)).toHaveLength(1);
    const canonical = html.match(/<link\b[^>]*\brel="canonical"[^>]*>/g);
    expect(canonical).toHaveLength(1);
    expect(canonical?.[0]).toContain(`href="${loc}"`);
    expect(canonical?.[0]).not.toContain("index.html");
  }

  const indexHtmlPaths = [
    ["/index.html", "/"],
    ["/about/index.html", "/about"],
    ["/articles/index.html", "/articles"],
    ["/projects/index.html", "/projects"],
    ["/uses/index.html", "/uses"],
    ["/projects/moster-dev/index.html", "/projects/moster-dev"],
    ["/projects/llm-wiki-harness/index.html", "/projects/llm-wiki-harness"],
    [
      "/articles/how-i-built-moster-dev/index.html",
      "/articles/how-i-built-moster-dev",
    ],
    [
      "/articles/building-a-trustworthy-llm-wiki/index.html",
      "/articles/building-a-trustworthy-llm-wiki",
    ],
  ] as const;
  for (const [from, to] of indexHtmlPaths) {
    const redirect = await request.get(from, { maxRedirects: 0 });
    expect(redirect.status()).toBe(308);
    expect(
      new URL(redirect.headers().location ?? "", "http://127.0.0.1").pathname,
    ).toBe(to);
    const followed = await request.get(from);
    expect(followed.status()).toBe(200);
  }

  const notFound = await request.get("/some-unknown-path");
  expect(notFound.status()).toBe(404);
  const notFoundHtml = await notFound.text();
  const notFoundMetas = notFoundHtml.match(/<meta\b[^>]*>/gi) ?? [];
  expect(notFoundMetas.some((tag) => tag.includes('property="og:url"'))).toBe(
    false,
  );
  expect(notFoundMetas.some((tag) => tag.includes('name="twitter:url"'))).toBe(
    false,
  );
  expect(notFoundHtml.match(/<link\b[^>]*\brel="canonical"/gi)).toBeNull();
});

test("client navigation updates og:title without a new document", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    (window as unknown as { __navMarker: string }).__navMarker = "kept";
  });
  await page.locator("footer a[href='/about']").click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.locator("meta[property='og:title']")).toHaveAttribute(
    "content",
    "About — Jalo Moster",
  );
  await expect(page.locator("meta[property='og:url']")).toHaveAttribute(
    "content",
    "https://moster.dev/about",
  );
  await expect(page.locator("meta[name='description']")).toHaveCount(1);
  await expect(page.locator("link[rel='canonical']")).toHaveCount(1);
  await expect(page.locator("link[rel='canonical']")).toHaveAttribute(
    "href",
    "https://moster.dev/about",
  );
  const marker = await page.evaluate(
    () => (window as unknown as { __navMarker?: string }).__navMarker,
  );
  expect(marker).toBe("kept");
});

test("mono labels keep the same tracking and wrap in light and dark", async ({
  page,
}) => {
  async function setTheme(theme: "light" | "dark") {
    await page.evaluate((next) => {
      localStorage.setItem("theme", next);
      document.documentElement.classList.toggle("dark", next === "dark");
    }, theme);
  }

  async function usesNavLayout() {
    return page
      .getByRole("navigation", { name: "Uses categories" })
      .evaluate((nav) => {
        const links = [...nav.querySelectorAll("a")];
        return {
          tracking: getComputedStyle(nav).letterSpacing,
          tops: links.map((link) =>
            Math.round(link.getBoundingClientRect().top),
          ),
          widths: links.map((link) =>
            Math.round(link.getBoundingClientRect().width),
          ),
        };
      });
  }

  async function menuChip() {
    return page
      .getByRole("button", { name: "Open menu" })
      .evaluate((button) => {
        const box = button.getBoundingClientRect();
        return {
          tracking: getComputedStyle(button).letterSpacing,
          width: Math.round(box.width),
          height: Math.round(box.height),
        };
      });
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/uses");
  await setTheme("light");
  const usesLight = await usesNavLayout();
  const menuLight = await menuChip();
  await setTheme("dark");
  const usesDark = await usesNavLayout();
  const menuDark = await menuChip();
  expect(usesDark.tracking).toBe(usesLight.tracking);
  expect(usesDark.tops).toEqual(usesLight.tops);
  expect(usesDark.widths).toEqual(usesLight.widths);
  expect(menuDark.tracking).toBe(menuLight.tracking);
  expect(menuDark.width).toBe(menuLight.width);
  expect(menuDark.height).toBe(menuLight.height);

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await setTheme("light");
  const desktopMenuLight = await page
    .locator("header nav ul")
    .evaluate((nav) => ({
      tracking: getComputedStyle(nav).letterSpacing,
      width: Math.round(nav.getBoundingClientRect().width),
    }));
  await setTheme("dark");
  const desktopMenuDark = await page
    .locator("header nav ul")
    .evaluate((nav) => ({
      tracking: getComputedStyle(nav).letterSpacing,
      width: Math.round(nav.getBoundingClientRect().width),
    }));
  expect(desktopMenuDark.tracking).toBe(desktopMenuLight.tracking);
  expect(desktopMenuDark.width).toBe(desktopMenuLight.width);
});

test("built artifact serves /cv.pdf as a PDF", async ({ request }) => {
  const response = await request.get("/cv.pdf");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("application/pdf");
  expect((await response.body()).byteLength).toBeGreaterThan(1000);
});

test("mixed-case canonical routes 308 to the lowercase slashless URL", async ({
  request,
}) => {
  await expectLowercaseCanonicalRedirects(request);
});

const SECRET_LOOKING =
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----|\bgh[a-z0-9]*_[A-Za-z0-9_]+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|CONTRIBUTIONS_APP_CLIENT_ID|CONTRIBUTIONS_APP_PRIVATE_KEY|GITHUB_CONTRIBUTIONS_TOKEN/;

test("built /api/contributions answers without stubbing and leaks no secrets", async ({
  request,
}) => {
  const response = await request.get("/api/contributions");
  const status = response.status();
  expect([200, 503]).toContain(status);
  const body = await response.text();
  expect(body).not.toMatch(SECRET_LOOKING);
  if (status === 200) {
    const payload = parseContributions(JSON.parse(body));
    expect(payload).not.toBeNull();
    expect(payload?.days.length).toBeGreaterThan(0);
  }
});

test("built home shows the GitHub contribution graph from stubbed data", async ({
  page,
}) => {
  await stubContributions(page);
  await page.goto("/");
  await expectGraphVisible(page);
});

test("built home shows a retry message when the GitHub request fails", async ({
  page,
}) => {
  await failContributions(page);
  await page.goto("/");
  await expectGraphError(page);
});

test("built home shows a retry message when the GitHub payload is malformed", async ({
  page,
}) => {
  await malformedContributions(page);
  await page.goto("/");
  await expectGraphError(page);
});

test("built home shows a retry message when the GitHub request hangs", async ({
  page,
}) => {
  await installContributionsClock(page);
  await hangContributions(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Writing" })).toBeVisible();
  await pauseContributionsClock(page);
  const hangingTop = await writingTop(page);
  await page.clock.fastForward(CONTRIBUTIONS_TIMEOUT_MS);
  await expectHangShowsError(page, hangingTop);
});

test("built home shows a retry message when the GitHub response body hangs", async ({
  page,
}) => {
  await installContributionsClock(page);
  const stop = await hangContributionsBody(page);
  try {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Writing" })).toBeVisible();
    await pauseContributionsClock(page);
    const hangingTop = await writingTop(page);
    await page.clock.fastForward(CONTRIBUTIONS_TIMEOUT_MS);
    await expectHangShowsError(page, hangingTop);
  } finally {
    await stop();
  }
});

test("built home GitHub skeleton matches the loaded wall and stays busy", async ({
  page,
}) => {
  const release = await delayContributions(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expectGraphLoading(page);
  const loadingHeight = await activityCardHeight(page);
  release();
  await expectGraphVisible(page);
  const loadedHeight = await activityCardHeight(page);
  expect(Math.abs(loadedHeight - loadingHeight)).toBeLessThanOrEqual(1);
});

test("built home GitHub retry loads the wall and starts on the newest weeks", async ({
  page,
}) => {
  const allowRetrySuccess = await retryContributionsAfterFailure(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expectGraphError(page);
  const errorHeight = await activityCardHeight(page);
  allowRetrySuccess();
  await page.getByRole("button", { name: "Try again" }).click();
  await expectGraphLoading(page);
  await expectGraphVisible(page);
  await expectNewestWeeks(page);
  const loadedHeight = await activityCardHeight(page);
  expect(Math.abs(loadedHeight - errorHeight)).toBeLessThanOrEqual(1);
});

test("built home GitHub Try again shows a focus ring and retries on Enter", async ({
  page,
}) => {
  const allowRetrySuccess = await retryContributionsAfterFailure(page);
  await page.goto("/");
  await expectGraphError(page);
  const button = page.getByRole("button", { name: "Try again" });
  for (let i = 0; i < 20; i += 1) {
    await page.keyboard.press("Tab");
    if (await button.evaluate((el) => el === document.activeElement)) break;
  }
  await expect(button).toBeFocused();
  const focus = await button.evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      focusVisible: el.matches(":focus-visible"),
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth,
    };
  });
  expect(focus.focusVisible).toBe(true);
  expect(focus.outlineStyle).toBe("solid");
  expect(focus.outlineWidth).toBe("2px");
  allowRetrySuccess();
  await page.keyboard.press("Enter");
  await expectGraphLoading(page);
  await expectGraphVisible(page);
});

test("built home GitHub skeleton does not animate when motion is reduced", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const release = await delayContributions(page);
  await page.goto("/");
  await expectGraphLoading(page);
  expect(await skeletonAnimationName(page)).toBe("none");
  release();
});

test("built home shows the GitHub graph when a slow request finishes in time", async ({
  page,
}) => {
  await installContributionsClock(page);
  const release = await delayContributions(page);
  const requestAt = contributionsRequestAt(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Writing" })).toBeVisible();
  await pauseContributionsClock(page);
  await advanceSlowContributionsClock(page, await requestAt);
  release();
  await expectGraphVisible(page);
});

test("built leaving Home during a hanging GitHub request causes no errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => {
    errors.push(error.message);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await hangContributions(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Writing" })).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "About" })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "I'm Jalo Moster. I build data systems.",
    }),
  ).toBeVisible();
  expect(
    errors
      .filter(
        (text) =>
          !text.includes("/_vercel/") &&
          !text.includes("Failed to load resource"),
      )
      .join("\n"),
  ).toBe("");
});

test("built GitHub weekday labels line up with their rows at 390 and 1440", async ({
  page,
}) => {
  await stubContributions(page);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expectGraphVisible(page);
    const alignment = await weekdayAlignment(page);
    for (const row of alignment) {
      expect(
        Math.abs(row.delta),
        `${row.name} at ${width}px`,
      ).toBeLessThanOrEqual(2);
    }
  }
});

test("built GitHub graph shows the newest week fully at 390px", async ({
  page,
}) => {
  await stubContributions(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expectGraphVisible(page);
  const edge = await lastWeekRightEdge(page);
  expect(edge.lastRight).toBeLessThanOrEqual(edge.regionRight + 0.5);
});

const WALL_SIZES = [
  { width: 320, height: 568 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 844, height: 390 },
] as const;

test("built GitHub month labels are fully visible or hidden at phone sizes", async ({
  page,
}) => {
  await stubContributions(page);
  for (const size of WALL_SIZES) {
    await page.setViewportSize(size);
    await page.goto("/");
    await expectGraphVisible(page);
    const open = await monthLabelVisibility(page);
    expect(open.clipped, `${size.width}x${size.height} open`).toEqual([]);
    const region = page.getByRole("region", {
      name: "GitHub contribution graph, scroll for earlier weeks",
    });
    await region.evaluate((node) => {
      node.scrollLeft = 0;
      node.dispatchEvent(new Event("scroll"));
    });
    const oldest = await monthLabelVisibility(page);
    expect(oldest.clipped, `${size.width}x${size.height} oldest`).toEqual([]);
    expect(oldest.shown.length).toBeGreaterThan(0);
  }
});

test("built GitHub month labels stay intact when the leftmost month has one week", async ({
  page,
}) => {
  await stubContributionsPayload(page, contributionsEndingOn("2026-01-18"));
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await expectGraphVisible(page);
  const leftmost = await leftmostVisibleMonthWeeks(page);
  expect(leftmost.weeks).toBe(1);
  const labels = await monthLabelVisibility(page);
  expect(labels.clipped).toEqual([]);
});

test("built GitHub graph loading does not shift Writing", async ({ page }) => {
  for (const size of [...WALL_SIZES, { width: 1280, height: 800 }] as const) {
    const release = await delayContributions(page);
    await page.setViewportSize(size);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Writing" })).toBeVisible();
    const before = await writingTop(page);
    release();
    await expectGraphVisible(page);
    const after = await writingTop(page);
    expect(
      Math.abs(after - before),
      `${size.width}x${size.height}`,
    ).toBeLessThanOrEqual(1);
    await page.unroute("**/api/contributions");
  }
});

test("built GitHub graph tap leaves no outline and Tab shows an unclipped outline", async ({
  page,
}) => {
  await stubContributions(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expectGraphVisible(page);
  const region = page.getByRole("region", {
    name: "GitHub contribution graph, scroll for earlier weeks",
  });
  await region.focus();
  await page.keyboard.press("ArrowLeft");
  await region.click();
  const afterClick = await focusOutlineBox(page);
  expect(afterClick.focused).toBe(true);
  expect(afterClick.outlineStyle).toBe("none");

  await page.keyboard.press("ArrowLeft");
  const afterArrow = await focusOutlineBox(page);
  expect(afterArrow.focused).toBe(true);
  expect(afterArrow.outlineStyle).toBe("solid");
  expect(afterArrow.outlineWidth).toBe("2px");
  await region.click();
  const afterSecondClick = await focusOutlineBox(page);
  expect(afterSecondClick.focused).toBe(true);
  expect(afterSecondClick.outlineStyle).toBe("none");

  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
  });
  for (let i = 0; i < 30; i += 1) {
    await page.keyboard.press("Tab");
    if (await region.evaluate((node) => node === document.activeElement)) break;
  }
  await expect(region).toBeFocused();
  const afterTab = await focusOutlineBox(page);
  expect(afterTab.focusVisible).toBe(true);
  expect(afterTab.outlineStyle).toBe("solid");
  expect(afterTab.outlineWidth).toBe("2px");
  expect(afterTab.clipped).toEqual([]);

  const before = await region.evaluate((node) => node.scrollLeft);
  await page.keyboard.press("ArrowLeft");
  await expect
    .poll(() => region.evaluate((node) => node.scrollLeft))
    .toBeLessThan(before);
  await page.keyboard.press("Home");
  await expect.poll(() => region.evaluate((node) => node.scrollLeft)).toBe(0);
  await page.keyboard.press("End");
  await expect
    .poll(() =>
      region.evaluate(
        (node) => node.scrollWidth - node.clientWidth - node.scrollLeft,
      ),
    )
    .toBeLessThanOrEqual(1);
});

test("built GitHub graph keeps the newest weeks after rotating to landscape and back", async ({
  page,
}) => {
  await openGraphAt(page, PORTRAIT);
  await rotateGraph(page, LANDSCAPE);
  await expectNewestWeeks(page);
  await rotateGraph(page, PORTRAIT);
  await expectNewestWeeks(page);

  await openGraphAt(page, LANDSCAPE);
  await rotateGraph(page, PORTRAIT);
  await expectNewestWeeks(page);
  await rotateGraph(page, LANDSCAPE);
  await expectNewestWeeks(page);
});

test("built GitHub graph keeps earlier weeks after rotation, including a clamped middle", async ({
  page,
}) => {
  await openGraphAt(page, PORTRAIT);

  const middle = await scrollGraphToward(page, 200);
  expect(middle.scrollLeft).toBeGreaterThan(150);
  expect(middle.scrollLeft).toBeLessThan(250);
  await rotateGraph(page, LANDSCAPE);
  await rotateGraph(page, PORTRAIT);
  const middleBack = await graphScroll(page);
  expect(middleBack.max - middleBack.scrollLeft).toBeGreaterThan(1);
  expect(
    Math.abs(middleBack.scrollLeft - middle.scrollLeft),
  ).toBeLessThanOrEqual(24);

  await openGraphAt(page, PORTRAIT);
  const near = await scrollGraphToward(page, 100);
  expect(near.scrollLeft).toBeGreaterThan(70);
  expect(near.scrollLeft).toBeLessThan(130);
  await rotateGraph(page, LANDSCAPE);
  await rotateGraph(page, PORTRAIT);
  const nearBack = await graphScroll(page);
  expect(nearBack.max - nearBack.scrollLeft).toBeGreaterThan(1);
  expect(Math.abs(nearBack.scrollLeft - near.scrollLeft)).toBeLessThanOrEqual(
    24,
  );

  await openGraphAt(page, PORTRAIT);
  await scrollGraphWithKeys(page, "Home");
  await expect
    .poll(() => graphScroll(page).then((pos) => pos.scrollLeft))
    .toBe(0);
  await rotateGraph(page, LANDSCAPE);
  await expect
    .poll(() => graphScroll(page).then((pos) => pos.scrollLeft))
    .toBe(0);
  await rotateGraph(page, PORTRAIT);
  await expect
    .poll(() => graphScroll(page).then((pos) => pos.scrollLeft))
    .toBe(0);
});

test("built GitHub graph treats a real scroll after rotation as the visitor's choice", async ({
  page,
}) => {
  await openGraphAt(page, PORTRAIT);
  await scrollGraphToward(page, 200);
  await rotateGraph(page, LANDSCAPE);
  await scrollGraphWithKeys(page, "Home");
  await expect
    .poll(() => graphScroll(page).then((pos) => pos.scrollLeft))
    .toBe(0);
  await scrollGraphWithKeys(page, "End");
  await expectNewestWeeks(page);
  await rotateGraph(page, PORTRAIT);
  await expectNewestWeeks(page);
  await rotateGraph(page, LANDSCAPE);
  await expectNewestWeeks(page);
});

test("built GitHub month labels stay intact after rotating the wall", async ({
  page,
}) => {
  await openGraphAt(page, PORTRAIT);
  await rotateGraph(page, LANDSCAPE);
  await expectMonthLabelsIntact(page);
  await scrollGraphWithKeys(page, "Home");
  await expectMonthLabelsIntact(page);
  await rotateGraph(page, PORTRAIT);
  await expectMonthLabelsIntact(page);
  await scrollGraphWithKeys(page, "End");
  await expectMonthLabelsIntact(page);
});

test("built GitHub graph stays inside a 390px viewport", async ({ page }) => {
  await stubContributions(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expectGraphVisible(page);
  const overflow = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    view: document.documentElement.clientWidth,
  }));
  expect(overflow.page).toBeLessThanOrEqual(overflow.view + 1);
});
