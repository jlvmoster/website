import { createServer, type Server } from "node:http";
import { expect, type Page } from "@playwright/test";
import { contributionsStub } from "../../scripts/contributions-stub";
import { CONTRIBUTIONS_TIMEOUT_MS } from "../../src/components/home/GitHubActivity";

export { CONTRIBUTIONS_TIMEOUT_MS };
export const CONTRIBUTIONS_SLOW_MS = 10_000;

const GRAPH =
  '[aria-label="GitHub contribution graph, scroll for earlier weeks"]';
const MONTH = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)$/;

function iso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function addUtcDays(start: string, offset: number): string {
  const year = Number(start.slice(0, 4));
  const month = Number(start.slice(5, 7));
  const day = Number(start.slice(8, 10));
  const next = new Date(Date.UTC(year, month - 1, day + offset));
  return iso(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
}

export function contributionsEndingOn(end: string) {
  const start = addUtcDays(end, -367);
  const days: { date: string; count: number; level: 0 | 1 | 2 | 3 | 4 }[] = [];
  let cursor = start;
  let total = 0;
  let i = 0;
  while (cursor <= end) {
    const count = (i * 5 + cursor.charCodeAt(8)) % 8;
    total += count;
    days.push({
      date: cursor,
      count,
      level: count === 0 ? 0 : count < 3 ? 1 : count < 6 ? 2 : 3,
    });
    cursor = addUtcDays(cursor, 1);
    i += 1;
  }
  return { total, days };
}

export async function stubContributions(page: Page) {
  await stubContributionsPayload(page, contributionsStub());
}

export async function stubContributionsPayload(
  page: Page,
  payload: {
    total: number;
    days: { date: string; count: number; level: number }[];
  },
) {
  await page.route("**/api/contributions", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(payload),
    });
  });
}

export async function delayContributions(page: Page) {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/contributions", async (route) => {
    await gate;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(contributionsStub()),
    });
  });
  return release;
}

export async function writingTop(page: Page) {
  return page.evaluate(() => {
    const heading = [...document.querySelectorAll("h2")].find(
      (node) => node.textContent?.trim() === "Writing",
    );
    if (!heading) throw new Error("Writing heading");
    return heading.getBoundingClientRect().top + window.scrollY;
  });
}

export async function monthLabelVisibility(page: Page) {
  return page.evaluate(
    ({ GRAPH, MONTH }) => {
      const scroller = document.querySelector(GRAPH);
      if (!scroller) throw new Error("graph markup");
      const bounds = scroller.getBoundingClientRect();
      const row = [...scroller.querySelectorAll("div")].find(
        (node) =>
          node.children.length > 20 &&
          [...node.children].some((child) =>
            MONTH.test(child.textContent?.trim() ?? ""),
          ),
      );
      if (!row) throw new Error("month labels");
      const labels = [...row.children]
        .filter((child) => MONTH.test(child.textContent?.trim() ?? ""))
        .map((child) => {
          const range = document.createRange();
          range.selectNodeContents(child);
          const text = range.getBoundingClientRect();
          const style = getComputedStyle(child);
          const hidden =
            style.visibility === "hidden" ||
            style.display === "none" ||
            Number(style.opacity) === 0;
          const intersects =
            text.right > bounds.left && text.left < bounds.right;
          const fullyVisible =
            text.left >= bounds.left - 0.5 && text.right <= bounds.right + 0.5;
          return {
            text: child.textContent?.trim() ?? "",
            hidden,
            intersects,
            fullyVisible,
            left: text.left,
            right: text.right,
          };
        });
      const shown = labels.filter((label) => !label.hidden && label.intersects);
      return {
        shown: shown.map((label) => label.text),
        clipped: shown
          .filter((label) => !label.fullyVisible)
          .map((label) => label.text),
        missing: labels
          .filter((label) => label.fullyVisible && label.hidden)
          .map((label) => label.text),
        bounds: { left: bounds.left, right: bounds.right },
      };
    },
    { GRAPH, MONTH },
  );
}

export async function leftmostVisibleMonthWeeks(page: Page) {
  return page.evaluate(
    ({ GRAPH, MONTH }) => {
      const scroller = document.querySelector(GRAPH);
      if (!scroller) throw new Error("graph markup");
      const bounds = scroller.getBoundingClientRect();
      const row = [...scroller.querySelectorAll("div")].find(
        (node) =>
          node.children.length > 20 &&
          [...node.children].some((child) =>
            MONTH.test(child.textContent?.trim() ?? ""),
          ),
      );
      const grid = row?.nextElementSibling;
      if (!row || !grid) throw new Error("month labels");
      const weeks = [...grid.children] as HTMLElement[];
      const visible = weeks.filter((week) => {
        const box = week.getBoundingClientRect();
        return box.right > bounds.left + 0.5 && box.left < bounds.right - 0.5;
      });
      const first = visible[0];
      if (!first) throw new Error("visible week");
      const firstIndex = weeks.indexOf(first);
      let month = "";
      for (let i = firstIndex; i >= 0; i -= 1) {
        const label = row.children[i]?.textContent?.trim() ?? "";
        if (MONTH.test(label)) {
          month = label;
          break;
        }
      }
      let count = 0;
      for (const week of visible) {
        const index = weeks.indexOf(week);
        let weekMonth = "";
        for (let i = index; i >= 0; i -= 1) {
          const label = row.children[i]?.textContent?.trim() ?? "";
          if (MONTH.test(label)) {
            weekMonth = label;
            break;
          }
        }
        if (weekMonth === month) count += 1;
        else break;
      }
      return { month, weeks: count };
    },
    { GRAPH, MONTH },
  );
}

export async function focusOutlineBox(page: Page) {
  return page.evaluate((GRAPH) => {
    const scroller = document.querySelector(GRAPH);
    if (!(scroller instanceof HTMLElement)) throw new Error("graph markup");
    const style = getComputedStyle(scroller);
    const rect = scroller.getBoundingClientRect();
    const width = Number.parseFloat(style.outlineWidth) || 0;
    const offset = Number.parseFloat(style.outlineOffset) || 0;
    const outset = width + offset;
    const outline = {
      left: rect.left - outset,
      right: rect.right + outset,
      top: rect.top - outset,
      bottom: rect.bottom + outset,
    };
    const clipped: string[] = [];
    let node: HTMLElement | null = scroller.parentElement;
    while (node) {
      const overflow = getComputedStyle(node);
      const clips =
        overflow.overflowX !== "visible" || overflow.overflowY !== "visible";
      if (clips) {
        const box = node.getBoundingClientRect();
        const clipMargin =
          overflow.overflowX === "clip" || overflow.overflowY === "clip"
            ? Number.parseFloat(overflow.overflowClipMargin) || 0
            : 0;
        if (outline.left < box.left - clipMargin - 0.5) clipped.push("left");
        if (outline.right > box.right + clipMargin + 0.5) clipped.push("right");
        if (outline.top < box.top - clipMargin - 0.5) clipped.push("top");
        if (outline.bottom > box.bottom + clipMargin + 0.5)
          clipped.push("bottom");
      }
      node = node.parentElement;
    }
    return {
      focused: document.activeElement === scroller,
      focusVisible: scroller.matches(":focus-visible"),
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth,
      outlineColor: style.outlineColor,
      clipped: [...new Set(clipped)],
    };
  }, GRAPH);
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

export async function hangContributions(page: Page) {
  await page.route("**/api/contributions", async () => {
    await new Promise(() => {});
  });
}

export async function hangContributionsBody(page: Page) {
  const server: Server = createServer((_req, res) => {
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    });
    res.write("{");
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  await page.route("**/api/contributions", (route) =>
    route.continue({ url: `http://127.0.0.1:${port}/` }),
  );
  return () =>
    new Promise<void>((resolve, reject) => {
      server.closeAllConnections();
      server.close((error) => (error ? reject(error) : resolve()));
    });
}

export async function installContributionsClock(page: Page) {
  await page.clock.install({ time: Date.now() });
}

export function contributionsRequestAt(page: Page) {
  return page
    .waitForRequest((request) => request.url().includes("/api/contributions"))
    .then(() => page.evaluate(() => Date.now()));
}

export async function pauseContributionsClock(page: Page) {
  // The installed clock follows real time until pauseAt. Aim a little ahead of
  // the page clock so a slow Home load cannot make pauseAt target the past.
  const pauseAt = await page.evaluate(() => Date.now() + 250);
  await page.clock.pauseAt(pauseAt);
}

export async function advanceSlowContributionsClock(
  page: Page,
  requestAt: number,
) {
  const now = await page.evaluate(() => Date.now());
  const target = requestAt + CONTRIBUTIONS_SLOW_MS;
  expect(now).toBeLessThan(requestAt + CONTRIBUTIONS_TIMEOUT_MS);
  if (now < target) await page.clock.fastForward(target - now);
  const elapsed = (await page.evaluate(() => Date.now())) - requestAt;
  expect(elapsed).toBeGreaterThan(9_000);
  expect(elapsed).toBeLessThan(CONTRIBUTIONS_TIMEOUT_MS);
}

export async function expectHangShowsError(page: Page, hangingTop: number) {
  await expect
    .poll(async () => Math.abs(hangingTop - (await writingTop(page))))
    .toBeLessThanOrEqual(1);
  await expectGraphError(page);
}

export async function expectGraphError(page: Page) {
  await expect(
    page.getByRole("heading", { name: "GitHub activity" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "@jlvmoster" })).toBeVisible();
  await expect(page.getByRole("status")).toContainText(
    "Couldn't load GitHub activity.",
  );
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(
    page.getByText("It's my pleasure to invite you into my portfolio."),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Writing" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Work" })).toBeVisible();
}

export async function expectGraphLoading(page: Page) {
  const section = page.locator(
    'section[aria-labelledby="github-activity-heading"]',
  );
  await expect(
    page.getByRole("heading", { name: "GitHub activity" }),
  ).toBeVisible();
  await expect(section).toHaveAttribute("aria-busy", "true");
  await expect(section.locator("[aria-hidden='true']").first()).toBeVisible();
  await expect(page.getByRole("status")).toHaveCount(1);
  await expect(page.getByRole("status")).toHaveText("");
}

export async function activityCardHeight(page: Page) {
  return page.evaluate(() => {
    const section = document.querySelector(
      'section[aria-labelledby="github-activity-heading"]',
    );
    const card = section?.children[1];
    if (!(card instanceof HTMLElement)) throw new Error("activity card");
    return card.getBoundingClientRect().height;
  });
}

export async function skeletonAnimationName(page: Page) {
  return page.evaluate(() => {
    const cell = document.querySelector(
      'section[aria-labelledby="github-activity-heading"] [aria-hidden="true"] span.rounded-\\[2px\\]',
    );
    if (!(cell instanceof HTMLElement)) throw new Error("skeleton cell");
    return getComputedStyle(cell).animationName;
  });
}

export async function retryContributionsAfterFailure(page: Page) {
  // Dev Strict Mode mounts twice, so the first successful retry is not call 2.
  let succeed = false;
  await page.route("**/api/contributions", async (route) => {
    if (!succeed) {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        headers: { "Cache-Control": "no-store" },
        body: JSON.stringify({ error: "Contributions unavailable" }),
      });
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(contributionsStub()),
    });
  });
  return () => {
    succeed = true;
  };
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

export async function graphScroll(page: Page) {
  return page.evaluate((GRAPH) => {
    const node = document.querySelector(GRAPH);
    if (!(node instanceof HTMLElement)) throw new Error("graph markup");
    return {
      scrollLeft: node.scrollLeft,
      max: node.scrollWidth - node.clientWidth,
    };
  }, GRAPH);
}

export async function expectNewestWeeks(page: Page) {
  await expect
    .poll(async () => {
      const pos = await graphScroll(page);
      return pos.max - pos.scrollLeft;
    })
    .toBeLessThanOrEqual(1);
}

export async function expectMonthLabelsIntact(page: Page) {
  await expect
    .poll(async () => {
      const labels = await monthLabelVisibility(page);
      return [...labels.clipped, ...labels.missing];
    })
    .toEqual([]);
  const labels = await monthLabelVisibility(page);
  expect(labels.shown.length).toBeGreaterThan(0);
}

export function graphRegion(page: Page) {
  return page.getByRole("region", {
    name: "GitHub contribution graph, scroll for earlier weeks",
  });
}

const PORTRAIT = { width: 390, height: 844 };
const LANDSCAPE = { width: 844, height: 390 };

export async function rotateGraph(
  page: Page,
  size: { width: number; height: number },
) {
  await page.setViewportSize(size);
  await expectGraphVisible(page);
  await expectMonthLabelsIntact(page);
}

export async function openGraphAt(
  page: Page,
  size: { width: number; height: number },
) {
  await page.unroute("**/api/contributions");
  await stubContributions(page);
  await page.setViewportSize(size);
  await page.goto("/");
  await expectGraphVisible(page);
  await expectNewestWeeks(page);
  await expectMonthLabelsIntact(page);
}

async function waitForScrollSettle(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
}

export async function scrollGraphWithKeys(
  page: Page,
  key: "Home" | "End" | "ArrowLeft" | "ArrowRight",
  times = 1,
) {
  const region = graphRegion(page);
  await region.focus();
  for (let i = 0; i < times; i += 1) {
    await page.keyboard.press(key);
  }
  await waitForScrollSettle(page);
}

export async function scrollGraphToward(page: Page, target: number) {
  const region = graphRegion(page);
  await region.focus();
  for (let i = 0; i < 20; i += 1) {
    const pos = await graphScroll(page);
    if (Math.abs(pos.scrollLeft - target) <= 24) return pos;
    const before = pos.scrollLeft;
    await page.keyboard.press(
      pos.scrollLeft > target ? "ArrowLeft" : "ArrowRight",
    );
    await expect
      .poll(async () => (await graphScroll(page)).scrollLeft)
      .not.toBe(before);
  }
  await waitForScrollSettle(page);
  return graphScroll(page);
}

export { LANDSCAPE, PORTRAIT };
