import type { ReactNode } from "react";

export const meta = {
  title: "How I built moster.dev",
  description:
    "Why I built moster.dev, the stack I chose, and the bot team that helps me ship it.",
  date: "2026-12-01",
};

export const readingMinutes = 3;

function ExternalLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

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
      <h2>Attributions and inspiration</h2>
      <p>
        Base template:{" "}
        <ExternalLink href="https://spotlight.tailwindui.com">
          Tailwind UI Spotlight
        </ExternalLink>
        .
      </p>
      <p>
        Recent inspiration:{" "}
        <ExternalLink href="https://www.bricelab.dev">Brice Lab</ExternalLink>.
        The footer clock, mono labels, case-study pages, and click-to-copy email
        came from there.
      </p>
      <h3>Mobbin references</h3>
      <h4>Footer clock</h4>
      <ul>
        <li>
          <ExternalLink href="https://mobbin.com/screens/a1ac1617-7316-4679-ae32-4b3d207dc4d3">
            Open
          </ExternalLink>
        </li>
        <li>
          <ExternalLink href="https://mobbin.com/screens/523b41f8-960b-4041-a44d-15d09b00ff22">
            Polywork
          </ExternalLink>
        </li>
        <li>
          <ExternalLink href="https://mobbin.com/screens/8006e74d-bece-4516-99a8-7098f82e69ae">
            SeatGeek
          </ExternalLink>
        </li>
      </ul>
      <h4>Mono labels</h4>
      <ul>
        <li>
          <ExternalLink href="https://mobbin.com/screens/d547993c-873a-475c-ade1-bd33348dd380">
            Quartz
          </ExternalLink>
        </li>
        <li>
          <ExternalLink href="https://mobbin.com/screens/2bb9d3f7-a565-4bfb-9bea-153eab2406ee">
            Tripadvisor
          </ExternalLink>
        </li>
        <li>
          <ExternalLink href="https://mobbin.com/screens/332dce8b-580a-4424-8f34-c241aca118f2">
            Jasper
          </ExternalLink>
        </li>
      </ul>
      <h4>Case-study pages</h4>
      <ul>
        <li>
          <ExternalLink href="https://mobbin.com/screens/044f57f7-17c5-4376-af9f-c372a104f163">
            Chronicle
          </ExternalLink>
        </li>
        <li>
          <ExternalLink href="https://mobbin.com/screens/021fb2b7-3613-4623-9c6a-67800b216a30">
            Maze
          </ExternalLink>
        </li>
        <li>
          <ExternalLink href="https://mobbin.com/screens/73710ed8-a0b9-4cda-b829-e7bc270a01ad">
            Dovetail
          </ExternalLink>
        </li>
      </ul>
      <h4>Click-to-copy email</h4>
      <ul>
        <li>
          <ExternalLink href="https://mobbin.com/screens/255951d6-8ff6-4555-86ea-51a16c6f10b5">
            Square
          </ExternalLink>
        </li>
        <li>
          <ExternalLink href="https://mobbin.com/screens/c4d1aeb2-65de-4977-9f8d-311b9b4bebd5">
            Delphi
          </ExternalLink>
        </li>
        <li>
          <ExternalLink href="https://mobbin.com/screens/537adac5-f1c9-4b91-a290-0421652b1ea1">
            Pi
          </ExternalLink>
        </li>
      </ul>
    </>
  );
}
