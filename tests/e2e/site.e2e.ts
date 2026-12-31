import { expect, type Page, test } from "@playwright/test";
import { careerExperiencePhrase } from "../../src/lib/careerYears";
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

test("home page loads with the React root attached", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.locator("#root")).toBeAttached();
});

test("about page states the career length", async ({ page }) => {
  await page.goto("/about");
  await expect(
    page.getByText(`${careerExperiencePhrase()} of experience`),
  ).toBeVisible();
});

test("about email click copies the address and stays on the page", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/about");
  await page.locator('a[href="mailto:jalo@moster.dev"]').click();
  await expect(page.getByText("Copied", { exact: true }).first()).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("jalo@moster.dev");
  await expect(page).toHaveURL(/\/about$/);
});

test("hero copy renders verbatim", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByText("It's my pleasure to invite you into my portfolio."),
  ).toBeVisible();
});

test("hero exposes the three canonical social links", async ({ page }) => {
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

test("home navbar hides after the avatar docks on scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");

  const avatar = page.locator("a[aria-label='Home'] img");
  const navbar = page.locator("header > div.fixed");
  const before = await avatar.boundingBox();
  expect(before?.width).toBeGreaterThan(90);

  await page.evaluate(() => window.scrollTo(0, 136));
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThanOrEqual(136);

  const docked = await avatar.boundingBox();
  expect(docked?.width).toBeLessThan(40);
  expect(docked?.y).toBeGreaterThanOrEqual(20);

  const visibleNavbar = await navbar.evaluate((el) =>
    el.getBoundingClientRect().toJSON(),
  );
  expect(visibleNavbar.top).toBeGreaterThanOrEqual(0);

  await page.evaluate(() => window.scrollTo(0, 200));
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThanOrEqual(200);

  const hiddenNavbar = await navbar.evaluate((el) =>
    el.getBoundingClientRect().toJSON(),
  );
  expect(hiddenNavbar.bottom).toBeLessThanOrEqual(1);
});

async function readDockedAvatarAlignment(page: Page) {
  return page.evaluate(() => {
    const avatar = document.querySelector<HTMLElement>("a[aria-label='Home']");
    const slot = document.querySelector<HTMLElement>(
      "header div.h-10.w-10[aria-hidden='true']",
    );
    if (!avatar || !slot) throw new Error("avatar or nav slot missing");
    const avatarRect = avatar.getBoundingClientRect();
    const slotRect = slot.getBoundingClientRect();
    return {
      dx: avatarRect.left - slotRect.left,
      dy: avatarRect.top - slotRect.top,
      avatarWidth: avatarRect.width,
      scrollY: window.scrollY,
    };
  });
}

test("home avatar stays aligned with the nav slot after resize while scrolled", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");

  const initial = await page.locator("a[aria-label='Home'] img").boundingBox();
  expect(initial?.width).toBeGreaterThan(90);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  await page.evaluate(() => window.scrollTo(0, 180));
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThanOrEqual(180);

  const before = await readDockedAvatarAlignment(page);
  expect(before.avatarWidth).toBeLessThan(40);
  expect(Math.abs(before.dx - 2)).toBeLessThan(1.5);
  expect(Math.abs(before.dy - 2)).toBeLessThan(1.5);

  await page.setViewportSize({ width: 1100, height: 820 });
  await expect
    .poll(async () => {
      const after = await readDockedAvatarAlignment(page);
      return (
        after.scrollY >= 180 &&
        after.avatarWidth < 40 &&
        Math.abs(after.dx - 2) < 1.5 &&
        Math.abs(after.dy - 2) < 1.5
      );
    })
    .toBe(true);
});

async function readHomeHeaderMotion(page: Page) {
  return page.evaluate(() => {
    const avatar = document.querySelector<HTMLElement>("a[aria-label='Home']");
    const navbar = document.querySelector<HTMLElement>("header > div.fixed");
    if (!avatar || !navbar) throw new Error("home header missing");
    const avatarRect = avatar.getBoundingClientRect();
    const navbarRect = navbar.getBoundingClientRect();
    return {
      avatarWidth: avatarRect.width,
      avatarTop: avatarRect.top,
      navbarTop: navbarRect.top,
      navbarBottom: navbarRect.bottom,
      scrollY: window.scrollY,
      scrollTimeline: typeof ScrollTimeline === "function",
      avatarLeft: avatar.style.left,
      avatarPosition: getComputedStyle(avatar).position,
    };
  });
}

test("home avatar docks through the JS fallback when ScrollTimeline is missing", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "ScrollTimeline");
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");

  await expect
    .poll(async () => (await readHomeHeaderMotion(page)).scrollTimeline)
    .toBe(false);

  const before = await readHomeHeaderMotion(page);
  expect(before.avatarWidth).toBeGreaterThan(90);

  await page.evaluate(() => window.scrollTo(0, 136));
  await expect
    .poll(async () => {
      const docked = await readHomeHeaderMotion(page);
      return (
        docked.scrollY >= 136 &&
        docked.avatarWidth < 40 &&
        docked.avatarLeft !== "0px" &&
        docked.avatarLeft !== ""
      );
    })
    .toBe(true);

  const docked = await readHomeHeaderMotion(page);
  expect(docked.navbarTop).toBeGreaterThanOrEqual(0);

  await page.evaluate(() => window.scrollTo(0, 200));
  await expect
    .poll(async () => {
      const hidden = await readHomeHeaderMotion(page);
      return hidden.scrollY >= 200 && hidden.navbarBottom <= 1;
    })
    .toBe(true);
});

test("reduced motion keeps the home avatar and navbar still on scroll", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");

  await expect
    .poll(async () => (await readHomeHeaderMotion(page)).avatarWidth)
    .toBeGreaterThan(90);

  const before = await readHomeHeaderMotion(page);
  expect(before.avatarPosition).toBe("absolute");
  expect(before.navbarTop).toBeGreaterThanOrEqual(0);

  await page.evaluate(() => window.scrollTo(0, 200));
  await expect
    .poll(async () => {
      const after = await readHomeHeaderMotion(page);
      return (
        after.scrollY >= 200 &&
        after.avatarWidth > 90 &&
        after.avatarTop < before.avatarTop - 150 &&
        after.navbarTop >= 0 &&
        after.navbarBottom > 1
      );
    })
    .toBe(true);
});

test("reduced motion keeps the home header still when ScrollTimeline is missing", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "ScrollTimeline");
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");

  await expect
    .poll(async () => {
      const state = await readHomeHeaderMotion(page);
      return state.scrollTimeline === false && state.avatarWidth > 90;
    })
    .toBe(true);

  const before = await readHomeHeaderMotion(page);
  expect(before.avatarPosition).toBe("absolute");

  await page.evaluate(() => window.scrollTo(0, 200));
  await expect
    .poll(async () => {
      const after = await readHomeHeaderMotion(page);
      return (
        after.scrollY >= 200 &&
        after.avatarWidth > 90 &&
        after.avatarTop < before.avatarTop - 150 &&
        after.navbarBottom > 1
      );
    })
    .toBe(true);
});

test("reduced motion keeps the page navbar visible on scroll", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/about");

  const navbar = page.locator("header > div.fixed");
  await page.evaluate(() => window.scrollTo(0, 128));
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThanOrEqual(128);

  const visibleNavbar = await navbar.evaluate((el) =>
    el.getBoundingClientRect().toJSON(),
  );
  expect(visibleNavbar.top).toBeGreaterThanOrEqual(0);
  expect(visibleNavbar.bottom).toBeGreaterThan(1);
});

test("page navbar hides on scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/about");

  const navbar = page.locator("header > div.fixed");
  const before = await navbar.evaluate((el) =>
    el.getBoundingClientRect().toJSON(),
  );
  expect(before.top).toBeGreaterThanOrEqual(0);

  await page.evaluate(() => window.scrollTo(0, 96));
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThanOrEqual(96);

  const visibleNavbar = await navbar.evaluate((el) =>
    el.getBoundingClientRect().toJSON(),
  );
  expect(visibleNavbar.top).toBeLessThan(0);

  await page.evaluate(() => window.scrollTo(0, 128));
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThanOrEqual(128);

  const hiddenNavbar = await navbar.evaluate((el) =>
    el.getBoundingClientRect().toJSON(),
  );
  expect(hiddenNavbar.bottom).toBeLessThanOrEqual(1);
});

test("mobile menu links paint above the hero avatar", async ({ page }) => {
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

test("mobile menu opens and navigates", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.getByRole("navigation");
  await expect(page.getByRole("heading", { name: "Navigation" })).toBeVisible();

  const about = menu.getByRole("link", { name: "About" });
  await about.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/about$/);
  const main = page.locator("main");
  await expect(main).toBeFocused();
  await expect(main).toHaveAttribute("tabindex", "-1");
  expect(await main.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe(
    "none",
  );
});

test("mobile menu moves focus in, traps tab, and restores it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/about");

  const openMenu = page.getByRole("button", { name: "Open menu" });
  for (let i = 0; i < 8; i++) {
    if (
      await openMenu.evaluate((button) => button === document.activeElement)
    ) {
      break;
    }
    await page.keyboard.press("Tab");
  }
  await expect(openMenu).toBeFocused();

  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  const panelClose = dialog
    .locator("div.rounded-3xl")
    .getByRole("button", { name: "Close menu" });
  await expect(panelClose).toBeFocused();

  const focusStop = () =>
    dialog.evaluate((node) => {
      const active = document.activeElement;
      if (!active || !node.contains(active)) return "outside";
      const panel = node.querySelector("div.rounded-3xl");
      const place = panel?.contains(active) ? "panel" : "backdrop";
      const name =
        active.getAttribute("aria-label") || active.textContent?.trim() || "";
      return `${place}:${name}`;
    });

  const stops = await dialog.evaluate(
    (node) =>
      node.querySelectorAll(
        'a[href], button:not([disabled]):not([tabindex="-1"])',
      ).length,
  );
  const seen: string[] = [];
  for (let i = 0; i < stops; i++) {
    const stop = await focusStop();
    expect(stop).not.toBe("outside");
    seen.push(stop);
    await page.keyboard.press("Tab");
  }
  expect(await focusStop()).toBe(seen[0]);
  expect(new Set(seen).size).toBe(stops);

  for (let i = 0; i < stops; i++) {
    await page.keyboard.press("Shift+Tab");
    expect(await focusStop()).not.toBe("outside");
  }
  expect(await focusStop()).toBe(seen[0]);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(openMenu).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(panelClose).toBeFocused();
  await panelClose.click();
  await expect(dialog).toBeHidden();
  await expect(openMenu).toBeFocused();
});

test("mobile menu closes when the viewport crosses md", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/about");

  await page.getByRole("button", { name: "Open menu" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await page.setViewportSize({ width: 768, height: 844 });
  await expect(dialog).toBeHidden();
  await expect
    .poll(() =>
      page.evaluate(() => document.getElementById("root")?.inert ?? false),
    )
    .toBe(false);

  const desktopAbout = page
    .locator("header")
    .getByRole("link", { name: "About" });
  await expect(desktopAbout).toBeFocused();
});

test("same-page hash smooth scrolls and clears the header once", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/uses");

  await page.evaluate(() => {
    const ys: number[] = [];
    (window as unknown as { __ys: number[] }).__ys = ys;
    let seenMove = false;
    let stable = 0;
    let last = window.scrollY;
    const step = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) > 1) seenMove = true;
      if (seenMove) ys.push(y);
      stable = Math.abs(y - last) < 1 ? stable + 1 : 0;
      last = y;
      if (!seenMove || stable < 12) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  const link = page
    .getByRole("navigation", { name: "Uses categories" })
    .getByRole("link", { name: "Skills & plugins" });
  const id = ((await link.getAttribute("href")) ?? "").slice(1);
  await link.click();
  await expect(page).toHaveURL(new RegExp(`#${id}$`));

  const section = page.locator(`#${id}`);
  await expect
    .poll(() => section.evaluate((el) => el.getBoundingClientRect().top))
    .toBeLessThan(112);
  const top = await section.evaluate((el) => el.getBoundingClientRect().top);
  expect(top).toBeGreaterThanOrEqual(64);
  expect(top).toBeLessThan(112);

  const samples = await page.evaluate(
    () => (window as unknown as { __ys: number[] }).__ys,
  );
  const steps = samples.filter(
    (y, i) => i > 0 && Math.abs(y - (samples[i - 1] ?? y)) > 1,
  );
  expect(steps.length).toBeGreaterThan(3);

  await page.getByRole("link", { name: "Back to top" }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(8);
});

test("same-page nav link clears the hash and returns to the top", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/uses#skills-plugins");
  await expect(page).toHaveURL(/\/uses#skills-plugins$/);
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(200);

  // The header hides after scroll, so the Uses link sits off-screen.
  await page
    .locator("header nav")
    .getByRole("link", { name: "Uses", exact: true })
    .evaluate((link) => (link as HTMLAnchorElement).click());

  await expect(page).toHaveURL(/\/uses$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("cross-route hash lands on the uses section", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/about");
  await page.evaluate(() => {
    (window as unknown as { __spa: number }).__spa = 1;
  });
  const id = "skills-plugins";
  await page.evaluate((hash) => {
    window.history.pushState(window.history.state, "", `/uses#${hash}`);
    window.dispatchEvent(
      new PopStateEvent("popstate", { state: window.history.state }),
    );
  }, id);

  await expect(page).toHaveURL(new RegExp(`/uses#${id}$`));
  expect(
    await page.evaluate(() => (window as unknown as { __spa?: number }).__spa),
  ).toBe(1);
  const section = page.locator(`#${id}`);
  await expect(section).toBeVisible();
  await expect
    .poll(() => section.evaluate((el) => el.getBoundingClientRect().top))
    .toBeLessThan(112);
  const top = await section.evaluate((el) => el.getBoundingClientRect().top);
  expect(top).toBeGreaterThanOrEqual(64);
  expect(top).toBeLessThan(112);
});

test("route changes reset scroll to the top", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.evaluate(() => window.scrollTo(0, 200));
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThanOrEqual(200);

  await page.locator("footer a[href='/about']").click();
  await expect(page).toHaveURL(/\/about$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("article credits link scrolls to the case study heading", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/articles/how-i-built-moster-dev");
  await page.getByRole("link", { name: "Credits" }).click();
  await expect(page).toHaveURL(/\/projects\/moster-dev#credits$/);
  const heading = page.locator("#credits");
  await expect(heading).toBeVisible();
  await expect(heading).toHaveText("Attributions and inspiration");
  const top = await heading.evaluate((el) => el.getBoundingClientRect().top);
  expect(top).toBeGreaterThanOrEqual(0);
  expect(top).toBeLessThan(160);
});

test("article back button returns to the articles page", async ({ page }) => {
  await page.goto("/articles/hello-world");

  await page.getByRole("link", { name: "Go back to articles" }).click();
  await expect(page).toHaveURL(/\/articles$/);
});

test("home writing column links to the articles archive", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Writing" })).toBeVisible();
  await page.getByRole("link", { name: "View all" }).click();
  await expect(page).toHaveURL(/\/articles$/);
});

test("project card opens its case study without a full document reload", async ({
  page,
}) => {
  await page.goto("/projects");
  await page.evaluate(() => {
    (window as unknown as { __spa: number }).__spa = 1;
  });

  await page.getByRole("link", { name: "moster.dev" }).click();
  await expect(page).toHaveURL(/\/projects\/moster-dev$/);
  await expect(
    page.getByRole("heading", { name: "moster.dev", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Back to projects" }),
  ).toBeVisible();

  const spa = await page.evaluate(
    () => (window as unknown as { __spa?: number }).__spa,
  );
  expect(spa).toBe(1);
  await expect(
    page.getByRole("navigation", { name: "More projects" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "LLM Wiki Harness" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Back to projects" }).click();
  await expect(page).toHaveURL(/\/projects$/);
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

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/uses");
  await setTheme("light");
  const light = await page
    .getByRole("navigation", { name: "Uses categories" })
    .evaluate((nav) => {
      const links = [...nav.querySelectorAll("a")];
      return {
        tracking: getComputedStyle(nav).letterSpacing,
        tops: links.map((link) => Math.round(link.getBoundingClientRect().top)),
      };
    });
  const menuLight = await page
    .getByRole("button", { name: "Open menu" })
    .evaluate((button) => ({
      tracking: getComputedStyle(button).letterSpacing,
      width: Math.round(button.getBoundingClientRect().width),
    }));
  await setTheme("dark");
  const dark = await page
    .getByRole("navigation", { name: "Uses categories" })
    .evaluate((nav) => {
      const links = [...nav.querySelectorAll("a")];
      return {
        tracking: getComputedStyle(nav).letterSpacing,
        tops: links.map((link) => Math.round(link.getBoundingClientRect().top)),
      };
    });
  const menuDark = await page
    .getByRole("button", { name: "Open menu" })
    .evaluate((button) => ({
      tracking: getComputedStyle(button).letterSpacing,
      width: Math.round(button.getBoundingClientRect().width),
    }));
  expect(dark.tracking).toBe(light.tracking);
  expect(dark.tops).toEqual(light.tops);
  expect(menuDark.tracking).toBe(menuLight.tracking);
  expect(menuDark.width).toBe(menuLight.width);
});

test("unknown article slug hydrates the article-not-found title", async ({
  page,
}) => {
  await page.goto("/articles/this-slug-does-not-exist");
  await expect(
    page.getByRole("heading", { name: "Article not found." }),
  ).toBeVisible();
  await expect(page).toHaveTitle("Article not found — Jalo Moster");
  await expect(page.locator("meta[name='description']")).toHaveAttribute(
    "content",
    "That article does not exist (yet).",
  );
  await expect(page.locator("link[rel='canonical']")).toHaveCount(0);
});

test("unknown project slug uses the site not-found page", async ({ page }) => {
  const response = await page.goto("/projects/this-slug-does-not-exist");
  expect(response?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { name: "Page not found." }),
  ).toBeVisible();
  await expect(page).toHaveTitle(/^Not found — Jalo Moster$/);
});

test("article list dates keep a clear gap from titles", async ({ page }) => {
  async function measureRows() {
    return page.evaluate(() => {
      function textRect(el: Element) {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getBoundingClientRect();
      }

      return [...document.querySelectorAll("article")].map((article) => {
        const date = [...article.querySelectorAll("time")].find(
          (el) => getComputedStyle(el).display !== "none",
        );
        const title = article.querySelector("h2");
        if (!date || !title) {
          throw new Error("article row is missing a date or title");
        }
        const dateText = textRect(date);
        const titleBox = title.getBoundingClientRect();
        return {
          date: date.textContent?.trim() ?? "",
          dateHeight: dateText.height,
          dateLeft: dateText.left,
          titleLeft: titleBox.left,
          titleTop: titleBox.top,
          dateTop: dateText.top,
          gap: titleBox.left - dateText.right,
          stacked: dateText.bottom <= titleBox.top + 1,
        };
      });
    });
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/articles");
  await expect(
    page.getByRole("heading", {
      name: "Building a trustworthy LLM Wiki: layers, roles, and human-gated learnings",
    }),
  ).toBeVisible();

  const desktop = await measureRows();
  expect(desktop.length).toBeGreaterThanOrEqual(3);
  const titleLeft = desktop[0]?.titleLeft ?? 0;
  const dateLeft = desktop[0]?.dateLeft ?? 0;
  for (const row of desktop) {
    expect(row.dateHeight).toBeLessThan(28);
    expect(row.gap).toBeGreaterThanOrEqual(16);
    expect(Math.abs(row.titleLeft - titleLeft)).toBeLessThanOrEqual(1);
    expect(Math.abs(row.dateLeft - dateLeft)).toBeLessThanOrEqual(1);
    expect(Math.abs(row.dateTop - row.titleTop)).toBeLessThanOrEqual(6);
  }

  await page.setViewportSize({ width: 768, height: 900 });
  const tablet = await measureRows();
  for (const row of tablet) {
    expect(row.dateHeight).toBeLessThan(28);
    expect(row.gap).toBeGreaterThanOrEqual(16);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await measureRows();
  for (const row of mobile) {
    expect(row.dateHeight).toBeLessThan(28);
    expect(row.stacked).toBe(true);
  }
});

test("article card navigates without a full document reload", async ({
  page,
}) => {
  await page.goto("/articles");
  await page.evaluate(() => {
    (window as unknown as { __spa: number }).__spa = 1;
  });

  await page.getByRole("link", { name: "Hello, world" }).click();
  await expect(page).toHaveURL(/\/articles\/hello-world$/);

  const spa = await page.evaluate(
    () => (window as unknown as { __spa?: number }).__spa,
  );
  expect(spa).toBe(1);
});

test("article detail shows dek, reading time, and the newer article", async ({
  page,
}) => {
  await page.goto("/articles/hello-world");

  await expect(
    page.getByRole("heading", { name: "Hello, world" }),
  ).toBeVisible();
  await expect(
    page.getByText("Why this site exists and what's coming."),
  ).toBeVisible();
  await expect(page.locator("time[datetime='2026-05-18']")).toBeVisible();
  await expect(page.getByText(/min read/)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "More writing" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "How I built moster.dev" }),
  ).toBeVisible();
});

test("dark mode swaps the body background via prefers-color-scheme", async ({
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

test("theme toggle applies dark mode immediately", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem("theme", "light");
    document.documentElement.classList.remove("dark");
  });
  await page.reload();

  const toggled = await page
    .getByRole("button", { name: "Switch to dark theme" })
    .evaluate((button) => {
      (button as HTMLButtonElement).click();
      return {
        dark: document.documentElement.classList.contains("dark"),
        stored: localStorage.getItem("theme"),
      };
    });

  expect(toggled.dark).toBe(true);
  expect(toggled.stored).toBe("dark");
});

test("theme toggle switches back to light when system is dark", async ({
  browser,
}) => {
  const context = await browser.newContext({ colorScheme: "dark" });
  const page = await context.newPage();
  try {
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.setItem("theme", "light");
      document.documentElement.classList.remove("dark");
    });
    await page.reload();

    await page
      .getByRole("button", { name: "Switch to dark theme" })
      .evaluate((button) => (button as HTMLButtonElement).click());
    expect(
      await page.evaluate(() =>
        document.documentElement.classList.contains("dark"),
      ),
    ).toBe(true);

    const light = await page
      .getByRole("button", { name: "Switch to light theme" })
      .evaluate((button) => {
        (button as HTMLButtonElement).click();
        return {
          dark: document.documentElement.classList.contains("dark"),
          stored: localStorage.getItem("theme"),
        };
      });

    expect(light.dark).toBe(false);
    expect(light.stored).toBe("light");
  } finally {
    await context.close();
  }
});

test("theme-color meta follows the saved theme instead of the OS scheme", async ({
  browser,
  baseURL,
}) => {
  await expectThemeColorFollowsTheme(browser, baseURL);
});

test("moon icon stroke matches, and is zinc-400 on hover, on a light or dark OS", async ({
  browser,
  baseURL,
}) => {
  const readMoonStroke = async (
    colorScheme: "light" | "dark",
    hover: boolean,
  ) => {
    const context = await browser.newContext({ baseURL, colorScheme });
    const page = await context.newPage();
    try {
      await page.addInitScript(() => {
        localStorage.setItem("theme", "dark");
      });
      await page.goto("/");
      const toggle = page.getByRole("button", {
        name: "Switch to light theme",
      });
      if (hover) {
        await toggle.hover();
        await page.evaluate(() =>
          Promise.all(
            document
              .getAnimations()
              .filter(
                (animation) => !(animation.timeline instanceof ScrollTimeline),
              )
              .map((animation) => animation.finished),
          ),
        );
      }
      return await toggle
        .locator("svg")
        .nth(1)
        .locator("path")
        .evaluate((path) => {
          const svg = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "svg",
          );
          const zinc = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "path",
          );
          zinc.setAttribute("class", "stroke-zinc-400");
          svg.append(zinc);
          document.body.append(svg);
          const zincStroke = getComputedStyle(zinc).stroke;
          svg.remove();
          return {
            stroke: getComputedStyle(path).stroke,
            zincStroke,
          };
        });
    } finally {
      await context.close();
    }
  };

  const lightOs = await readMoonStroke("light", false);
  const darkOs = await readMoonStroke("dark", false);
  expect(lightOs.stroke).toBe(darkOs.stroke);

  const lightOsHover = await readMoonStroke("light", true);
  expect(lightOsHover.stroke).toBe(lightOsHover.zincStroke);

  const darkOsHover = await readMoonStroke("dark", true);
  expect(darkOsHover.stroke).toBe(darkOsHover.zincStroke);
});

// Bun.serve in scripts/dev.ts is not Vercel. Unknown paths stay 200 here so
// HMR still paints NotFoundPage. The HTTP 404 contract is tests/e2e/built.e2e.ts.
test("dev server serves the SPA shell for unknown paths", async ({ page }) => {
  const response = await page.goto("/some-unknown-path");
  expect(response?.status()).toBe(200);
  await expect(page.locator("#root")).toBeAttached();
  await expect(
    page.getByRole("heading", { name: "Page not found." }),
  ).toBeVisible();
});

test("each route sets its own document title and description", async ({
  page,
}) => {
  const routes: Array<{
    path: string;
    title: RegExp;
    description: RegExp;
  }> = [
    {
      path: "/",
      title: /^Jalo Moster — Software Engineer at Chick-fil-A$/,
      description: /Personal site of Jalo Moster/,
    },
    {
      path: "/about",
      title: /^About — Jalo Moster$/,
      description: /Sr\. Lead Software Engineer at Chick-fil-A/,
    },
    {
      path: "/articles",
      title: /^Articles — Jalo Moster$/,
      description: /Notes on data systems/,
    },
    {
      path: "/articles/hello-world",
      title: / — Jalo Moster$/,
      description: /.+/,
    },
    {
      path: "/articles/how-i-built-moster-dev",
      title: /^How I built moster\.dev — Jalo Moster$/,
      description: /Why I built moster\.dev/,
    },
    {
      path: "/articles/building-a-trustworthy-llm-wiki",
      title:
        /^Building a trustworthy LLM Wiki: layers, roles, and human-gated learnings — Jalo Moster$/,
      description: /How I keep agent-written notes auditable/,
    },
    {
      path: "/projects",
      title: /^Projects — Jalo Moster$/,
      description: /Things I've built/,
    },
    {
      path: "/projects/moster-dev",
      title: /^moster\.dev — Jalo Moster$/,
      description: /agentic development/,
    },
    {
      path: "/projects/llm-wiki-harness",
      title: /^LLM Wiki Harness — Jalo Moster$/,
      description: /each layer has one owner/,
    },
    {
      path: "/uses",
      title: /^Uses — Jalo Moster$/,
      description: /hardware, software, and small luxuries/,
    },
    {
      path: "/some-unknown-path",
      title: /^Not found — Jalo Moster$/,
      description: /doesn't exist/,
    },
  ];

  for (const route of routes) {
    await page.goto(route.path);
    await expect(page).toHaveTitle(route.title);
    const description = await page
      .locator("head > meta[name='description']")
      .getAttribute("content");
    expect(description ?? "").toMatch(route.description);
  }
});

test("resume dates stay on one line at a 390px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const work = page.getByRole("heading", { name: "Work", exact: true });
  await work.scrollIntoViewIfNeeded();
  const dates = work.locator("xpath=..").locator("ol > li dd.font-mono");
  await expect(dates).toHaveCount(4);

  const lines = await dates.evaluateAll((nodes) =>
    nodes.map((date) => {
      const lineHeight = Number.parseFloat(getComputedStyle(date).lineHeight);
      const range = document.createRange();
      range.selectNodeContents(date);
      const content = [...range.getClientRects()];
      const textHeight =
        Math.max(...content.map((rect) => rect.bottom)) -
        Math.min(...content.map((rect) => rect.top));
      const role = [...(date.parentElement?.querySelectorAll("dd") ?? [])].find(
        (node) => node !== date && !node.classList.contains("w-full"),
      );
      return {
        clientRects: date.getClientRects().length,
        textHeight,
        lineHeight,
        sharesRoleLine:
          role !== undefined &&
          Math.abs(
            role.getBoundingClientRect().top - date.getBoundingClientRect().top,
          ) <= 1,
      };
    }),
  );

  for (const line of lines) {
    expect(line.clientRects).toBe(1);
    expect(line.textHeight).toBeLessThanOrEqual(line.lineHeight + 1);
    expect(line.sharesRoleLine).toBe(true);
  }
});

test("client-side navigation swaps document.title without a full reload", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    (window as unknown as { __navMarker: string }).__navMarker = "kept";
  });

  await page.locator("footer a[href='/about']").click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page).toHaveTitle(/^About — Jalo Moster$/);

  const marker = await page.evaluate(
    () => (window as unknown as { __navMarker?: string }).__navMarker,
  );
  expect(marker).toBe("kept");
});

const projectFixtures = ["Alpha", "Bravo", "Charlie"].map((name) => ({
  slug: name.toLowerCase(),
  name,
  description: `${name} blurb`,
  link: { href: "https://example.com", label: name },
  logo: "/images/logos/moster.svg",
  caseStudy: {
    description: `${name} dek`,
    sections: [{ heading: "Why", body: `${name} body` }],
  },
}));

async function readNeighbor(page: Page, name: string) {
  const nav = page.getByRole("navigation", { name });
  await expect(nav).toBeVisible();
  await expect(nav.getByRole("heading", { level: 2 })).toHaveText(name);
  await expect(nav.getByRole("heading", { level: 3 }).first()).toBeVisible();
  return nav
    .locator(".group")
    .first()
    .evaluate((el) => {
      const grid = el.parentElement;
      const heading = grid?.previousElementSibling;
      const title = el.querySelector("h3");
      if (!grid || !heading || !title) throw new Error("neighbor markup");
      const headingStyle = getComputedStyle(heading);
      const titleStyle = getComputedStyle(title);
      return {
        cardWidth: el.getBoundingClientRect().width,
        gridWidth: grid.getBoundingClientRect().width,
        headingColor: headingStyle.color,
        headingSize: headingStyle.fontSize,
        headingWeight: headingStyle.fontWeight,
        titleSize: titleStyle.fontSize,
        titleLevel: title.tagName,
      };
    });
}

test("stubbed project neighbors match the article nav", async ({ browser }) => {
  const headingColors = new Set<string>();

  for (const colorScheme of ["light", "dark"] as const) {
    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 390, height: 800 },
    ] as const) {
      const context = await browser.newContext({ colorScheme, viewport });
      const page = await context.newPage();
      try {
        await page.goto("/articles/how-i-built-moster-dev");
        const article = await readNeighbor(page, "More writing");

        await page.addInitScript((fixtures) => {
          (
            window as unknown as { __projectFixtures: unknown }
          ).__projectFixtures = fixtures;
        }, projectFixtures);
        await page.goto("/projects/alpha");
        expect(
          await page.evaluate(() =>
            document.documentElement.classList.contains("dark"),
          ),
        ).toBe(colorScheme === "dark");

        const project = await readNeighbor(page, "More projects");
        expect(project.titleLevel).toBe(article.titleLevel);
        expect(project.titleLevel).toBe("H3");
        expect(project.headingSize).toBe(article.headingSize);
        expect(project.headingWeight).toBe(article.headingWeight);
        expect(project.headingColor).toBe(article.headingColor);
        expect(project.titleSize).toBe(article.titleSize);
        expect(Math.abs(project.cardWidth - article.cardWidth)).toBeLessThan(1);
        if (viewport.width >= 640) {
          expect(project.cardWidth).toBeGreaterThan(project.gridWidth * 0.4);
          expect(project.cardWidth).toBeLessThan(project.gridWidth * 0.6);
        } else {
          expect(project.cardWidth).toBeGreaterThan(project.gridWidth * 0.95);
        }
        headingColors.add(project.headingColor);

        if (colorScheme === "light" && viewport.width === 1280) {
          const first = page.getByRole("navigation", { name: "More projects" });
          await expect(first.getByText("Next", { exact: true })).toHaveCount(0);
          await expect(
            first.getByText("Previous", { exact: true }),
          ).toBeVisible();
          await expect(first.getByText("Read project")).toHaveCount(1);
          await first.getByRole("link", { name: "Bravo" }).click();
          await expect(page).toHaveURL(/\/projects\/bravo$/);

          const middle = page.getByRole("navigation", {
            name: "More projects",
          });
          const titles = middle.getByRole("heading", { level: 3 });
          await expect(titles).toHaveCount(2);
          await expect(titles.nth(0)).toHaveText("Alpha");
          await expect(titles.nth(1)).toHaveText("Charlie");
          await expect(middle.getByText("Read project")).toHaveCount(2);
          const both = await readNeighbor(page, "More projects");
          expect(Math.abs(both.cardWidth - article.cardWidth)).toBeLessThan(1);

          await page.goto("/projects/charlie");
          const last = page.getByRole("navigation", { name: "More projects" });
          await expect(last.getByRole("heading", { level: 3 })).toHaveCount(1);
          await expect(last.getByRole("heading", { level: 3 })).toHaveText(
            "Bravo",
          );
          await expect(last.getByText("Next", { exact: true })).toBeVisible();
          await expect(last.getByText("Previous", { exact: true })).toHaveCount(
            0,
          );
        }
      } finally {
        await context.close();
      }
    }
  }

  expect(headingColors.size).toBe(2);
});

test("home shows the GitHub contribution graph from stubbed data", async ({
  page,
}) => {
  await stubContributions(page);
  await page.goto("/");
  await expectGraphVisible(page);
  await expect(page.getByText("Mon")).toBeVisible();
  await expect(page.getByText("Wed")).toBeVisible();
  await expect(page.getByText("Fri")).toBeVisible();
});

test("home shows a retry message when the GitHub request fails", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await failContributions(page);
  await page.goto("/");
  await expectGraphError(page);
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

test("home shows a retry message when the GitHub payload is malformed", async ({
  page,
}) => {
  await malformedContributions(page);
  await page.goto("/");
  await expectGraphError(page);
});

test("home shows a retry message when the GitHub request hangs", async ({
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

test("home shows a retry message when the GitHub response body hangs", async ({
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

test("home GitHub skeleton matches the loaded wall and stays busy", async ({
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

test("home GitHub retry loads the wall and starts on the newest weeks", async ({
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

test("home GitHub Try again shows a focus ring and retries on Enter", async ({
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

test("home GitHub skeleton does not animate when motion is reduced", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const release = await delayContributions(page);
  await page.goto("/");
  await expectGraphLoading(page);
  expect(await skeletonAnimationName(page)).toBe("none");
  release();
});

test("home shows the GitHub graph when a slow request finishes in time", async ({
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

test("leaving Home during a hanging GitHub request causes no errors", async ({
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

test("GitHub graph scroll area is keyboard reachable and the page does not scroll sideways", async ({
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
  await expect(region).toBeFocused();
  const before = await region.evaluate((el) => el.scrollLeft);
  await page.keyboard.press("ArrowLeft");
  await expect
    .poll(() => region.evaluate((el) => el.scrollLeft))
    .toBeLessThan(before);
  const overflow = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    view: document.documentElement.clientWidth,
  }));
  expect(overflow.page).toBeLessThanOrEqual(overflow.view + 1);
});

test("GitHub weekday labels line up with their rows at 390 and 1440", async ({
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

test("GitHub graph shows the newest week fully at 390px", async ({ page }) => {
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

test("GitHub month labels are fully visible or hidden at phone sizes", async ({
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

test("GitHub month labels stay intact when the leftmost month has one week", async ({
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

test("GitHub graph loading does not shift Writing", async ({ page }) => {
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

test("GitHub graph tap leaves no outline and Tab shows an unclipped outline", async ({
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

test("GitHub graph keeps the newest weeks after rotating to landscape and back", async ({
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

test("GitHub graph keeps earlier weeks after rotation, including a clamped middle", async ({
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

test("GitHub graph treats a real scroll after rotation as the visitor's choice", async ({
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

test("GitHub month labels stay intact after rotating the wall", async ({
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

test("GitHub graph legend uses distinct shades in light and dark", async ({
  browser,
}) => {
  for (const colorScheme of ["light", "dark"] as const) {
    const context = await browser.newContext({ colorScheme });
    const page = await context.newPage();
    try {
      await stubContributions(page);
      await page.goto("/");
      await expectGraphVisible(page);
      const shades = await page
        .locator("section[aria-labelledby='github-activity-heading']")
        .locator("span[aria-hidden='true']")
        .evaluateAll((nodes) =>
          nodes.slice(-5).map((node) => getComputedStyle(node).backgroundColor),
        );
      expect(new Set(shades).size).toBe(5);
    } finally {
      await context.close();
    }
  }
});
