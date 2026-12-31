# Updates — Home GitHub activity (2026-12-31)

The home page now shows the last year of GitHub activity, and the graph stays usable on a phone.

## New

- **GitHub activity on Home.** The home page shows the last year of GitHub contributions under the introduction: a yearly total, a day-by-day graph, and a link to the GitHub profile. While that data loads, a skeleton holds the same space as the graph. If the data cannot be loaded, the section stays and offers Try again.

## Improvements

- **Phone layout for the graph.** On a narrow screen, weekday labels stay in place and earlier weeks scroll inside the card. Month names stay fully visible or stay hidden instead of being cut off. The page around the graph does not shift when the data arrives.
- **Rotation keeps your place.** Turning a phone sideways and back keeps the graph on the newest weeks, or on the earlier weeks you had scrolled to.

## Fixes

- **A stuck request no longer leaves a gap.** If the contribution data never arrives, the home page keeps that section after a short wait and offers Try again, so Writing stays in its usual place.

---

# Updates — Article dates (2026-12-28)

On the Articles page, dates stay on one line and keep a clear gap from the titles.

## Fixes

- **Article dates stay clear of titles.** A long date on the Articles list stays on one line, and every title starts at the same left edge with space between the date and the title.

---

# Updates — Reduced motion and About golf (2026-12-26)

The home header stays still when reduced motion is on, and the About page now talks about golf.

## Improvements

- **A still header when motion is reduced.** If you have reduced motion turned on, the large home photo stays in place and scrolls with the page, and the top bar stays visible.
- **Golf on the About page.** The About page lists golf among the hobbies and adds a short note on starting from the ground up, indoor practice, and the clubs in the bag.

---

# Updates — Home avatar scroll (2026-12-25)

The large photo on the home page now follows a phone scroll smoothly as it shrinks into the top bar.

## Fixes

- **Home photo stays with the page.** On a phone, scrolling the home page shrinks the large photo into the top bar and keeps it moving with the page instead of jumping.

---

# Updates — Wiki, addresses, and missing articles (2026-12-19)

A new article and project write-up, cleaner page addresses, and a missing article that reports itself as missing.

## New

- **Building a trustworthy LLM Wiki.** A new article on keeping agent-written notes auditable: separate layers, separate roles, local search, and a human gate before anything learned from a session is kept.
- **LLM Wiki Harness.** The Projects page now includes that knowledge base, with a case study and a matching entry on the Uses page.

## Improvements

- **Lowercase addresses.** A page address typed with capital letters, such as `/About`, now opens the lowercase page. Any query on the link is kept.

## Fixes

- **Addresses that end in `index.html`.** Opening `/index.html`, or a page address that ends that way, now lands on the matching page without that suffix.
- **Missing articles.** An article address that does not exist still shows Article not found, and that visit now reports that the page is missing.
- **Monospace labels stay put.** The small labels keep the same letter spacing in light and dark, so the Uses categories and the Menu button no longer shift when the theme changes.

---

# Updates — Anchors and the mobile menu (2026-12-18)

Same-page section links scroll smoothly, Uses headings sit below the top bar, and the mobile menu puts keyboard focus back where it belongs.

## Improvements

- **Smooth in-page links.** Clicking a section on the page you are already on glides to that section instead of jumping.

## Fixes

- **Uses headings clear the top bar.** Jumping to a category on the Uses page leaves the heading visible below the header.
- **Mobile menu keyboard focus.** Closing the menu with the keyboard returns focus to a visible control. Choosing a page from the menu moves focus into the page.

---

# Updates — Resume dates (2026-12-01)

On a phone, the dates in the home-page work history stay on one line.

## Fixes

- **Resume dates stay on one line.** A long role title wraps, and the dates beside it stay together instead of dropping onto their own line.

---

# Updates — Career length (2026-12-01)

The About page keeps its years of experience current.

## Improvements

- **Experience that moves with the calendar.** The About page counts from 2019. It reads "over 7 years" until the tenth year, then "10+ years", "15+ years", and so on. The About link preview uses the same phrase.

---

# Updates — Articles, case studies, and the footer (2026-12-01)

A new article, a project write-up, a local clock, and richer link previews.

## New

- **Atlanta clock.** The footer shows the time in Atlanta as hours and minutes, Eastern Time, and keeps it current through the day.
- **How I built moster.dev.** A new article on why the site exists and how it is put together.
- **Project write-ups.** A project card opens a case study. The first one is this site, with a way back to the project list. An unknown project still shows the not-found page.
- **Copy the About email.** Clicking the address copies it and shows Copied for a moment. If the copy cannot be made, that same control opens a mail app.

## Improvements

- **Monospace labels.** Dates, the header navigation chip, and the small tags use a monospaced face with even number widths. Titles and paragraphs stay as they were.
- **Link previews.** Sharing a page includes its title, a short description, and a preview image.
- **A list for search engines.** Search engines get a current list of the pages, articles, and project write-ups.

## Fixes

- **One description per page.** Each page keeps a single description, so a shared link and a search result describe that page once.
- **Missing pages stay missing.** Sharing a page that does not exist no longer presents the homepage address in the preview.

---

# Updates — v2.1.0 (2026-05-19)

A round of Lighthouse-driven polish: faster paints, accessible contrast, per-page browser metadata, and tighter security defaults.

## Improvements

- **Per-page browser metadata.** Each page now sets its own tab title and description, so browser tabs, bookmarks, and search results show the right page instead of a generic site title.
- **Quicker first paint.** The avatar reserves its space up front so the layout doesn't shift while it loads, and the production build no longer ships development-only code.
- **Readable text everywhere.** Work dates on the resume and the footer copyright now meet WCAG AA contrast in both light and dark themes.
- **Tighter security defaults.** Every response ships with a baseline set of security headers that harden the site against common browser-side attacks.

---

# Updates — v2 Spotlight redesign (2026-05-18)

The site has been redesigned around a multi-page structure inspired by the Tailwind Plus "Spotlight" template.

## New

- **Multi-page navigation.** The Home page now lives alongside dedicated About, Articles, Projects, and Uses pages — five places to land instead of one long scroll.
- **Theme toggle.** A button in the header switches between light, dark, and system themes. Your choice is remembered between visits.
- **Articles surface.** A reverse-chronological list of posts at `/articles`, each with its own page. The first post is a placeholder; more on the way.
- **Projects page.** A short list of side projects and infrastructure work, with logos and links.
- **Uses page.** A running inventory of the hardware, development tools, and productivity software I actually use.
- **About page.** A longer introduction with a portrait, a multi-paragraph bio, and links to GitHub, Instagram, LinkedIn, and email.
- **Resume timeline.** A compact work history on the Home page with a "Download CV" button.

## Improvements

- **Header with scaling avatar.** A fixed header is present on every route. On the Home page the avatar starts large and scales down as you scroll.
- **Zinc + red palette.** The site now uses a zinc base with a Chick-fil-A red accent. Backgrounds, text, and accent tones all shift between light and dark in lockstep.
- **No flash on load.** The right theme is applied before the page paints, so the site never flickers between light and dark on first load.
- **Deep links still work.** Sharing a link to any page opens that page directly; refreshes don't 404.
- **System fonts only — still.** No web fonts to download. The page renders the moment the HTML arrives.
- **Mobile menu.** On narrow screens the navigation collapses into a tap-to-open menu.

---

# Updates — v1 (2026-05-18)

moster.dev is live. This is the initial release.

## New

- **The site is live at moster.dev.** A single-page portfolio with a sticky top nav linking to Writing, About, and Contact.
- **Hero introduction.** "Hi, I'm Jalo and I'm a Software Engineer at Chick-fil-A. It's my pleasure to invite you into my portfolio."
- **Writing section.** A placeholder for the first post — more to come.
- **About section.** A short introduction.
- **Contact section.** Reach Jalo directly at jalo@moster.dev.
- **Dark mode.** The site automatically follows your operating system's light or dark setting.
- **Deep links work.** Sharing a link to any section opens the site to the right place.

## Improvements

- **Loads fast.** The site uses your device's built-in fonts, so nothing extra has to download before the page renders.
- **Readable typography.** Generous line height and a comfortable reading width keep things easy on the eyes.
