# Not found and canonical redirects

A visitor who opens an unknown path sees the site's not-found page with HTTP 404, an unknown article slug shows the article-not-found page with HTTP 404, and mixed-case canonical routes redirect to the lowercase URL.

## Sub-features

- `nf-unknown` returns 404 and `Page not found.` for an unknown path.
- `nf-article` returns 404 and `Article not found.` for an unknown article slug.
- `nf-article-back` leaves the article-not-found page through `Back to all articles`.
- `nf-case` 308-redirects `/About` to `/about`.

## How to get to it (user POV)

- Type or follow a broken link such as `/nope-verify` or `/articles/does-not-exist`.
- Follow a link that capitalizes a route, such as `/About`.

## Driving it with verify-website

Preconditions:

- `doctor` reports `DOCTOR OK`.
- The target is the preview server, not the dev server. The dev server returns 200 with the SPA shell for unknown paths.

- **Unknown path.** Open `/nope-verify`. Run `bun .cursor/skills/verify-website/scripts/verify.ts drive not-found`. The status is 404 and the `h1` reads `Page not found.`.
- **Unknown article.** Open `/articles/does-not-exist`. The status is 404 and the `h1` reads `Article not found.`.
- **Back to all articles.** Choose `Back to all articles`. The URL becomes `/articles`.
- **Mixed case.** Request `/About` without following redirects. The status is 308 and `Location` ends in `/about`.
- **Proof.** `not-found/01-not-found.png` and `not-found/02-article-not-found.png` with ARIA snapshots, plus `not-found/transcript.txt`.

## Gotchas

- The article-not-found page has `Back to all articles`, not `Return home`. Waiting for the wrong link costs the full locator timeout.
- The browser logs a 404 for the document itself on these pages. That is the expected result.
