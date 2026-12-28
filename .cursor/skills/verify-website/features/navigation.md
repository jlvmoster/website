# Navigation

Navigation lets a visitor move between the home page, About, Articles, Projects, and Uses from the header on desktop, return home through the avatar link, and use the same links in the footer.

## Sub-features

- `nav-header` opens About, Articles, Projects, and Uses from the header links.
- `nav-home` returns to `/` through the header avatar link named `Home`.
- `nav-footer` opens a top-level page from the footer links.
- `nav-active` marks the current page link with `aria-current="page"` and the accent color.

## How to get to it (user POV)

- Choose `About`, `Articles`, `Projects`, or `Uses` in the header at desktop width.
- Choose the avatar at the left of the header to go home.
- Scroll to the footer and choose a page link there.
- At phone width, use the mobile menu instead (see [Mobile menu](./mobile-menu.md)).

## Driving it with verify-website

Preconditions:

- `doctor` reports `DOCTOR OK` at the launched `http://127.0.0.1:<port>` URL.
- Viewport is 1280x800 so the desktop header links are visible.

- **Home loads.** Open `/`. Run `bun .cursor/skills/verify-website/scripts/verify.ts drive navigation`. The `h1` reads `Jalo Moster`.
- **Header About.** Choose `About` in the header. The URL becomes `/about` and the `h1` reads `I'm Jalo Moster. I build data systems.`. The header `About` link has `aria-current="page"` and a color distinct from the inactive header links.
- **Header Articles.** Choose `Articles`. The URL becomes `/articles` and the `h1` reads `Notes on data systems, tooling, and the occasional latte.`. The header `Articles` link is the active one.
- **Header Projects.** Choose `Projects`. The URL becomes `/projects` and the `h1` reads `Things I've built — and a few that are still in flight.`. The header `Projects` link is the active one.
- **Header Uses.** Choose `Uses`. The URL becomes `/uses` and the `h1` reads `The hardware, software, and small luxuries I use to do my job.`. The header `Uses` link is the active one.
- **Home link.** Choose the `Home` avatar link. The URL becomes `/`. No top-level header link is marked current.
- **Footer link.** Open `/about` and choose `Uses` in the footer. The URL becomes `/uses`.
- **Proof.** The run writes `navigation/01-home.png`, `navigation/02-nav-<page>.png`, matching `.aria.txt` files, and `navigation/transcript.txt`.

## Gotchas

- After a client-side navigation the URL changes before the new page renders. Wait for the destination heading, not only the URL, or the previous page's `h1` is read.
- The home `h1` is `Jalo Moster`; the About `h1` starts with `I'm Jalo Moster.`. Match the full heading.
- Active styling comes from `NavLink` in `src/components/Header.tsx`: `aria-current="page"` plus `text-accent`. Compare computed color against an inactive sibling, not a hard-coded hex, so light and dark both pass.
