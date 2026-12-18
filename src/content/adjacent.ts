export function getAdjacent<T extends { slug: string }>(
  slug: string,
  items: readonly T[],
): { previous?: T; next?: T } {
  if (items.length < 2) {
    return {};
  }
  const index = items.findIndex((item) => item.slug === slug);
  if (index === -1) {
    return {};
  }
  // Next is earlier in the list; previous is later.
  return {
    next: index > 0 ? items[index - 1] : undefined,
    previous: index < items.length - 1 ? items[index + 1] : undefined,
  };
}
