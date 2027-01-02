# moster.dev

Jalo Moster's personal website — a multi-page React SPA deployed to Vercel.

**Status:** v2 redesign complete. Multi-page Spotlight architecture (Home / About / Articles / Projects / Uses), fixed header with scaling avatar, Spotlight-style dark mode toggle, zinc + red palette, typed TSX article content model, and Playwright E2E for dev, built, and production targets. Hosting migrated from Cloudflare Workers + Static Assets to Vercel.

## Stack

- **Runtime / tooling:** [Bun](https://bun.com) — package manager, dev server, HTML bundler, test runner.
- **UI:** React 19, `react-router-dom` v7 for routing, Tailwind v4 (via `bun-plugin-tailwind`) with `@tailwindcss/typography`, system font stacks only.
- **Hosting:** [Vercel](https://vercel.com) static SPA on `moster.dev`. The build writes a per-route HTML shell (home, about, articles, projects, uses, each article, each project, and `404.html`), `sitemap.xml`, and stamps a description, canonical URL, and shared `og-1.png` card into each shell. The 404 shell omits the canonical and `og:url`. `vercel.json` still has five rewrites as a fallback (four SPA routes to `index.html`, plus the unknown-article `article-404.html` 404 rewrite); a file in `dist/` wins.
- **Lint / format:** Biome. **Types:** TypeScript strict mode.
- **Testing:** `bun test` for units, `@playwright/test` for browser E2E.
- **CI/CD:** GitHub Actions runs `check` on every pull request and push to `qa` and `master`. Pull requests into `qa` also run the required `high-risk-path-gate` check (`.github/workflows/high-risk-path-gate.yml`), an owner-approval gate for high-risk paths. The repository owner's review, submitted or dismissed, re-runs failed gate runs in place via `.github/workflows/high-risk-path-gate-rerun.yml`, and a dismissed or changes-requested owner review also re-runs a passing gate run. On `qa`, those workflows run on `pull_request` and `pull_request_review`, which a pull request can edit; that is an accepted residual risk. Compensating controls: `master` enforces owner approval, Code Owners, and last-push approval, and every `qa` pull request receives an independent review before merge. Feature pull requests target `qa`. A release is a `qa` -> `master` pull request; Vercel Git Integration deploys `master`.

No Vite, webpack, esbuild, Next.js, MDX, or third-party UI component libraries — the Bun HTML bundler is the entire build pipeline. `react-router-dom`, `clsx`, and `@tailwindcss/typography` are utilities/plugins and are permitted.

## GitHub contributions

Home can show the last year of GitHub activity for `jlvmoster`. The browser calls same-origin `/api/contributions`. That Vercel Function authenticates as a GitHub App installed on the personal account, queries GitHub's GraphQL API, and returns only daily counts and levels. Private contributions are included as numbers; repository names never leave the function.

The app has no permissions. It exists so the function can read the contribution calendar, including private counts, without a personal token. Set `CONTRIBUTIONS_APP_CLIENT_ID` and `CONTRIBUTIONS_APP_PRIVATE_KEY` in Vercel for Production and Preview. The private key is the PEM GitHub downloads; the function accepts real line breaks or literal `\n`. Both values stay on the server. The key does not expire. To replace it, generate a new private key on the app, update `CONTRIBUTIONS_APP_PRIVATE_KEY`, then delete the old key.

A successful calendar is kept in the regional runtime cache for 1 hour under one fixed key, and the CDN may serve that response for 60 seconds and then a stale copy for up to 60 more seconds while it revalidates. Query strings and request headers do not create a new cache entry. If either variable is missing, the key is invalid, GitHub rejects the app, GitHub is unavailable, or the runtime cache cannot be read back, `/api/contributions` responds 503 and Home keeps the section with a retry message. After a GitHub failure the function pauses further GitHub calls for at least 5 minutes, or longer when GitHub asks, up to 24 hours. Local `bun run dev` and `bun run preview` serve the same route. Set `CONTRIBUTIONS_STUB=1` only when you want local fixture data instead of calling GitHub.

## Quickstart

```bash
bun install
bun run setup:browsers   # installs Playwright's Chromium (once per machine)
bun run dev              # http://localhost:3000 with HMR
```

## Scripts

| Command                       | What it does                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun run dev`                 | Local dev server with HMR (`scripts/dev.ts` → `Bun.serve`).                                                                                                                                                                                                                                                                                                |
| `bun run build`               | Bundles `src/index.html` to `dist/` and copies `public/` over (`scripts/build.ts`), including `404.html` and `article-404.html`.                                                                                                                                                                                                                           |
| `bun run preview`             | Serves built `dist/` locally (`scripts/preview.ts`): trailing-slash 308s, mixed-case canonical routes 308 to the lowercase slashless URL, `/index.html` redirects, five rewrites (SPA routes to `index.html` plus unknown-article `article-404.html` 404s), per-slug article and project HTML, article-not-found 404s, and `404.html` for everything else. |
| `bun run check`               | `biome check && tsc --noEmit`.                                                                                                                                                                                                                                                                                                                             |
| `bun test`                    | Unit / integration tests.                                                                                                                                                                                                                                                                                                                                  |
| `bun run test:e2e`            | Browser E2E against the Bun dev server.                                                                                                                                                                                                                                                                                                                    |
| `bun run test:e2e:built`      | Browser E2E against a freshly built `dist/` served by `bun run preview`.                                                                                                                                                                                                                                                                                   |
| `bun run test:e2e:production` | Browser E2E against `PRODUCTION_URL` or `https://moster.dev`. Set `VERCEL_SHARE_URL` to a Vercel share link to run against an SSO-protected preview.                                                                                                                                                                                                       |
| `bun run setup:browsers`      | `playwright install chromium`.                                                                                                                                                                                                                                                                                                                             |

## Routes

| Path                 | What                                                                                                                                                                 |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                  | Hero (verbatim "my pleasure" copy, three socials, and mailto), GitHub contribution graph, up to 4 most-recent articles, Resume timeline + Download CV.               |
| `/api/contributions` | Last-year contribution calendar for `jlvmoster`. Needs the GitHub App variables. Without either, the function returns 503 and Home keeps the section with Try again. |
| `/about`             | Portrait + multi-paragraph bio + social column with mailto.                                                                                                          |
| `/articles`          | Reverse-chronological list of typed TSX article modules.                                                                                                             |
| `/articles/:slug`    | Individual article rendered via `ArticleLayout` + `<Prose>` (back-arrow navigates to `/articles`).                                                                   |
| `/projects`          | Grid of project cards. Each card links to that project's case study.                                                                                                 |
| `/projects/:slug`    | Case study from typed project content. "Back to projects" is always shown; previous/next render only when another project exists. Unknown slugs use the site 404.    |
| `/uses`              | Section-based list of hardware, AI tools (including the LLM Wiki Harness), skills & plugins, and the Barista's counter.                                              |
| `*`                  | Minimal NotFoundPage.                                                                                                                                                |

Hard-refresh on a known route returns 200 from Vercel. `/`, `/about`, `/articles`, `/projects`, `/uses`, a known `/articles/<slug>`, and a known `/projects/<slug>` are files under `dist/`. `vercel.json` redirects `/index.html` and `*/index.html` to the slashless URL, and rewrites are a fallback when no file matches. Mixed-case canonical routes such as `/About` or `/Articles/hello-world` 308 to the lowercase slashless URL. An unknown article slug returns HTTP 404 with the article-not-found shell. Any other unknown path, including an unknown project slug, returns HTTP 404 with the site 404 shell. An unknown article slug still renders the article-not-found page. An unknown project slug renders NotFoundPage.

## Project layout

```
src/
  index.html              # bundler entry; anti-flicker theme script in <head>
  main.tsx                # React root + BrowserRouter wrap
  App.tsx                 # LayoutShell + Routes table
  pages/                  # HomePage, AboutPage, ArticlesPage, ArticlePage, ProjectsPage, ProjectPage, UsesPage, NotFoundPage
  components/             # LayoutShell, Header, Footer, Container, Card, SimpleLayout, Section, Prose,
                          # Avatar, ThemeToggle, MobileNavigation, ArticleLayout, NeighborNav (shared by the article and project pages), SocialLink, DocumentMeta, icons
  components/home/        # Resume, ArticleCard, GitHubActivity
  content/articles/       # index.ts (loader + types) + <slug>.tsx (typed TSX modules; no MDX)
  content/                # adjacent.ts, projects.ts (list + case studies), uses.ts, resume.ts, nav.ts
  lib/                    # clsx.ts, formatDate.ts, useTheme.ts, siteMeta.ts,
                          # careerYears.ts, atlantaTime.ts, copyEmail.ts, slugify.ts,
                          # canonicalPath.ts, contributions.ts
  styles/globals.css      # Tailwind v4 + @plugin typography + zinc/red tokens + class-based dark
api/
  contributions.ts        # Vercel Function: last-year GitHub contribution calendar
scripts/
  dev.ts                  # Bun.serve dev loop with HMR + SPA fallback; stamps meta per route (unknown paths stay 200); serves /api/contributions
  build.ts                # Bun.build + public/ copy + dist/404.html + per-slug shells
  preview.ts              # Bun.serve of dist/: known routes 200, mixed-case canonical routes 308, other paths 404; serves /api/contributions
  contributions-route.ts  # shared /api/contributions handler for bun run dev and bun run preview
  contributions-stub.ts   # fixture calendar used when CONTRIBUTIONS_STUB=1
middleware.ts             # Routing Middleware: mixed-case canonical routes 308 to lowercase
tests/
  smoke.test.ts           # bun test — renders App in MemoryRouter, asserts hero copy + socials
  csp.test.ts             # bun test — vercel.json script-src hash matches the inline theme script
  nav.test.ts             # bun test — nav underline and current-page state
  vercel-rewrites.test.ts # bun test — vercel.json rewrites only the registered client routes
  contributions-api.test.ts # bun test — /api/contributions handler, cache, and GitHub App auth
  client-bundle-secrets.test.ts # bun test — built client output omits App secrets
  e2e/site.e2e.ts         # Playwright against bun run dev
  e2e/built.e2e.ts        # Playwright against bun run preview
  e2e/axe.e2e.ts          # Playwright axe WCAG 2 A/AA scans against bun run preview
  e2e/production.e2e.ts   # Playwright against moster.dev / PRODUCTION_URL
  e2e/mobile-menu-stack.ts    # shared Playwright helper for mobile-menu stacking
  e2e/theme-color.ts          # shared Playwright helper for theme-color meta
  e2e/canonical-redirects.ts  # shared Playwright helper for mixed-case 308s
  e2e/github-activity.ts      # shared Playwright helper for the Home GitHub activity graph
  e2e/vercel-share.setup.ts   # Playwright globalSetup for VERCEL_SHARE_URL
public/
  favicon.ico, robots.txt
  cv.pdf                  # referenced by Resume's "Download CV" button
  og-1.png                # default social preview image
  images/avatar.jpg       # Header avatar
  images/portrait.jpg     # About-page portrait
  images/logos/           # Resume + Projects company logos
vercel.json               # Vercel static SPA config (rewrites + headers)
```

## Theming

The Header toggle switches between the resolved light and dark themes and persists the choice in `localStorage["theme"]`. First load defaults to `system`, so the OS preference is honored until the user chooses light or dark. An inline anti-flicker script in `src/index.html` runs synchronously before React mounts, so the right theme class lands on `<html>` before first paint — no FOUC.

Design tokens are exposed as CSS variables in `src/styles/globals.css`: `--bg`, `--fg`, `--accent`, `--panel`, `--ring`, `--font-sans`, `--font-mono`. Values map to a zinc base with a Chick-fil-A red accent (`#e51636` / `#ff4f5e`). The `@theme` block exposes each `--color-*` token as a Tailwind utility (`bg-bg`, `text-fg`, `text-accent`, etc.) so the toggle is a single `html.dark` class swap, and sets `--font-mono` to the system mono stack so the `font-mono` utility matches `code` / `pre`. `--font-sans` is a `:root` variable, not exposed through `@theme`. Typography uses system font stacks only.

## Testing

- **Unit:** `bun test`. Specs live next to source or under `tests/`. They cover the App smoke render (verbatim hero, socials, mailto), the CSP hash, nav, `vercel.json` rewrites, the `/api/contributions` handler (cache, GitHub App auth, date checks), the client-bundle secret scan, article and project loaders, and lib helpers.
- **Dev E2E:** `bun run test:e2e` runs `tests/e2e/site.e2e.ts` against `bun run dev`. It covers routes, titles, hero copy, socials, About, theme, mobile menu, SPA navigation, and the Home GitHub activity wall with stubbed `/api/contributions` (loaded graph, failure, retry, hang, malformed payload, month labels, keyboard, rotation). Unknown paths stay HTTP 200 on the dev server.
- **Built E2E:** `bun run test:e2e:built` builds `dist/`, serves it with `bun run preview`, and runs `tests/e2e/built.e2e.ts` plus `tests/e2e/axe.e2e.ts`. It checks known routes return 200, unknown paths return 404, sitemap and social meta, mixed-case 308s, `/cv.pdf`, the real `/api/contributions` route (200 or 503, no secrets), the GitHub activity wall matrix including failure and retry states, and axe WCAG 2 A/AA scans of `/`, `/uses`, `/articles/hello-world`, and `/projects` in light and dark. `scripts/preview.ts` applies rewrites, directory indexes, and the 404 status; it does not send security headers. Against a deployment: `E2E_BASE_URL=https://<host> bun run test:e2e:built`. A `*.vercel.app` preview sits behind Deployment Protection.
- **Production E2E:** `bun run test:e2e:production` runs `tests/e2e/production.e2e.ts` against `PRODUCTION_URL` or `https://moster.dev`. It covers the HTTPS shell, known routes, article and project slugs, hero copy, socials, mobile menu, mixed-case 308s, `vercel.json` security headers, one `/api/contributions` request (HTTP 200 and a well-formed calendar), and one Home load that the GitHub activity graph rendered with day cells and month labels. GitHub Actions CI does not run this suite. Deployment Protection sends `*.vercel.app` preview URLs to a login page. Set `VERCEL_SHARE_URL` to a share link and Playwright opens it once, saves the `_vercel_jwt` cookie under gitignored `playwright/.auth/`, and reuses that state. The token is not logged. Leave the variable unset and the command behaves as before.
- A fresh machine can recreate the full test environment with `bun install && bun run setup:browsers`.

## Deployment

Two systems, one job each:

- **GitHub Actions** runs the `check` job on every pull request and push to `qa` and `master`: `bun install --frozen-lockfile`, `setup:browsers`, `check`, `bun test`, `bunx playwright test`, `bun run test:e2e:built`. The built Playwright config runs `bun run build && bun run preview`, so a broken build still fails the job. Feature pull requests target `qa`. Pull requests into `qa` also run `.github/workflows/high-risk-path-gate.yml`, a required owner-approval gate: if the PR touches high-risk paths (`.github/workflows/`, CODEOWNERS, `auth/`, `security/`, `migrations/`, `drizzle/`, `.env`, `vercel.json`, or `middleware.ts`, except `.env.example` and `.env.sample`), including a rename of those paths, the repository owner must approve the current head SHA. The repository owner's review, submitted or dismissed, re-runs failed gate runs in place via `.github/workflows/high-risk-path-gate-rerun.yml`, and a dismissed or changes-requested owner review also re-runs a passing gate run. On `qa`, those workflows run on `pull_request` and `pull_request_review`, which a pull request can edit; that is an accepted residual risk. Compensating controls: `master` enforces owner approval, Code Owners, and last-push approval, and every `qa` pull request receives an independent review before merge. It never deploys.
- **Vercel Git Integration** deploys. Push to `master` → production; push to a PR branch → preview. Vercel builds from the repo root so the committed `vercel.json` (five rewrites, including the unknown-article `article-404.html` 404 rewrite, plus security headers) applies.

GitHub branch protection should require `check` before a pull request merges. Pull requests into `qa` must also pass the required `high-risk-path-gate` check. Vercel does not read that ruleset: add the `check` workflow under the project's Deployment Checks or a push to the production branch promotes while CI is still running. Confirm the Production Branch is `master`. No deploy credentials exist in the repo or in Actions secrets — the Vercel GitHub App authenticates. Break-glass is `bunx vercel --prod` from a `vercel link`-ed checkout.

## Docs

- [`CLAUDE.md`](./CLAUDE.md) — conventions and hard rules for agent-driven work in this repo.

## Growth path

Designed-in but not built: `/api/contact` as a Vercel Function, `/api/og` image generation, RSS feed at `/feed.xml`, and edge data via Vercel KV/Blob.
