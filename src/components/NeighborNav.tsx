import { Card } from "./Card";

type NeighborLink = {
  label: string;
  title: string;
  description: string;
  href: string;
};

export function NeighborNav({
  heading,
  headingId,
  cta,
  next,
  previous,
}: {
  heading: string;
  headingId: string;
  cta: string;
  next?: NeighborLink;
  previous?: NeighborLink;
}) {
  if (!next && !previous) return null;

  return (
    <nav aria-labelledby={headingId} className="mt-16">
      <h2
        id={headingId}
        className="text-sm font-semibold text-zinc-800 dark:text-zinc-100"
      >
        {heading}
      </h2>
      <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2">
        {next ? <NeighborCard item={next} cta={cta} /> : null}
        {previous ? <NeighborCard item={previous} cta={cta} /> : null}
      </div>
    </nav>
  );
}

function NeighborCard({ item, cta }: { item: NeighborLink; cta: string }) {
  return (
    <Card>
      <Card.Eyebrow>{item.label}</Card.Eyebrow>
      <Card.Title as="h3" href={item.href}>
        {item.title}
      </Card.Title>
      <Card.Description>{item.description}</Card.Description>
      <Card.Cta>{cta}</Card.Cta>
    </Card>
  );
}
