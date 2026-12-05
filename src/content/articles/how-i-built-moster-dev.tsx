import { Link } from "react-router-dom";

export const meta = {
  title: "How I built moster.dev",
  description:
    "Why I built moster.dev, the stack I chose, and the bot team that helps me ship it.",
  date: "2026-12-01",
};

export const readingMinutes = 3;

export default function HowIBuiltMosterDev() {
  return (
    <>
      <p>
        I built moster.dev mainly so I could learn agentic development for
        myself. I also wanted a portfolio and a brand I can share with anyone
        who wants to know me and what I do for work.
      </p>
      <h2>Bun</h2>
      <p>
        I picked Bun because I wanted the install, the dev server, the build,
        and the tests in one place. Vite or Next would have added a second
        toolchain. Articles stay as TSX files that I register by hand. A
        markdown pipeline would have been more machinery than I wanted for a
        handful of posts.
      </p>
      <h2>React and Tailwind</h2>
      <p>
        I picked React 19 because a page can set its own title without another
        library sitting on the document head. Tailwind v4 holds the palette in
        one file. Light and dark share class names, and an accent token swaps
        the red. System fonts were an easy call. I did not want the first paint
        to wait on a font file.
      </p>
      <h2>The theme</h2>
      <p>
        The theme starts on the system setting, so the site matches the computer
        until I choose. The header button then stores light or dark. I cared
        most about the flash: a script in the head sets the class before React
        paints, so the page does not blink from one theme to the other.
      </p>
      <h2>The bot team</h2>
      <p>
        The way I maintain the site, and contribute to it, is a Grok Bot
        engineering team.
      </p>
      <p>
        Twin is the chief of engineering. I send Twin the ask. Twin briefs the
        work, reviews every pull request, and routes it.
      </p>
      <p>
        SWE builds each change through cloud agents. It opens the pull request
        as the moster-dev GitHub App, from a feature branch off qa.
      </p>
      <p>
        QA bot runs checks on the qa deploy before a release. The checks scale
        to the size of the change.
      </p>
      <p>
        Nightly Audit Engineer audits the repos read-only each night and reports
        what it finds to Twin.
      </p>
      <p>
        Warden audits security across the repos and services read-only, weekly
        and on demand, and reports to Twin.
      </p>
      <p>
        A listener on each pull request handles review comments. It merges only
        on a clean approval from me. I am the only approver. Nothing reaches
        master without me.
      </p>
      <p>
        Feature branches go into qa. A release goes from qa to master. Vercel
        builds a preview for the pull request and production from master.
      </p>
      <p>
        On December 1, 2026, a teardown of bricelab.dev turned into six pull
        requests in a morning: a footer clock, mono labels, a sitemap and social
        card, click-to-copy email, project case studies, and this article.
      </p>
      <p>
        <Link to="/projects/moster-dev#credits">Credits</Link> for the template,
        inspiration, and Mobbin references are on the case study.
      </p>
    </>
  );
}
