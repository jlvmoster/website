import { afterEach, expect, test } from "bun:test";
import { handleContributions } from "./contributions";

const TOKEN = "ghp_test_token_do_not_leak_9f3a";
const REPO = "private-repo-should-never-leak";

const logs: string[] = [];
const originalError = console.error;

afterEach(() => {
  console.error = originalError;
  logs.length = 0;
});

function captureLogs() {
  logs.length = 0;
  console.error = (...args: unknown[]) => {
    logs.push(args.map(String).join(" "));
  };
}

function githubDay(
  date: string,
  count: number,
  level:
    | "NONE"
    | "FIRST_QUARTILE"
    | "SECOND_QUARTILE"
    | "THIRD_QUARTILE"
    | "FOURTH_QUARTILE",
) {
  return {
    date,
    contributionCount: count,
    contributionLevel: level,
    repoName: REPO,
  };
}

function successPayload() {
  return {
    data: {
      user: {
        contributionsCollection: {
          contributionCalendar: {
            totalContributions: 4,
            weeks: [
              {
                contributionDays: [
                  githubDay("2026-12-28", 0, "NONE"),
                  githubDay("2026-12-29", 1, "FIRST_QUARTILE"),
                  githubDay("2026-12-30", 3, "SECOND_QUARTILE"),
                ],
              },
            ],
          },
        },
      },
    },
  };
}

function request(method = "GET") {
  return new Request("http://localhost/api/contributions", { method });
}

async function read(response: Response) {
  return {
    status: response.status,
    cache: response.headers.get("Cache-Control"),
    body: await response.text(),
  };
}

function assertNoSecrets(text: string) {
  expect(text).not.toContain(TOKEN);
  expect(text).not.toContain(REPO);
  expect(text).not.toContain("Authorization");
  expect(text).not.toContain("ghp_");
}

test("success returns sanitized days and caches for about an hour", async () => {
  captureLogs();
  const response = await handleContributions(request(), {
    token: TOKEN,
    fetchImpl: async (input, init) => {
      expect(String(input)).toBe("https://api.github.com/graphql");
      const headers = new Headers(init?.headers);
      expect(headers.get("Authorization")).toBe(`Bearer ${TOKEN}`);
      const body = JSON.parse(String(init?.body)) as { query: string };
      expect(body.query).toContain('user(login: "jlvmoster")');
      expect(body.query).not.toContain("repo");
      return Response.json(successPayload());
    },
  });
  const result = await read(response);
  expect(result.status).toBe(200);
  expect(result.cache).toBe(
    "public, max-age=0, s-maxage=3600, stale-while-revalidate=82800",
  );
  expect(JSON.parse(result.body)).toEqual({
    total: 4,
    days: [
      { date: "2026-12-28", count: 0, level: 0 },
      { date: "2026-12-29", count: 1, level: 1 },
      { date: "2026-12-30", count: 3, level: 2 },
    ],
  });
  assertNoSecrets(result.body);
  assertNoSecrets(logs.join("\n"));
});

test("missing token returns 503 with a generic body", async () => {
  captureLogs();
  const response = await handleContributions(request(), {
    token: "",
    fetchImpl: async () => {
      throw new Error("fetch should not run");
    },
    log: (reason) => logs.push(reason),
  });
  const result = await read(response);
  expect(result.status).toBe(503);
  expect(result.cache).toBe("no-store");
  expect(JSON.parse(result.body)).toEqual({
    error: "Contributions unavailable",
  });
  expect(logs).toEqual(["token_missing"]);
  assertNoSecrets(result.body);
  assertNoSecrets(logs.join("\n"));
});

test("rejected token returns 503 with a generic body", async () => {
  captureLogs();
  const response = await handleContributions(request(), {
    token: TOKEN,
    fetchImpl: async () =>
      new Response(`bad credentials ${TOKEN} ${REPO}`, { status: 401 }),
    log: (reason) => logs.push(reason),
  });
  const result = await read(response);
  expect(result.status).toBe(503);
  expect(result.cache).toBe("no-store");
  expect(JSON.parse(result.body)).toEqual({
    error: "Contributions unavailable",
  });
  expect(logs).toEqual(["token_rejected"]);
  assertNoSecrets(result.body);
  assertNoSecrets(logs.join("\n"));
});

test("403 and rate limit return 503 without leaking upstream text", async () => {
  captureLogs();
  for (const status of [403, 429]) {
    const response = await handleContributions(request(), {
      token: TOKEN,
      fetchImpl: async () =>
        new Response(`rate limited ${TOKEN} ${REPO}`, { status }),
      log: (reason) => logs.push(reason),
    });
    const result = await read(response);
    expect(result.status).toBe(503);
    expect(result.cache).toBe("no-store");
    expect(JSON.parse(result.body)).toEqual({
      error: "Contributions unavailable",
    });
    assertNoSecrets(result.body);
  }
  expect(logs).toEqual(["upstream_error", "upstream_error"]);
  assertNoSecrets(logs.join("\n"));
});

test("HTTP 200 with GraphQL errors returns 503", async () => {
  captureLogs();
  const response = await handleContributions(request(), {
    token: TOKEN,
    fetchImpl: async () =>
      Response.json({
        errors: [{ message: `Could not resolve ${REPO}`, type: "NOT_FOUND" }],
        data: null,
      }),
    log: (reason) => logs.push(reason),
  });
  const result = await read(response);
  expect(result.status).toBe(503);
  expect(result.cache).toBe("no-store");
  expect(logs).toEqual(["bad_payload"]);
  assertNoSecrets(result.body);
  assertNoSecrets(logs.join("\n"));
});

test("malformed payload returns 503", async () => {
  captureLogs();
  const response = await handleContributions(request(), {
    token: TOKEN,
    fetchImpl: async () =>
      Response.json({
        data: {
          user: { contributionsCollection: { contributionCalendar: {} } },
        },
      }),
    log: (reason) => logs.push(reason),
  });
  const result = await read(response);
  expect(result.status).toBe(503);
  expect(logs).toEqual(["bad_payload"]);
  assertNoSecrets(result.body);
});

test("timeout returns 503", async () => {
  captureLogs();
  const response = await handleContributions(request(), {
    token: TOKEN,
    timeoutMs: 20,
    fetchImpl: (_input, init) =>
      new Promise((_, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
        });
      }),
    log: (reason) => logs.push(reason),
  });
  const result = await read(response);
  expect(result.status).toBe(503);
  expect(result.cache).toBe("no-store");
  expect(logs).toEqual(["upstream_error"]);
  assertNoSecrets(result.body);
  assertNoSecrets(logs.join("\n"));
});

test("non-GET is rejected", async () => {
  const response = await handleContributions(request("POST"), {
    token: TOKEN,
    fetchImpl: async () => {
      throw new Error("fetch should not run");
    },
  });
  const result = await read(response);
  expect(result.status).toBe(405);
  expect(result.cache).toBe("no-store");
  assertNoSecrets(result.body);
});
