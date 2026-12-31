# moster.dev verification map

This directory is the maintained source for verifying the user-facing behavior of the moster.dev website (`jlvmoster/website`). Read this index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- Launch the built site with `bun .cursor/skills/verify-website/scripts/verify.ts launch`. It listens on `VERIFY_PORT` when set, otherwise `4317`, at `http://127.0.0.1:<port>`.
- Run `bun .cursor/skills/verify-website/scripts/verify.ts doctor` and require `DOCTOR OK` with the expected PID, saved port, and SHA.
- Never drive an instance that this verification run did not start. Ports 3000 (dev) and 4173 (default preview) may belong to someone else.

## Driving conventions

- Start every recipe from a fresh page load unless its preconditions say otherwise.
- Prefer ARIA roles and accessible names over CSS selectors. The About email link is the exception: it has no accessible name beyond the address, so the recipe uses `a[href="mailto:jalo@moster.dev"]`.
- Treat every command as literal.
- Run browser actions through `bun .cursor/skills/verify-website/scripts/verify.ts drive <feature>`.
- Do not remove proof artifacts during cleanup.

## Proof and skip reporting

- Capture the user action and the resulting state, not only the final screen.
- UI proof includes an ARIA snapshot and a full-page screenshot.
- HTTP proof includes the path, status code, and redirect location.
- Side-effect proof reads the stored value back: clipboard text, `localStorage.theme`.
- Report an unreachable path with the attempted command and the unmet precondition.
- Do not report a skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior. It then uses exactly four H2 sections in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with verify-website`, and `Gotchas`.

## Features

- [Navigation](./navigation.md) covers the header links, the Home avatar link, footer links across all top-level routes, and the active header link.
- [Theme toggle](./theme.md) covers switching to dark and back, persistence across reload, and the saved choice.
- [Mobile menu](./mobile-menu.md) covers opening the menu at a phone width, navigating from it, closing it with Escape, the Close menu button, and the backdrop.
- [About contact and CV](./about-contact.md) covers copying the email address on About, the GitHub, Instagram, and LinkedIn contact links, and the CV download.
- [Articles and projects](./articles-projects.md) covers opening an article and a project case study from their lists, going back, and moving between neighbors.
- [Not found and canonical redirects](./not-found.md) covers unknown paths, unknown article slugs, and mixed-case redirects.
- [GitHub activity](./github-activity.md) covers the Home contribution graph, the loading skeleton, the retry message, and sideways scrolling on a phone.
