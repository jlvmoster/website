const SLUG = "[a-z0-9]+(?:-[a-z0-9]+)*";
const CANONICAL_ROUTE = new RegExp(
  `^/(?:about|articles|projects|uses|articles/${SLUG}|projects/${SLUG})$`,
);

function isSafeRelativePath(path: string): boolean {
  return (
    path.startsWith("/") &&
    !path.startsWith("//") &&
    !path.includes("\\") &&
    !path.includes("://")
  );
}

function stripTrailingSlash(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

function isCanonicalRoute(pathname: string): boolean {
  return CANONICAL_ROUTE.test(pathname);
}

/** 308 Location for a mixed-case canonical route, or null when no redirect. */
export function lowercaseCanonicalLocation(
  pathname: string,
  search = "",
): string | null {
  if (!isSafeRelativePath(pathname)) return null;
  if (search !== "" && !search.startsWith("?")) return null;

  const path = stripTrailingSlash(pathname);
  if (!isSafeRelativePath(path)) return null;

  const lower = path.toLowerCase();
  if (lower === path) return null;
  if (!isCanonicalRoute(lower)) return null;
  if (!isSafeRelativePath(lower)) return null;

  return `${lower}${search}`;
}
