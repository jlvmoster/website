import { Link, useParams } from "react-router-dom";
import { Card } from "../components/Card";
import { Container } from "../components/Container";
import { ArrowLeftIcon } from "../components/icons";
import { Prose } from "../components/Prose";
import {
  getAdjacentProjects,
  getProjectBySlug,
  type Project,
} from "../content/projects";
import { clsx } from "../lib/clsx";
import { NotFoundPage } from "./NotFoundPage";

export function ProjectPage() {
  const { slug } = useParams<{ slug: string }>();
  const project = slug ? getProjectBySlug(slug) : undefined;

  if (!project) return <NotFoundPage />;

  const { previous, next } = getAdjacentProjects(project.slug);

  return (
    <Container className="mt-16 lg:mt-32">
      <title>{`${project.name} — Jalo Moster`}</title>
      <meta name="description" content={project.caseStudy.description} />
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
              <p>{section.body}</p>
            </section>
          ))}
        </Prose>
        {previous || next ? (
          <nav
            aria-label="More projects"
            className={clsx(
              "mt-16 grid grid-cols-1 gap-8",
              previous && next && "sm:grid-cols-2",
            )}
          >
            {previous ? <Neighbor label="Previous" project={previous} /> : null}
            {next ? <Neighbor label="Next" project={next} /> : null}
          </nav>
        ) : null}
      </div>
    </Container>
  );
}

function Neighbor({
  label,
  project,
}: {
  label: "Previous" | "Next";
  project: Project;
}) {
  return (
    <Card>
      <Card.Eyebrow>{label}</Card.Eyebrow>
      <Card.Title as="h2" href={`/projects/${project.slug}`}>
        {project.name}
      </Card.Title>
      <Card.Description>{project.description}</Card.Description>
      <Card.Cta>{label} project</Card.Cta>
    </Card>
  );
}
