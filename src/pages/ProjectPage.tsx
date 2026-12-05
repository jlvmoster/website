import { Link, useParams } from "react-router-dom";
import { Container } from "../components/Container";
import { ArrowLeftIcon } from "../components/icons";
import { NeighborNav } from "../components/NeighborNav";
import { Prose } from "../components/Prose";
import {
  type CaseStudyGroup,
  getAdjacentProjects,
  type Project,
  projects,
} from "../content/projects";
import { NotFoundPage } from "./NotFoundPage";

const labelClass =
  "font-mono text-xs font-medium tracking-wide text-zinc-500 uppercase tabular-nums dark:tracking-wider dark:text-zinc-400";

export function ProjectPage({
  projects: override,
}: {
  projects?: readonly Project[];
}) {
  const { slug } = useParams<{ slug: string }>();
  const source = override ?? fixtureProjects() ?? projects;
  const project = slug ? source.find((item) => item.slug === slug) : undefined;

  if (!project) return <NotFoundPage />;

  const { previous, next } = getAdjacentProjects(project.slug, source);

  return (
    <Container className="mt-16 lg:mt-32">
      <div className="mx-auto max-w-2xl">
        <Link
          to="/projects"
          className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-zinc-500 transition-colors duration-200 ease-out hover:text-accent focus-visible:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:text-zinc-400"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Back to projects
        </Link>
        <header className="mt-8">
          <h1 className="text-4xl font-bold tracking-tight text-zinc-800 sm:text-5xl dark:text-zinc-100">
            {project.name}
          </h1>
          <p className="mt-6 text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
            {project.caseStudy.description}
          </p>
          <p className="mt-4 text-sm font-medium">
            <a
              href={project.link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent transition hover:opacity-80"
            >
              {project.link.label}
            </a>
          </p>
        </header>
        <Prose className="mt-8">
          {project.caseStudy.sections.map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              {section.body.split("\n\n").map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </section>
          ))}
          {project.caseStudy.attributions ? (
            <AttributionList groups={project.caseStudy.attributions} />
          ) : null}
        </Prose>
        <NeighborNav
          heading="More projects"
          headingId="more-projects-heading"
          cta="Read project"
          next={
            next
              ? {
                  label: "Next",
                  title: next.name,
                  description: next.description,
                  href: `/projects/${next.slug}`,
                }
              : undefined
          }
          previous={
            previous
              ? {
                  label: "Previous",
                  title: previous.name,
                  description: previous.description,
                  href: `/projects/${previous.slug}`,
                }
              : undefined
          }
        />
      </div>
    </Container>
  );
}

function AttributionList({ groups }: { groups: CaseStudyGroup[] }) {
  const mobbin = groups.filter((group) => group.source === "mobbin");
  const rest = groups.filter((group) => group.source !== "mobbin");

  return (
    <section>
      <h2 id="credits">Attributions and inspiration</h2>
      <ul className="list-none pl-0">
        {rest.map((group) => (
          <AttributionGroup key={group.label} group={group} />
        ))}
      </ul>
      {mobbin.length > 0 ? (
        <>
          <p className={labelClass}>Mobbin</p>
          <ul className="list-none pl-0">
            {mobbin.map((group) => (
              <AttributionGroup key={group.label} group={group} />
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

function AttributionGroup({ group }: { group: CaseStudyGroup }) {
  return (
    <li className="mt-6">
      <p className={labelClass}>{group.label}</p>
      {group.note ? <p>{group.note}</p> : null}
      <ul>
        {group.links.map((link) => (
          <li key={link.href}>
            <a href={link.href} target="_blank" rel="noopener noreferrer">
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </li>
  );
}

// Tests assign window.__projectFixtures before load. Production never sets it.
function fixtureProjects(): readonly Project[] | undefined {
  if (typeof window === "undefined") return undefined;
  const list = (window as { __projectFixtures?: unknown }).__projectFixtures;
  if (!Array.isArray(list) || list.length < 2) return undefined;
  return list as readonly Project[];
}
