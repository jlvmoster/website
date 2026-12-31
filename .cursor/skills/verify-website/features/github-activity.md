# GitHub activity

Home shows the last year of GitHub contributions under the intro when `/api/contributions` returns valid data. While that request is in flight the section keeps its heading and shows a same-size skeleton. When the request fails or does not finish within 15 seconds, the section stays and shows `Couldn't load GitHub activity.` with a `Try again` button.

## Sub-features

- `github-ready` renders the graph, total, and profile link from a successful response.
- `github-loading` keeps the heading and profile link, marks the section `aria-busy`, and shows an `aria-hidden` skeleton the same size as the wall.
- `github-error` keeps the heading and shows `Couldn't load GitHub activity.` with `Try again` when the request fails, the payload is malformed, or the request hangs past 15 seconds.
- `github-retry` starts a new request from `Try again` and, after success, shows the wall scrolled to the newest weeks.
- `github-mobile` keeps weekday labels fixed and scrolls earlier weeks inside the card.

## How to get to it (user POV)

- Open `/` and look below the intro and social icons.

## Driving it with verify-website

Preconditions:

- `doctor` reports `DOCTOR OK`.
- Local preview has no GitHub App credentials, so `/api/contributions` returns 503 unless the browser stubs the route.

- **Loading.** Intercept `/api/contributions` and delay a valid response. Run `bun .cursor/skills/verify-website/scripts/verify.ts drive github-activity`. `GitHub activity` stays visible, the section is `aria-busy`, and the skeleton is `aria-hidden`.
- **Failed data.** Open `/`. The GitHub activity heading stays, `Couldn't load GitHub activity.` and `Try again` are visible, and the hero, Writing, and Work remain visible.
- **Hung request.** Intercept `/api/contributions` and never respond, or send headers and never finish the body. After 15 seconds the same retry message appears and Writing stays where the loading skeleton left it.
- **Slow success.** Delay a valid `/api/contributions` response by less than 15 seconds. `GitHub activity` still appears.
- **Stubbed graph.** Fulfill `/api/contributions` with a valid `{ total, days }` payload and reload. `GitHub activity`, the yearly total, and `@jlvmoster` are visible.
- **Phone scroll.** At 390x844, stubbed data still shows the graph, and the wall is scrolled to the newest weeks.
- **Retry.** Fail the first request, press `Try again`, fulfill the second request, and confirm the wall is scrolled to the newest weeks at phone width.
- **Proof.** The run writes `github-activity/01-loading-skeleton.png`, `github-activity/02-failed-retry.png`, `github-activity/03-stubbed-graph.png`, `github-activity/04-phone-newest-weeks.png`, `github-activity/05-retry-newest-weeks.png`, matching `.aria.txt` files, and `github-activity/transcript.txt`.

## Gotchas

- The section is client-fetched. Wait for the heading, the retry button, or the graph, depending on the state.
- Phone layout scrolls the weeks, not the page.
