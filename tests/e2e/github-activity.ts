import { expect, type Page } from "@playwright/test";
import { contributionsStub } from "../../scripts/contributions-stub";

export async function stubContributions(page: Page) {
  await page.route("**/api/contributions", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(contributionsStub()),
    });
  });
}

export async function failContributions(page: Page) {
  await page.route("**/api/contributions", async (route) => {
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      headers: { "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "Contributions unavailable" }),
    });
  });
}

export async function malformedContributions(page: Page) {
  await page.route("**/api/contributions", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ total: "nope", days: [] }),
    });
  });
}

export async function expectGraphVisible(page: Page) {
  await expect(
    page.getByRole("heading", { name: "GitHub activity" }),
  ).toBeVisible();
  await expect(
    page.locator("p.text-sm.font-semibold", {
      hasText: "contributions in the last year",
    }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "@jlvmoster" })).toBeVisible();
  await expect(page.getByText("Less")).toBeVisible();
  await expect(page.getByText("More")).toBeVisible();
}

export async function weekdayAlignment(page: Page) {
  return page.evaluate(() => {
    const section = document.querySelector(
      'section[aria-labelledby="github-activity-heading"]',
    );
    const card = section?.children[1];
    const row = card
      ? [...card.children].find((el) => el.className.includes("gap-2"))
      : null;
    const labels = row?.children[0];
    const region = row?.children[1] as HTMLElement | undefined;
    const grid = region?.children[0]?.children[1];
    if (!labels || !region || !grid) throw new Error("graph markup");
    const regionBox = region.getBoundingClientRect();
    const weeks = [...grid.children] as HTMLElement[];
    const visibleWeek =
      weeks.find((week) => {
        const box = week.getBoundingClientRect();
        return (
          box.left >= regionBox.left - 0.5 && box.right <= regionBox.right + 0.5
        );
      }) ?? weeks[weeks.length - 1];
    if (!visibleWeek) throw new Error("graph markup");
    const cells = [...visibleWeek.children];
    const labelSpans = [...labels.children];
    return (
      [
        ["Mon", 1],
        ["Wed", 3],
        ["Fri", 5],
      ] as const
    ).map(([name, index]) => {
      const label = labelSpans.find((el) => el.textContent === name);
      const cell = cells[index];
      if (!label || !cell) throw new Error(`missing ${name}`);
      const labelBox = label.getBoundingClientRect();
      const cellBox = cell.getBoundingClientRect();
      return {
        name,
        delta:
          labelBox.top +
          labelBox.height / 2 -
          (cellBox.top + cellBox.height / 2),
      };
    });
  });
}

export async function lastWeekRightEdge(page: Page) {
  return page.evaluate(() => {
    const region = document.querySelector(
      '[aria-label="GitHub contribution graph, scroll for earlier weeks"]',
    );
    const grid = region?.children[0]?.children[1];
    const last = grid?.lastElementChild;
    if (!region || !last) throw new Error("graph markup");
    return {
      lastRight: last.getBoundingClientRect().right,
      regionRight: region.getBoundingClientRect().right,
    };
  });
}

export async function expectGraphAbsent(page: Page) {
  await expect(
    page.getByRole("heading", { name: "GitHub activity" }),
  ).toHaveCount(0);
  await expect(
    page.getByText("It's my pleasure to invite you into my portfolio."),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Writing" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Work" })).toBeVisible();
}
