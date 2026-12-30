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
