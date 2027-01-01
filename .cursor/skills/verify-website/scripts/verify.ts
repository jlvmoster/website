#!/usr/bin/env bun
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
// verify-website helper. Run from the repo root.
//   bun .cursor/skills/verify-website/scripts/verify.ts <launch|doctor|drive|cleanup> [feature|all]
// Features: navigation, theme, mobile-menu, about-contact, articles-projects, not-found, github-activity
import { type Browser, chromium, type Page } from "playwright";
import {
  delayContributions,
  failContributions,
  graphScroll,
  PORTRAIT,
  retryContributionsAfterFailure,
  stubContributions,
} from "../../../../tests/e2e/github-activity";

const ROOT = process.cwd();
// Kept under gitignored test-results/ so a live run never trips `biome check`.
const STATE_DIR = join(ROOT, "test-results/verify-website/.run");
const STATE = join(STATE_DIR, "state.json");
// test-results/ is already gitignored, so evidence never reaches git or `biome check`.
const EVIDENCE_ROOT = join(ROOT, "test-results/verify-website");
const DEFAULT_PORT = 4317;
let PORT = Number(process.env.VERIFY_PORT ?? DEFAULT_PORT);
let BASE = `http://127.0.0.1:${PORT}`;

function bindPort(port: number) {
  PORT = port;
  BASE = `http://127.0.0.1:${PORT}`;
}

function savedPort(s: State): number {
  return typeof s.port === "number" ? s.port : PORT;
}

type State = {
  pid: number;
  port: number;
  runId: string;
  sha: string;
  evidence: string;
  startedAt: string;
};

function sh(cmd: string[]): { out: string; code: number } {
  try {
    const p = Bun.spawnSync(cmd, { cwd: ROOT, stdout: "pipe", stderr: "pipe" });
    return {
      out: p.stdout.toString() + p.stderr.toString(),
      code: p.exitCode ?? 1,
    };
  } catch {
    return { out: "", code: 127 };
  }
}
function loadState(): State {
  if (!existsSync(STATE)) fail("no run state: launch first");
  return JSON.parse(readFileSync(STATE, "utf8"));
}
function alive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}
// `bun` on some machines is a shell wrapper that execs bun.exe as a child, so the
// listener can be a descendant of the pid we spawned. Accept only our pid or its descendants.
function descendants(pid: number): number[] {
  const kids = sh(["ps", "-o", "pid=", "--ppid", String(pid)])
    .out.trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(Number);
  return [pid, ...kids.flatMap(descendants)];
}
function ours(s: State, owner: number | null) {
  return owner !== null && descendants(s.pid).includes(owner);
}
function portOwner(): number | null {
  const ss = sh(["ss", "-ltnpH", `sport = :${PORT}`]);
  const ssPid = ss.out.match(/pid=(\d+)/);
  if (ssPid) return Number(ssPid[1]);
  if (ss.code === 0) return null;
  const lsof = sh(["lsof", "-nP", `-iTCP:${PORT}`, "-sTCP:LISTEN", "-t"]);
  const pid = Number(lsof.out.trim().split(/\s+/)[0]);
  return Number.isInteger(pid) && pid > 0 ? pid : null;
}
function fail(msg: string): never {
  console.error(`FAIL ${msg}`);
  process.exit(1);
}

async function launch() {
  if (existsSync(STATE)) {
    const s = JSON.parse(readFileSync(STATE, "utf8")) as State;
    if (alive(s.pid))
      fail(
        `a verification instance is already running (pid ${s.pid}); run cleanup first`,
      );
    rmSync(STATE);
  }
  const owner = portOwner();
  if (owner)
    fail(
      `port ${PORT} is owned by pid ${owner}, which this run did not start; set VERIFY_PORT to a free port`,
    );
  const build = sh(["bun", "run", "build"]);
  if (build.code !== 0) fail(`build failed:\n${build.out}`);
  mkdirSync(STATE_DIR, { recursive: true });
  const runId = new Date().toISOString().replace(/[:.]/g, "-");
  const evidence = join(EVIDENCE_ROOT, runId);
  mkdirSync(evidence, { recursive: true });
  const log = join(evidence, "server.log");
  const proc = Bun.spawn(["bun", "./scripts/preview.ts"], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT) },
    stdout: Bun.file(log),
    stderr: Bun.file(log),
    stdin: "ignore",
  });
  proc.unref();
  const sha = sh(["git", "rev-parse", "HEAD"]).out.trim();
  const state: State = {
    pid: proc.pid,
    port: PORT,
    runId,
    sha,
    evidence,
    startedAt: new Date().toISOString(),
  };
  writeFileSync(STATE, JSON.stringify(state, null, 2));
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`${BASE}/`);
      if (r.ok) break;
    } catch {}
    await Bun.sleep(100);
    if (i === 49) fail(`preview server did not become ready; see ${log}`);
  }
  console.log(`LAUNCHED pid=${proc.pid} url=${BASE} sha=${sha}`);
  console.log(`EVIDENCE ${evidence}`);
}

async function doctor() {
  const s = loadState();
  bindPort(savedPort(s));
  const problems: string[] = [];
  if (!alive(s.pid)) problems.push(`recorded pid ${s.pid} is not running`);
  const owner = portOwner();
  if (!ours(s, owner))
    problems.push(
      `port ${s.port} owner is ${owner}, not our pid ${s.pid} or its children`,
    );
  const head = sh(["git", "rev-parse", "HEAD"]).out.trim();
  if (head !== s.sha)
    problems.push(`HEAD ${head} differs from launched sha ${s.sha}; relaunch`);
  const checks: [string, number][] = [
    ["/", 200],
    ["/about", 200],
    ["/articles/hello-world", 200],
    ["/nope-verify", 404],
    ["/About", 308],
  ];
  for (const [path, want] of checks) {
    try {
      const r = await fetch(BASE + path, { redirect: "manual" });
      if (r.status !== want)
        problems.push(`${path} returned ${r.status}, expected ${want}`);
    } catch (e) {
      problems.push(`${path} unreachable: ${String(e)}`);
    }
  }
  const dirty = sh([
    "git",
    "status",
    "--short",
    "--",
    "src",
    "api",
    "scripts",
    "vercel.json",
  ]).out.trim();
  if (dirty)
    console.log(
      "DOCTOR NOTE uncommitted changes (the build under test includes them):\n" +
        dirty,
    );
  if (problems.length) {
    for (const p of problems) console.error(`DOCTOR ${p}`);
    process.exit(1);
  }
  console.log(`DOCTOR OK pid=${s.pid} port=${s.port} sha=${s.sha} url=${BASE}`);
}

type Ctx = {
  page: Page;
  dir: string;
  log: (s: string) => void;
  fails: string[];
  feature: string;
};
function check(c: Ctx, ok: boolean, what: string) {
  c.log(`${ok ? "PASS" : "FAIL"} ${what}`);
  if (!ok) c.fails.push(what);
}
async function shot(c: Ctx, name: string) {
  await c.page.screenshot({ path: join(c.dir, `${name}.png`), fullPage: true });
  const aria = await c.page.locator("body").ariaSnapshot();
  writeFileSync(join(c.dir, `${name}.aria.txt`), aria);
  c.log(`EVIDENCE ${name}.png ${name}.aria.txt`);
}

const headerNav = ["About", "Articles", "Projects", "Uses"] as const;

async function assertHeaderActive(c: Ctx, label: string | null) {
  const header = c.page.locator("header");
  for (const name of headerNav) {
    const current = await header
      .getByRole("link", { name, exact: true })
      .getAttribute("aria-current");
    if (label === name)
      check(
        c,
        current === "page",
        `header '${name}' is marked aria-current=page`,
      );
    else
      check(
        c,
        current !== "page",
        `header '${name}' is not the current page (got ${current})`,
      );
  }
  if (!label) return;
  const active = header.getByRole("link", { name: label, exact: true });
  const inactiveName = label === "About" ? "Articles" : "About";
  const inactive = header.getByRole("link", {
    name: inactiveName,
    exact: true,
  });
  const [activeColor, inactiveColor] = await Promise.all(
    [active, inactive].map((link) =>
      link.evaluate((el) => getComputedStyle(el).color),
    ),
  );
  check(
    c,
    Boolean(activeColor) && activeColor !== inactiveColor,
    `header '${label}' uses a distinct active color (${activeColor} vs ${inactiveColor})`,
  );
}

const features: Record<string, (c: Ctx) => Promise<void>> = {
  async navigation(c) {
    const p = c.page;
    await p.goto(`${BASE}/`);
    await shot(c, "01-home");
    check(
      c,
      (await p.locator("h1").first().innerText()).trim() === "Jalo Moster",
      "home h1 is 'Jalo Moster'",
    );
    await assertHeaderActive(c, null);
    for (const [label, path, h1] of [
      ["About", "/about", "I'm Jalo Moster. I build data systems."],
      [
        "Articles",
        "/articles",
        "Notes on data systems, tooling, and the occasional latte.",
      ],
      [
        "Projects",
        "/projects",
        "Things I've built — and a few that are still in flight.",
      ],
      [
        "Uses",
        "/uses",
        "The hardware, software, and small luxuries I use to do my job.",
      ],
    ] as const) {
      await p
        .locator("header")
        .getByRole("link", { name: label, exact: true })
        .click();
      await p.waitForURL(BASE + path);
      await p
        .getByRole("heading", { level: 1, name: h1 })
        .waitFor({ timeout: 5000 })
        .catch(() => {});
      const heading = (await p.locator("h1").first().innerText()).trim();
      check(c, p.url() === BASE + path, `header '${label}' lands on ${path}`);
      check(c, heading === h1, `${path} h1 is '${h1}' (got '${heading}')`);
      await assertHeaderActive(c, label);
      await shot(c, `02-nav-${label.toLowerCase()}`);
    }
    await p
      .locator("header")
      .getByRole("link", { name: "Home", exact: true })
      .click();
    await p.waitForURL(`${BASE}/`);
    await p
      .getByRole("heading", { level: 1, name: "Jalo Moster" })
      .waitFor({ timeout: 5000 })
      .catch(() => {});
    check(
      c,
      new URL(p.url()).pathname === "/",
      "header Home link returns to /",
    );
    await assertHeaderActive(c, null);
    await p.goto(`${BASE}/about`);
    await p
      .locator("footer")
      .getByRole("link", { name: "Uses", exact: true })
      .click();
    await p.waitForURL(`${BASE}/uses`);
    check(
      c,
      new URL(p.url()).pathname === "/uses",
      "footer 'Uses' link lands on /uses",
    );
  },
  async theme(c) {
    const p = c.page;
    await p.emulateMedia({ colorScheme: "light" });
    await p.goto(`${BASE}/`);
    const isDark = () =>
      p.evaluate(() => document.documentElement.classList.contains("dark"));
    check(
      c,
      !(await isDark()),
      "starts light with a light OS scheme and no saved choice",
    );
    await shot(c, "01-light");
    await p.getByRole("button", { name: "Switch to dark theme" }).click();
    check(
      c,
      await isDark(),
      "clicking 'Switch to dark theme' adds .dark to <html>",
    );
    check(
      c,
      (await p.evaluate(() => localStorage.getItem("theme"))) === "dark",
      "choice saved as localStorage theme=dark",
    );
    await shot(c, "02-dark");
    await p.reload();
    check(c, await isDark(), "dark persists across reload");
    await p.getByRole("button", { name: "Switch to light theme" }).click();
    check(
      c,
      !(await isDark()),
      "clicking 'Switch to light theme' removes .dark",
    );
    await shot(c, "03-back-to-light");
  },
  async "mobile-menu"(c) {
    const p = c.page;
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(`${BASE}/`);
    await p.getByRole("button", { name: "Open menu" }).click();
    const dialog = p.getByRole("dialog");
    check(
      c,
      await dialog.isVisible(),
      "'Open menu' shows the Navigation dialog",
    );
    const links = await dialog.getByRole("link").allInnerTexts();
    check(
      c,
      JSON.stringify(links.map((s) => s.trim())) ===
        JSON.stringify(["About", "Articles", "Projects", "Uses"]),
      `dialog lists About, Articles, Projects, Uses (got ${JSON.stringify(links)})`,
    );
    await shot(c, "01-menu-open");
    await dialog.getByRole("link", { name: "Projects", exact: true }).click();
    await p.waitForURL(`${BASE}/projects`);
    check(
      c,
      (await p.getByRole("dialog").count()) === 0,
      "choosing 'Projects' navigates to /projects and closes the dialog",
    );
    await shot(c, "02-after-projects");
    await p.getByRole("button", { name: "Open menu" }).click();
    await p.keyboard.press("Escape");
    check(
      c,
      (await p.getByRole("dialog").count()) === 0,
      "Escape closes the dialog",
    );
    const focused = await p.evaluate(() =>
      document.activeElement?.getAttribute("aria-label"),
    );
    check(
      c,
      focused === "Open menu",
      `focus returns to 'Open menu' after Escape (got ${focused})`,
    );
    await p.getByRole("button", { name: "Open menu" }).click();
    await p
      .getByRole("dialog")
      .locator("div.rounded-3xl")
      .getByRole("button", { name: "Close menu" })
      .click();
    check(
      c,
      (await p.getByRole("dialog").count()) === 0,
      "'Close menu' closes the dialog",
    );
    await shot(c, "03-after-close-button");
    await p.getByRole("button", { name: "Open menu" }).click();
    await p
      .getByRole("dialog")
      .locator('button[aria-label="Close menu"][tabindex="-1"]')
      .click({ position: { x: 20, y: 800 } });
    check(
      c,
      (await p.getByRole("dialog").count()) === 0,
      "clicking the backdrop closes the dialog",
    );
    await shot(c, "04-after-backdrop");
  },
  async "about-contact"(c) {
    const p = c.page;
    await p.goto(`${BASE}/about`);
    await shot(c, "01-about");
    const mail = p.locator('a[href="mailto:jalo@moster.dev"]');
    check(
      c,
      (await mail.count()) === 1,
      "About shows one mailto link for jalo@moster.dev",
    );
    await mail.click();
    await p
      .getByText("Copied", { exact: true })
      .first()
      .waitFor({ timeout: 3000 })
      .catch(() => {});
    check(
      c,
      (await p.getByText("Copied", { exact: true }).count()) >= 1,
      "clicking the email shows 'Copied'",
    );
    const clip = await p.evaluate(() => navigator.clipboard.readText());
    check(
      c,
      clip === "jalo@moster.dev",
      `clipboard holds jalo@moster.dev (got '${clip}')`,
    );
    check(
      c,
      new URL(p.url()).pathname === "/about",
      "click stays on /about (no mailto navigation)",
    );
    await shot(c, "02-copied");
    for (const [label, href] of [
      ["GitHub", "https://github.com/jlvmoster"],
      ["Instagram", "https://instagram.com/jlvmoster"],
      ["LinkedIn", "https://linkedin.com/in/jlvmoster"],
    ] as const) {
      const link = p
        .locator("main")
        .getByRole("link", { name: new RegExp(`^${label}`) });
      check(
        c,
        (await link.getAttribute("href")) === href,
        `About ${label} contact link targets ${href} (got ${await link.getAttribute("href")})`,
      );
    }
    const cv = await p.request.get(`${BASE}/cv.pdf`);
    check(
      c,
      cv.status() === 200 &&
        (cv.headers()["content-type"] ?? "").includes("pdf"),
      "/cv.pdf is 200 application/pdf",
    );
    await p.goto(`${BASE}/`);
    check(
      c,
      (await p
        .getByRole("link", { name: "Download CV" })
        .getAttribute("href")) === "/cv.pdf",
      "home 'Download CV' links to /cv.pdf",
    );
  },
  async "articles-projects"(c) {
    const p = c.page;
    await p.goto(`${BASE}/articles`);
    await shot(c, "01-articles");
    await p.locator('main a[href="/articles/hello-world"]').first().click();
    await p.waitForURL(`${BASE}/articles/hello-world`);
    await p
      .getByRole("heading", { level: 1, name: "Hello, world" })
      .waitFor({ timeout: 5000 })
      .catch(() => {});
    const h1 = (await p.locator("h1").first().innerText()).trim();
    check(
      c,
      h1 === "Hello, world",
      `article card opens /articles/hello-world with h1 'Hello, world' (got '${h1}')`,
    );
    await shot(c, "02-article");
    await p
      .getByRole("navigation", { name: "More writing" })
      .getByRole("link", { name: "How I built moster.dev" })
      .click();
    await p.waitForURL(`${BASE}/articles/how-i-built-moster-dev`);
    await p
      .getByRole("heading", { level: 1, name: "How I built moster.dev" })
      .waitFor({ timeout: 5000 })
      .catch(() => {});
    const neighborArticle = (await p.locator("h1").first().innerText()).trim();
    check(
      c,
      new URL(p.url()).pathname === "/articles/how-i-built-moster-dev",
      "neighbor nav opens /articles/how-i-built-moster-dev",
    );
    check(
      c,
      neighborArticle === "How I built moster.dev",
      `neighbor article h1 is 'How I built moster.dev' (got '${neighborArticle}')`,
    );
    await shot(c, "03-neighbor-article");
    await p.getByRole("link", { name: "Go back to articles" }).click();
    await p.waitForURL(`${BASE}/articles`);
    check(
      c,
      new URL(p.url()).pathname === "/articles",
      "'Go back to articles' returns to /articles",
    );
    await p.goto(`${BASE}/projects`);
    await p.locator('main a[href="/projects/moster-dev"]').first().click();
    await p.waitForURL(`${BASE}/projects/moster-dev`);
    await p
      .getByRole("heading", { level: 1, name: "moster.dev" })
      .waitFor({ timeout: 5000 })
      .catch(() => {});
    check(
      c,
      new URL(p.url()).pathname === "/projects/moster-dev",
      "project card opens /projects/moster-dev",
    );
    await shot(c, "04-project");
    await p
      .getByRole("navigation", { name: "More projects" })
      .getByRole("link", { name: "LLM Wiki Harness" })
      .click();
    await p.waitForURL(`${BASE}/projects/llm-wiki-harness`);
    await p
      .getByRole("heading", { level: 1, name: "LLM Wiki Harness" })
      .waitFor({ timeout: 5000 })
      .catch(() => {});
    const neighborProject = (await p.locator("h1").first().innerText()).trim();
    check(
      c,
      new URL(p.url()).pathname === "/projects/llm-wiki-harness",
      "neighbor nav opens /projects/llm-wiki-harness",
    );
    check(
      c,
      neighborProject === "LLM Wiki Harness",
      `neighbor project h1 is 'LLM Wiki Harness' (got '${neighborProject}')`,
    );
    await shot(c, "05-neighbor-project");
    await p.getByRole("link", { name: "Back to projects" }).click();
    await p.waitForURL(`${BASE}/projects`);
    check(
      c,
      new URL(p.url()).pathname === "/projects",
      "'Back to projects' returns to /projects",
    );
  },
  async "not-found"(c) {
    const p = c.page;
    const r = await p.goto(`${BASE}/nope-verify`);
    check(
      c,
      r?.status() === 404,
      `unknown path returns HTTP 404 (got ${r?.status()})`,
    );
    check(
      c,
      (await p.locator("h1").first().innerText()).trim() === "Page not found.",
      "unknown path shows 'Page not found.'",
    );
    await shot(c, "01-not-found");
    const a = await p.goto(`${BASE}/articles/does-not-exist`);
    check(
      c,
      a?.status() === 404,
      `unknown article slug returns HTTP 404 (got ${a?.status()})`,
    );
    check(
      c,
      (await p.locator("h1").first().innerText()).trim() ===
        "Article not found.",
      "unknown article shows 'Article not found.'",
    );
    await shot(c, "02-article-not-found");
    const m = await p.request.get(`${BASE}/About`, { maxRedirects: 0 });
    check(
      c,
      m.status() === 308 && (m.headers().location ?? "").endsWith("/about"),
      `/About 308s to /about (got ${m.status()} ${m.headers().location})`,
    );
    await p.getByRole("link", { name: "Back to all articles" }).click();
    await p.waitForURL(`${BASE}/articles`);
    check(
      c,
      new URL(p.url()).pathname === "/articles",
      "'Back to all articles' leaves the article-not-found page for /articles",
    );
  },
  async "github-activity"(c) {
    const p = c.page;
    const heading = p.getByRole("heading", { name: "GitHub activity" });
    const section = p.locator(
      'section[aria-labelledby="github-activity-heading"]',
    );

    const release = await delayContributions(p);
    await p.goto(`${BASE}/`);
    await heading.waitFor({ timeout: 5000 }).catch(() => {});
    check(
      c,
      await heading.isVisible(),
      "loading keeps the GitHub activity heading",
    );
    check(
      c,
      (await section.getAttribute("aria-busy")) === "true",
      "loading sets aria-busy on the GitHub activity section",
    );
    check(
      c,
      (await section.locator("[aria-hidden='true']").count()) > 0,
      "loading skeleton is aria-hidden",
    );
    await shot(c, "01-loading-skeleton");
    release();
    await p
      .getByRole("region", {
        name: "GitHub contribution graph, scroll for earlier weeks",
      })
      .waitFor({ timeout: 5000 })
      .catch(() => {});

    await p.unroute("**/api/contributions");
    const failed = p.waitForResponse((r) =>
      r.url().includes("/api/contributions"),
    );
    await failContributions(p);
    await p.reload();
    await failed;
    await p
      .getByRole("button", { name: "Try again" })
      .waitFor({ timeout: 5000 })
      .catch(() => {});
    check(
      c,
      await heading.isVisible(),
      "a failed /api/contributions request keeps GitHub activity",
    );
    check(
      c,
      ((await p.getByRole("status").textContent()) ?? "").includes(
        "Couldn't load GitHub activity.",
      ),
      "a failed request shows Couldn't load GitHub activity.",
    );
    check(
      c,
      await p.getByRole("button", { name: "Try again" }).isVisible(),
      "a failed request shows the Try again button",
    );
    check(
      c,
      await p
        .getByText("It's my pleasure to invite you into my portfolio.")
        .isVisible(),
      "Home hero stays visible after a failed contributions request",
    );
    check(
      c,
      (await p.getByRole("heading", { name: "Writing" }).count()) === 1 &&
        (await p.getByRole("heading", { name: "Work" }).count()) === 1,
      "Writing and Work stay visible after a failed contributions request",
    );
    await shot(c, "02-failed-retry");

    await p.unroute("**/api/contributions");
    await stubContributions(p);
    await p.reload();
    await heading.waitFor({ timeout: 5000 }).catch(() => {});
    check(c, await heading.isVisible(), "stubbed data shows GitHub activity");
    check(
      c,
      await p
        .locator("p.text-sm.font-semibold", {
          hasText: "contributions in the last year",
        })
        .isVisible(),
      "stubbed data shows the yearly contribution total",
    );
    check(
      c,
      await p.getByRole("link", { name: "@jlvmoster" }).isVisible(),
      "stubbed data shows the @jlvmoster profile link",
    );
    check(
      c,
      (await p
        .getByRole("region", {
          name: "GitHub contribution graph, scroll for earlier weeks",
        })
        .count()) === 1,
      "stubbed data shows the contribution graph",
    );
    await shot(c, "03-stubbed-graph");

    await p.setViewportSize(PORTRAIT);
    await p.reload();
    await heading.waitFor({ timeout: 5000 }).catch(() => {});
    await p
      .getByRole("region", {
        name: "GitHub contribution graph, scroll for earlier weeks",
      })
      .waitFor({ timeout: 5000 })
      .catch(() => {});
    let newest = false;
    let scrollNote = "graph markup missing";
    for (let i = 0; i < 25; i++) {
      try {
        const pos = await graphScroll(p);
        scrollNote = `scrollLeft=${pos.scrollLeft} max=${pos.max}`;
        if (pos.max > 0 && pos.max - pos.scrollLeft <= 1) {
          newest = true;
          break;
        }
      } catch (e) {
        scrollNote = String(e).split("\n")[0] ?? "graph markup missing";
      }
      await Bun.sleep(100);
    }
    check(
      c,
      newest,
      `at phone width the wall scrolls to the newest weeks (${scrollNote})`,
    );
    await shot(c, "04-phone-newest-weeks");

    await p.unroute("**/api/contributions");
    const allowRetrySuccess = await retryContributionsAfterFailure(p);
    await p.reload();
    await p
      .getByRole("button", { name: "Try again" })
      .waitFor({ timeout: 5000 })
      .catch(() => {});
    allowRetrySuccess();
    await p.getByRole("button", { name: "Try again" }).click();
    await p
      .getByRole("region", {
        name: "GitHub contribution graph, scroll for earlier weeks",
      })
      .waitFor({ timeout: 5000 })
      .catch(() => {});
    let retryNewest = false;
    let retryNote = "graph markup missing";
    for (let i = 0; i < 25; i++) {
      try {
        const pos = await graphScroll(p);
        retryNote = `scrollLeft=${pos.scrollLeft} max=${pos.max}`;
        if (pos.max > 0 && pos.max - pos.scrollLeft <= 1) {
          retryNewest = true;
          break;
        }
      } catch (e) {
        retryNote = String(e).split("\n")[0] ?? "graph markup missing";
      }
      await Bun.sleep(100);
    }
    check(
      c,
      retryNewest,
      `after retry at phone width the wall scrolls to the newest weeks (${retryNote})`,
    );
    await shot(c, "05-retry-newest-weeks");
  },
};

async function drive(which: string) {
  const s = loadState();
  bindPort(savedPort(s));
  const names = which === "all" ? Object.keys(features) : [which];
  for (const n of names)
    if (!features[n])
      fail(
        `unknown feature '${n}'. Known: ${Object.keys(features).join(", ")}, all`,
      );
  const browser: Browser = await chromium.launch();
  const summary: Record<string, { pass: number; fail: string[] }> = {};
  let bad = 0;
  for (const name of names) {
    const dir = join(s.evidence, name);
    mkdirSync(dir, { recursive: true });
    const transcript = join(dir, "transcript.txt");
    writeFileSync(
      transcript,
      `feature=${name} run=${s.runId} sha=${s.sha} url=${BASE}\n`,
    );
    const context = await browser.newContext({
      permissions: ["clipboard-read", "clipboard-write"],
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();
    const consoleLog: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error") consoleLog.push(`console.error ${m.text()}`);
    });
    page.on("pageerror", (e) => consoleLog.push(`pageerror ${e.message}`));
    page.on("response", (r) => {
      if (r.status() >= 400) consoleLog.push(`http ${r.status()} ${r.url()}`);
    });
    const c: Ctx = {
      page,
      dir,
      fails: [],
      feature: name,
      log: (t) => {
        console.log(`[${name}] ${t}`);
        appendFileSync(transcript, `${t}\n`);
      },
    };
    try {
      await features[name]?.(c);
    } catch (e) {
      c.log(`FAIL exception ${String(e).split("\n")[0]}`);
      c.fails.push("exception");
    }
    writeFileSync(join(dir, "browser.log"), `${consoleLog.join("\n")}\n`);
    const passes = readFileSync(transcript, "utf8")
      .split("\n")
      .filter((l) => l.startsWith("PASS")).length;
    c.log(
      `RESULT ${c.fails.length ? "FAIL" : "PASS"} (${passes} checks passed, ${c.fails.length} failed)`,
    );
    summary[name] = { pass: passes, fail: c.fails };
    if (c.fails.length) bad++;
    await context.close();
  }
  await browser.close();
  writeFileSync(
    join(s.evidence, `summary-${which}.json`),
    JSON.stringify(summary, null, 2),
  );
  console.log(
    `DRIVE ${bad ? "FAIL" : "PASS"} ${names.length - bad}/${names.length} features passed. Evidence: ${s.evidence}`,
  );
  process.exit(bad ? 1 : 0);
}

async function cleanup() {
  if (!existsSync(STATE)) {
    console.log("CLEANUP nothing to clean (no state)");
    return;
  }
  const s = JSON.parse(readFileSync(STATE, "utf8")) as State;
  bindPort(savedPort(s));
  if (alive(s.pid)) {
    const owner = portOwner();
    if (owner !== null && !ours(s, owner))
      fail(
        `port ${s.port} is owned by pid ${owner}, not our pid ${s.pid}; not killing anything`,
      );
    const tree = descendants(s.pid);
    for (const pid of tree) {
      try {
        process.kill(pid, "SIGTERM");
      } catch {}
    }
    for (let i = 0; i < 30 && tree.some(alive); i++) await Bun.sleep(100);
    for (const pid of tree)
      if (alive(pid)) {
        try {
          process.kill(pid, "SIGKILL");
        } catch {}
      }
    console.log(`CLEANUP signalled our process tree ${tree.join(",")}`);
  }
  rmSync(STATE);
  rmSync(STATE_DIR, { recursive: true, force: true });
  const stillOwned = portOwner();
  console.log(
    `CLEANUP stopped pid=${s.pid}; port ${s.port} ${stillOwned ? `STILL OWNED by ${stillOwned}` : "free"}; evidence kept at ${s.evidence}`,
  );
  if (stillOwned) process.exit(1);
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === "launch") await launch();
else if (cmd === "doctor") await doctor();
else if (cmd === "drive") await drive(arg ?? "all");
else if (cmd === "cleanup") await cleanup();
else {
  console.error(
    "usage: verify.ts launch | doctor | drive <feature|all> | cleanup",
  );
  process.exit(2);
}
