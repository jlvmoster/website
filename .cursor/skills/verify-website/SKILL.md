---
name: verify-website
description: Launch the built moster.dev site (jlvmoster/website) on an isolated preview port, drive mapped user features in a real Chromium browser, and save screenshot, ARIA, and transcript evidence. Use before reporting any UI, routing, theme, or content change as done, and whenever a change needs proof beyond `bun run check`, `bun test`, and the Playwright suites.
---

# Verify website (moster.dev)

The primary surface is the public website: a React 19 + react-router SPA built by Bun and served statically. This skill drives the **built artifact** through `scripts/preview.ts`, which applies the `vercel.json` redirects, rewrites, trailing-slash rule, mixed-case 308s, and the 404 status. The dev server (`bun run dev`, port 3000) serves the SPA shell with status 200 for unknown paths, so it is the wrong target for status-code proof.

All commands run from the repo root. The helper is `.cursor/skills/verify-website/scripts/verify.ts`.

Prerequisites: `bun install --frozen-lockfile` and, once per machine, `bun run setup:browsers`. The helper imports `playwright` from the repo's own `node_modules`.

## Launch

```bash
bun .cursor/skills/verify-website/scripts/verify.ts launch
```

- Runs `bun run build`, then starts `bun ./scripts/preview.ts` on `VERIFY_PORT` when set, otherwise port `4317`, in the background.
- Records the spawned PID, chosen port, `git rev-parse HEAD`, and run id in `test-results/verify-website/.run/state.json`.
- Waits until `GET http://127.0.0.1:<port>/` returns 200 on that saved port, then prints `LAUNCHED pid=... url=... sha=...` and `EVIDENCE <dir>`.
- Refuses to start if a recorded instance is still alive, or if the chosen port is owned by a process this run did not start. Pick another `VERIFY_PORT` in that case; never stop someone else's server.
- No database, auth, or seed data. The site is static content from `src/content/`.

## Doctor

```bash
bun .cursor/skills/verify-website/scripts/verify.ts doctor
```

Read-only. Passes only when the recorded PID is alive, the saved port from state (falling back to `VERIFY_PORT` or `4317`) is owned by that PID or one of its children (`bun` on some machines is a shell wrapper that starts `bun.exe` as a child), HEAD still equals the launched SHA, `/`, `/about`, and `/articles/hello-world` return 200, `/nope-verify` returns 404, and `/About` returns 308. Uncommitted changes under `src/`, `api/`, `scripts/`, or `vercel.json` are printed as a note, not a failure, because the build under test includes them. Relaunch after editing source so the build is fresh.

## Drive

```bash
bun .cursor/skills/verify-website/scripts/verify.ts drive all
bun .cursor/skills/verify-website/scripts/verify.ts drive about-contact
```

Features: `navigation`, `theme`, `mobile-menu`, `about-contact`, `articles-projects`, `not-found`, `github-activity`. Read `features/README.md` first, then the feature file for the behavior you changed. Each feature runs in a fresh browser context with a 1280x800 viewport (`mobile-menu` uses 390x844; `github-activity` switches to 390x844 for the phone scroll check). Exit code is 1 if any check fails.

Stable handles used by the recipes:

- Header links `About`, `Articles`, `Projects`, `Uses`, and the avatar link named `Home`. The active header link has `aria-current="page"` and accent color distinct from the inactive links.
- Theme button named `Switch to dark theme` / `Switch to light theme`; dark mode is the `dark` class on `<html>`, persisted as `localStorage.theme`.
- Mobile menu button `Open menu`, dialog with heading `Navigation`, buttons `Close menu` (the panel X and the backdrop).
- About email link `a[href="mailto:jalo@moster.dev"]`, which copies the address and shows `Copied`.
- About contact links `GitHub`, `Instagram`, and `LinkedIn` with their external profile URLs.
- Article back link `Go back to articles`; project back link `Back to projects`; article-not-found link `Back to all articles`. Neighbor nav headings `More writing` and `More projects`.
- Home link `Download CV` to `/cv.pdf`.
- Home heading `GitHub activity`, yearly total `contributions in the last year`, profile link `@jlvmoster`, and region `GitHub contribution graph, scroll for earlier weeks`. A failed `/api/contributions` request keeps that section and shows `Couldn't load GitHub activity.` with a `Try again` button.

Routes: `/`, `/about`, `/articles`, `/articles/:slug` (`building-a-trustworthy-llm-wiki`, `how-i-built-moster-dev`, `hello-world`), `/projects`, `/projects/:slug` (`moster-dev`, `llm-wiki-harness`), `/uses`.

## Evidence

Each launch creates `test-results/verify-website/<run-id>/`. That folder is gitignored through `test-results`, so evidence never shows up in `git status` or fails `biome check`. Do not put evidence under `.cursor/`: Biome formats JSON there and `bun run check` fails on it.

Per feature, the run writes:

- `transcript.txt`: run id, SHA, URL, and one `PASS`/`FAIL` line per check, ending in `RESULT`.
- `NN-<step>.png` full-page screenshots and `NN-<step>.aria.txt` ARIA snapshots of the action and the resulting state.
- `browser.log`: console errors and HTTP responses >= 400 seen by the page.

`summary-<feature|all>.json` and `server.log` sit at the run root.

Proof standards:

- Drive the real user path (click the link or button a visitor would use). Do not set `localStorage` or call app internals to reach a state.
- Capture the state before and after the action, not only the final screen.
- Check side effects the page does not show: the clipboard contents after copying the email, `localStorage.theme` after toggling, HTTP status codes for 404 and 308.
- Every page logs two 404s for `/_vercel/speed-insights/script.js` and `/_vercel/insights/script.js`. Those scripts exist only on Vercel, so they are expected locally and are not failures.
- A feature that could not be driven is reported with the attempted command and the unmet precondition. It is not reported as verified through another path.

## Cleanup

```bash
bun .cursor/skills/verify-website/scripts/verify.ts cleanup
```

Stops only the recorded PID and its child processes (SIGTERM, then SIGKILL if still alive), refuses if the port is owned by something outside that tree, removes `test-results/verify-website/.run/`, and confirms the port is free. It never kills by process name and never deletes `test-results/verify-website/`. Run cleanup after every failed attempt too, so no preview server is left behind.

## Helpers

`.cursor/skills/verify-website/scripts/verify.ts` is the only helper. It is executable and runs with `bun`. Subcommands: `launch`, `doctor`, `drive <feature|all>`, `cleanup`.

Full proof in one go:

```bash
V=.cursor/skills/verify-website/scripts/verify.ts
bun $V launch && bun $V doctor && bun $V drive all; bun $V cleanup
```

## Relationship to existing checks

`bun run check`, `bun test`, `bun run test:e2e` (dev-server suite, including the About email-copy flow), and `bun run test:e2e:built` (built-artifact suite) stay the gate. This skill adds a per-change, evidence-producing drive of the mapped features, including header active state, mobile-menu close paths, About contact links, and neighbor navigation. Production-only checks (security headers) remain with `bun run test:e2e:production`.
