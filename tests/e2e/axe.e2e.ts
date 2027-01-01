import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import type { Result } from "axe-core";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const BLOCKING_IMPACTS = new Set(["serious", "critical"]);

// `/case-studies` is not a route on this site; case studies live at `/projects`.
const PAGES = ["/", "/uses", "/articles/hello-world", "/projects"] as const;

const MODES = ["light", "dark"] as const;

function formatViolations(violations: Result[]) {
  return violations
    .map((violation) => {
      const targets = violation.nodes
        .map((node) => node.target.join(" "))
        .join(", ");
      return `${violation.id} impact=${violation.impact ?? "unknown"} help=${violation.helpUrl} targets=${targets}`;
    })
    .join("\n");
}

async function forceTheme(page: Page, mode: (typeof MODES)[number]) {
  // The head script reads localStorage.theme, then prefers-color-scheme when
  // the choice is system, and toggles the `dark` class on <html>.
  await page.addInitScript((theme: string) => {
    localStorage.setItem("theme", theme);
  }, mode);
  await page.emulateMedia({ colorScheme: mode });
}

async function waitForPageReady(page: Page, path: (typeof PAGES)[number]) {
  await expect(page.locator("#root")).not.toBeEmpty();
  if (path === "/") {
    await expect(
      page.getByText("It's my pleasure to invite you into my portfolio."),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "GitHub activity" }),
    ).toBeVisible();
    await expect(
      page.locator("section[aria-labelledby='github-activity-heading']"),
    ).not.toHaveAttribute("aria-busy", "true", { timeout: 20_000 });
    return;
  }
  if (path === "/uses") {
    await expect(
      page.getByRole("navigation", { name: "Uses categories" }),
    ).toBeVisible();
    return;
  }
  if (path === "/articles/hello-world") {
    await expect(
      page.getByRole("heading", { name: "Hello, world" }),
    ).toBeVisible();
    return;
  }
  await expect(
    page.getByRole("heading", {
      name: "Things I've built — and a few that are still in flight.",
    }),
  ).toBeVisible();
}

for (const mode of MODES) {
  for (const path of PAGES) {
    test(`${path} has no serious or critical WCAG 2 A/AA violations in ${mode} mode`, async ({
      page,
    }) => {
      await forceTheme(page, mode);
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);

      if (mode === "dark") {
        await expect(page.locator("html")).toHaveClass(/(?:^|\s)dark(?:\s|$)/);
      } else {
        await expect(page.locator("html")).not.toHaveClass(
          /(?:^|\s)dark(?:\s|$)/,
        );
      }

      await waitForPageReady(page, path);

      const results = await new AxeBuilder({ page })
        .withTags(WCAG_TAGS)
        .analyze();
      const blocking = results.violations.filter((violation) =>
        BLOCKING_IMPACTS.has(violation.impact ?? ""),
      );

      if (blocking.length > 0) {
        console.log(`axe ${path} ${mode}:\n${formatViolations(blocking)}`);
      }

      expect(blocking, formatViolations(blocking)).toEqual([]);
    });
  }
}
