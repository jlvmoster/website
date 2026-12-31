# GitHub activity

Home shows the last year of GitHub contributions under the intro when `/api/contributions` returns valid data, and hides that section when the request fails or does not finish within 15 seconds.

## Sub-features

- `github-ready` renders the graph, total, and profile link from a successful response.
- `github-hidden` leaves Home usable when the request fails, the payload is malformed, or the request hangs past 15 seconds.
- `github-mobile` keeps weekday labels fixed and scrolls earlier weeks inside the card.

## How to get to it (user POV)

- Open `/` and look below the intro and social icons.

## Driving it with verify-website

Preconditions:

- `doctor` reports `DOCTOR OK`.
- Local preview has no GitHub App credentials, so `/api/contributions` returns 503 unless the browser stubs the route.

- **Failed data.** Open `/`. The GitHub activity heading is absent. The hero, Writing, and Work remain visible.
- **Hung request.** Intercept `/api/contributions` and never respond, or send headers and never finish the body. After 15 seconds the GitHub activity heading stays absent and Writing sits where a failed request leaves it, with no blank gap.
- **Slow success.** Delay a valid `/api/contributions` response by less than 15 seconds. `GitHub activity` still appears.
- **Stubbed graph.** Fulfill `/api/contributions` with a valid `{ total, days }` payload and reload. `GitHub activity`, the yearly total, and `@jlvmoster` are visible.
- **Proof.** Capture Home at desktop and phone widths in light and dark, plus the failed-data state.

## Gotchas

- The section is client-fetched. Wait for the heading or confirm it stayed absent after the request finishes or the 15-second limit.
- Phone layout scrolls the weeks, not the page.
