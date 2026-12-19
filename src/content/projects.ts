import { getAdjacent } from "./adjacent";

export type ProjectSection = {
  heading: string;
  body: string;
};

export type CaseStudyLink = {
  label: string;
  href: string;
};

export type CaseStudyGroup = {
  label: string;
  note?: string;
  source?: "mobbin";
  links: CaseStudyLink[];
};

export type Project = {
  slug: string;
  name: string;
  description: string;
  link: { href: string; label: string };
  logo: string;
  caseStudy: {
    description: string;
    sections: ProjectSection[];
    attributions?: CaseStudyGroup[];
  };
};

export const projects: Project[] = [
  {
    slug: "moster-dev",
    name: "moster.dev",
    description:
      "This site. Built on Bun, React, Tailwind v4, and hosted as a static SPA on Vercel.",
    link: {
      href: "https://github.com/jlvmoster/website",
      label: "github.com/jlvmoster/website",
    },
    logo: "/images/logos/moster.svg",
    caseStudy: {
      description:
        "I built this site to learn agentic development, and to share my work with anyone who wants to know what I do.",
      sections: [
        {
          heading: "Why",
          body: "I built moster.dev mainly for my own learning on agentic development. I also wanted a portfolio and a brand I can share with anyone interested in learning about me and what I do for work.",
        },
        {
          heading: "The build",
          body: "Bun runs the dev server, the tests, and the build. The UI is React 19 and react-router, styled with Tailwind v4. Vercel hosts the static files.\n\nEach route is a component in src/pages. Articles are typed TSX modules. scripts/dev.ts serves the site locally with hot reload. scripts/build.ts bundles src/index.html into dist, copies the public files, and writes a page shell for each known article and project, plus a 404 page and sitemap.xml. It also stamps a title, description, and social card on each page. scripts/preview.ts serves that build. bun run check runs Biome and TypeScript. Playwright runs the browser tests.",
        },
      ],
      attributions: [
        {
          label: "Base template",
          links: [
            {
              label: "Tailwind UI Spotlight",
              href: "https://spotlight.tailwindui.com",
            },
          ],
        },
        {
          label: "Recent inspiration",
          note: "Footer clock, mono labels, case-study pages, and click-to-copy email.",
          links: [
            {
              label: "Brice Lab",
              href: "https://www.bricelab.dev",
            },
          ],
        },
        {
          label: "Footer clock",
          source: "mobbin",
          links: [
            {
              label: "Open",
              href: "https://mobbin.com/screens/a1ac1617-7316-4679-ae32-4b3d207dc4d3",
            },
            {
              label: "Polywork",
              href: "https://mobbin.com/screens/523b41f8-960b-4041-a44d-15d09b00ff22",
            },
            {
              label: "SeatGeek",
              href: "https://mobbin.com/screens/8006e74d-bece-4516-99a8-7098f82e69ae",
            },
          ],
        },
        {
          label: "Mono labels",
          source: "mobbin",
          links: [
            {
              label: "Quartz",
              href: "https://mobbin.com/screens/d547993c-873a-475c-ade1-bd33348dd380",
            },
            {
              label: "Tripadvisor",
              href: "https://mobbin.com/screens/2bb9d3f7-a565-4bfb-9bea-153eab2406ee",
            },
            {
              label: "Jasper",
              href: "https://mobbin.com/screens/332dce8b-580a-4424-8f34-c241aca118f2",
            },
          ],
        },
        {
          label: "Case-study pages",
          source: "mobbin",
          links: [
            {
              label: "Chronicle",
              href: "https://mobbin.com/screens/044f57f7-17c5-4376-af9f-c372a104f163",
            },
            {
              label: "Maze",
              href: "https://mobbin.com/screens/021fb2b7-3613-4623-9c6a-67800b216a30",
            },
            {
              label: "Dovetail",
              href: "https://mobbin.com/screens/73710ed8-a0b9-4cda-b829-e7bc270a01ad",
            },
          ],
        },
        {
          label: "Click-to-copy email",
          source: "mobbin",
          links: [
            {
              label: "Square",
              href: "https://mobbin.com/screens/255951d6-8ff6-4555-86ea-51a16c6f10b5",
            },
            {
              label: "Delphi",
              href: "https://mobbin.com/screens/c4d1aeb2-65de-4977-9f8d-311b9b4bebd5",
            },
            {
              label: "Pi",
              href: "https://mobbin.com/screens/537adac5-f1c9-4b91-a290-0421652b1ea1",
            },
          ],
        },
      ],
    },
  },
  {
    slug: "llm-wiki-harness",
    name: "LLM Wiki Harness",
    description:
      "A personal knowledge base that agents compile as plain Markdown, with one owner per layer and a human gate on every learning.",
    link: {
      href: "https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f",
      label: "Karpathy's LLM Wiki pattern",
    },
    logo: "/images/logos/llm-wiki-harness.svg",
    caseStudy: {
      description:
        "A personal knowledge base that AI agents compile and maintain as plain Markdown, built so the agents can be trusted: each layer has one owner, no agent grades its own work, nothing learned from a session enters without human review, and every change can be rolled back.",
      sections: [
        {
          heading: "Why",
          body: "Agents that write shared notes can silently overwrite, paraphrase, or invent evidence. Sync copies the current files, but it does not keep a local history I can roll back.\n\nKarpathy's LLM Wiki pattern treats the wiki as compiled knowledge: collect sources, then fold each one into summaries, entity pages, and concept pages that stay current. I wanted that accumulation, with enough structure that agent writes stay reviewable.",
        },
        {
          heading: "The build",
          body: "The harness splits a synced Obsidian vault into four layers: human/ for private notes, raw/ for incoming drops, sources/ for verbatim captures, and wiki/ for living synthesized pages. Only the Capturer writes sources/. Only the Curator writes wiki/. An independent Auditor stays read-only.\n\nA local qmd index searches sources/ and wiki/. A batch tailer proposes learnings from agent sessions into staging/ outside the vault. I keep, edit, or drop each item before anything is captured. A local-only git repository, plus a periodic backups/vault.bundle, keeps history without a hosted remote.",
        },
        {
          heading: "Trade-offs",
          body: "Materialized synthesis makes knowledge accumulate, at the cost of ongoing maintenance and drift control. Immutable source notes protect evidence, at the cost of an extra capture step. Three roles instead of one agent means more handoffs, and it removes self-grading.\n\nLocal hybrid search keeps vault text on the machine. Hosted rerankers may rank better at large scale, and they send queries and chunks off the machine. Sync replicates current state; a local repository adds rollback, and one more thing to back up.",
        },
        {
          heading: "Stack",
          body: "Obsidian, Obsidian Flavored Markdown, Obsidian Sync, and Obsidian Headless hold and sync the vault. qmd provides local BM25 and vector search. Git keeps a local repository and a git bundle backup. A Python standard-library batch tailer stages session records. Wiki pages carry YAML frontmatter.",
        },
      ],
      attributions: [
        {
          label: "Pattern",
          links: [
            {
              label: "Karpathy's LLM Wiki",
              href: "https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f",
            },
          ],
        },
        {
          label: "Search",
          links: [
            {
              label: "tobi/qmd",
              href: "https://github.com/tobi/qmd",
            },
          ],
        },
      ],
    },
  },
];

export function getProjectBySlug(slug: string): Project | undefined {
  return projects.find((project) => project.slug === slug);
}

export function getAdjacentProjects(
  slug: string,
  list: readonly Project[] = projects,
): { previous?: Project; next?: Project } {
  return getAdjacent(slug, list);
}
