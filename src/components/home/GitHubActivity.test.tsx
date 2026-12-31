import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { contributionsStub } from "../../../scripts/contributions-stub";
import { ContributionGraph, GitHubActivity } from "./GitHubActivity";

test("GitHubActivity reserves space while loading and does not render an error", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <GitHubActivity />
    </MemoryRouter>,
  );
  expect(html).toContain("GitHub activity");
  expect(html).toContain("@jlvmoster");
  expect(html).toContain('aria-busy="true"');
  expect(html).toContain('aria-hidden="true"');
  expect(html).toContain("motion-safe:animate-pulse");
  expect(html).toContain('role="status"');
  expect(html).toContain('aria-live="polite"');
  expect(html).not.toContain("Couldn't load GitHub activity.");
  expect(html).not.toContain("Try again");
  expect(html).not.toContain("Contributions unavailable");
});

test("ContributionGraph renders the total, labels, and five legend shades", () => {
  const data = contributionsStub();
  const html = renderToStaticMarkup(<ContributionGraph data={data} />);
  expect(html).toContain("GitHub activity");
  expect(html).toContain(
    `${data.total.toLocaleString("en-US")} contributions in the last year`,
  );
  expect(html).not.toContain("GitHub contributions in the last year");
  expect(html).toContain("@jlvmoster");
  expect(html).toContain("Mon");
  expect(html).toContain("Wed");
  expect(html).toContain("Fri");
  expect(html).toContain("Less");
  expect(html).toContain("More");
  expect(html).toContain("bg-accent/25");
  expect(html).toContain("bg-accent/45");
  expect(html).toContain("bg-accent/70");
  expect(html).toContain("bg-accent");
  expect(html).toContain("scroll for earlier weeks");
  expect(html).toContain("contribution");
  expect(html).not.toContain("CONTRIBUTIONS_APP_CLIENT_ID");
  expect(html).not.toContain("CONTRIBUTIONS_APP_PRIVATE_KEY");
  // GITHUB_CONTRIBUTIONS_TOKEN is kept on purpose, to catch the old name coming back.
  expect(html).not.toContain("GITHUB_CONTRIBUTIONS_TOKEN");
});
