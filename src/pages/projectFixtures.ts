import type { Project } from "../content/projects";

// Dev-only. ProjectPage calls this from the non-production branch, and the
// production build drops this module.
export function fixtureProjects(): readonly Project[] | undefined {
  if (typeof window === "undefined") return undefined;
  const list = (window as { __projectFixtures?: unknown }).__projectFixtures;
  if (!Array.isArray(list) || list.length < 2) return undefined;
  return list as readonly Project[];
}
