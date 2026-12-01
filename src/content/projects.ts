export type ProjectSection = {
  heading: string;
  body: string;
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
        "TODO for Jalo: write the one-line summary of the moster.dev case study.",
      sections: [
        {
          heading: "TODO for Jalo: context",
          body: "TODO for Jalo: replace this placeholder with why moster.dev exists and who it is for.",
        },
        {
          heading: "TODO for Jalo: the build",
          body: "TODO for Jalo: replace this placeholder with what shipped, the constraints, and what is still open.",
        },
      ],
    },
  },
  {
    slug: "todo",
    name: "TODO for Jalo",
    description: "TODO for Jalo: replace this placeholder project.",
    link: {
      href: "https://github.com/jlvmoster/website",
      label: "TODO for Jalo",
    },
    logo: "/images/logos/moster.svg",
    caseStudy: {
      description: "TODO for Jalo: write the summary for this project.",
      sections: [
        {
          heading: "TODO for Jalo",
          body: "TODO for Jalo: replace this placeholder with the case study.",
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
  const index = list.findIndex((project) => project.slug === slug);
  if (index === -1) return {};
  return {
    previous: index > 0 ? list[index - 1] : undefined,
    next: index < list.length - 1 ? list[index + 1] : undefined,
  };
}
