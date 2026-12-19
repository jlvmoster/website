import { type Browser, expect, type Page } from "@playwright/test";

const LIGHT_THEME_COLOR = "#fafafa";
const DARK_THEME_COLOR = "#09090b";

async function readThemeColor(page: Page) {
  return page
    .locator("head > meta[name='theme-color']")
    .getAttribute("content");
}

async function withThemedPage(
  browser: Browser,
  baseURL: string | undefined,
  colorScheme: "light" | "dark",
  run: (page: Page) => Promise<void>,
) {
  const context = await browser.newContext({ baseURL, colorScheme });
  const page = await context.newPage();
  try {
    await run(page);
  } finally {
    await context.close();
  }
}

export async function expectThemeColorFollowsTheme(
  browser: Browser,
  baseURL: string | undefined,
) {
  await withThemedPage(browser, baseURL, "light", async (page) => {
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "Switch to dark theme" }),
    ).toBeVisible();
    expect(await readThemeColor(page)).toBe(LIGHT_THEME_COLOR);
  });

  await withThemedPage(browser, baseURL, "dark", async (page) => {
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "Switch to light theme" }),
    ).toBeVisible();
    expect(await readThemeColor(page)).toBe(DARK_THEME_COLOR);
  });

  const readSavedThemeColor = async (
    colorScheme: "light" | "dark",
    choice: "light" | "dark",
  ) => {
    let content: string | null = null;
    await withThemedPage(browser, baseURL, colorScheme, async (page) => {
      await page.goto("/");
      await page.evaluate((stored: string) => {
        localStorage.setItem("theme", stored);
      }, choice);
      await page.reload();
      await expect(
        page.getByRole("button", {
          name:
            choice === "light"
              ? "Switch to dark theme"
              : "Switch to light theme",
        }),
      ).toBeVisible();
      content = await readThemeColor(page);
    });
    return content;
  };

  expect(await readSavedThemeColor("dark", "light")).toBe(LIGHT_THEME_COLOR);
  expect(await readSavedThemeColor("light", "dark")).toBe(DARK_THEME_COLOR);

  await withThemedPage(browser, baseURL, "light", async (page) => {
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.setItem("theme", "light");
      document.documentElement.classList.remove("dark");
    });
    await page.reload();
    await page
      .getByRole("button", { name: "Switch to dark theme" })
      .evaluate((button) => (button as HTMLButtonElement).click());
    expect(await readThemeColor(page)).toBe(DARK_THEME_COLOR);

    await page
      .getByRole("button", { name: "Switch to light theme" })
      .evaluate((button) => (button as HTMLButtonElement).click());
    expect(await readThemeColor(page)).toBe(LIGHT_THEME_COLOR);
  });
}
