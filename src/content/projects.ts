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
];

export function getProjectBySlug(slug: string): Project | undefined {
  return projects.find((project) => project.slug === slug);
}

export function getAdjacentProjects(
  slug: string,
  list: readonly Project[] = projects,
): { previous?: Project; next?: Project } {
  if (list.length < 2) return {};
  const index = list.findIndex((project) => project.slug === slug);
  if (index === -1) return {};
  // Next is earlier in the list, same direction as getAdjacentArticles.
  return {
    next: index > 0 ? list[index - 1] : undefined,
    previous: index < list.length - 1 ? list[index + 1] : undefined,
  };
}
