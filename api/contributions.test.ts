import { afterEach, expect, test } from "bun:test";
import { generateKeyPairSync, verify } from "node:crypto";
import { handleContributions } from "./contributions";

const CLIENT_ID = "Iv1.testclientid0001";
const INSTALL_TOKEN = "ghs_test_installation_token_do_not_leak";
const REPO = "private-repo-should-never-leak";
const INSTALLATION_ID = 4242;

const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});
const PEM = privateKey.export({ type: "pkcs1", format: "pem" }).toString();
const PEM_ESCAPED = PEM.replace(/\n/g, "\\n");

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
    headers: [...response.headers.entries()]
      .map(([k, v]) => `${k}: ${v}`)
      .join("\n"),
    body: await response.text(),
  };
}

function decodeJwtPart(part: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<
    string,
    unknown
  >;
}

function assertJwt(jwt: string, nowMs: number) {
  const parts = jwt.split(".");
  expect(parts).toHaveLength(3);
  const headerPart = parts[0];
  const payloadPart = parts[1];
  const signaturePart = parts[2];
  if (!headerPart || !payloadPart || !signaturePart) {
    throw new Error("jwt parts missing");
  }
  const header = decodeJwtPart(headerPart);
  const payload = decodeJwtPart(payloadPart);
  expect(header).toEqual({ alg: "RS256", typ: "JWT" });
  expect(payload.iss).toBe(CLIENT_ID);
  const now = Math.floor(nowMs / 1000);
  expect(payload.iat).toBe(now - 60);
  expect(typeof payload.exp).toBe("number");
  expect((payload.exp as number) - now).toBeLessThanOrEqual(600);
  expect((payload.exp as number) - now).toBeGreaterThan(0);
  const ok = verify(
    "RSA-SHA256",
    Buffer.from(`${headerPart}.${payloadPart}`),
    publicKey,
    Buffer.from(signaturePart, "base64url"),
  );
  expect(ok).toBe(true);
}

function assertNoSecrets(text: string, extra: string[] = []) {
  expect(text).not.toContain(CLIENT_ID);
  expect(text).not.toContain(PEM);
  expect(text).not.toContain(INSTALL_TOKEN);
  expect(text).not.toContain(REPO);
  expect(text).not.toContain("Authorization");
  expect(text).not.toContain("BEGIN RSA PRIVATE KEY");
  for (const value of extra) {
    if (value) expect(text).not.toContain(value);
  }
}

function authOf(init?: RequestInit): string {
  return new Headers(init?.headers).get("Authorization") ?? "";
}

function bearer(init?: RequestInit): string {
  const value = authOf(init);
  expect(value.startsWith("Bearer ")).toBe(true);
  return value.slice("Bearer ".length);
}

function assertGithubHeaders(
  init: RequestInit | undefined,
  credential: string,
) {
  const headers = new Headers(init?.headers);
  expect(headers.get("Authorization")).toBe(`Bearer ${credential}`);
  expect(headers.get("Accept")).toBe("application/vnd.github+json");
  expect(headers.get("X-GitHub-Api-Version")).toBe("2026-03-10");
  expect(init?.redirect).toBe("manual");
}

function happyFetch(nowMs: number, seen: string[]) {
  return async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    seen.push(url);
    expect(url.startsWith("https://api.github.com/")).toBe(true);
    if (url === "https://api.github.com/users/jlvmoster/installation") {
      expect(init?.method).toBe("GET");
      const jwt = bearer(init);
      assertJwt(jwt, nowMs);
      assertGithubHeaders(init, jwt);
      return Response.json({
        id: INSTALLATION_ID,
        account: { login: "jlvmoster" },
      });
    }
    if (
      url ===
      `https://api.github.com/app/installations/${INSTALLATION_ID}/access_tokens`
    ) {
      expect(init?.method).toBe("POST");
      const jwt = bearer(init);
      assertJwt(jwt, nowMs);
      assertGithubHeaders(init, jwt);
      return Response.json({ token: INSTALL_TOKEN }, { status: 201 });
    }
    if (url === "https://api.github.com/graphql") {
      expect(init?.method).toBe("POST");
      assertGithubHeaders(init, INSTALL_TOKEN);
      const body = JSON.parse(String(init?.body)) as { query: string };
      expect(body.query).toContain('user(login: "jlvmoster")');
      expect(body.query).not.toContain("repo");
      return Response.json(successPayload());
    }
    throw new Error(`unexpected url ${url}`);
  };
}

test("success signs a JWT, mints an installation token, and caches", async () => {
  captureLogs();
  const nowMs = Date.now();
  const seen: string[] = [];
  let jwt = "";
  const response = await handleContributions(request(), {
    clientId: CLIENT_ID,
    privateKey: PEM,
    now: () => nowMs,
    fetchImpl: async (input, init) => {
      if (String(input).includes("/installation")) jwt = bearer(init);
      return happyFetch(nowMs, seen)(input, init);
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
  expect(seen).toEqual([
    "https://api.github.com/users/jlvmoster/installation",
    `https://api.github.com/app/installations/${INSTALLATION_ID}/access_tokens`,
    "https://api.github.com/graphql",
  ]);
  assertNoSecrets(result.body, [jwt]);
  assertNoSecrets(result.headers, [jwt]);
  assertNoSecrets(logs.join("\n"), [jwt]);
});

test("escaped PEM newlines are accepted", async () => {
  captureLogs();
  const nowMs = Date.now();
  const seen: string[] = [];
  const response = await handleContributions(request(), {
    clientId: CLIENT_ID,
    privateKey: PEM_ESCAPED,
    now: () => nowMs,
    fetchImpl: happyFetch(nowMs, seen),
  });
  const result = await read(response);
  expect(result.status).toBe(200);
  expect(seen).toHaveLength(3);
  assertNoSecrets(result.body);
  assertNoSecrets(logs.join("\n"));
});

async function expectFailure(
  reason: string,
  fetchImpl: (
    input: string | URL | Request,
    init?: RequestInit,
  ) => Promise<Response>,
  extra: Partial<Parameters<typeof handleContributions>[1]> = {},
) {
  captureLogs();
  const response = await handleContributions(request(), {
    clientId: CLIENT_ID,
    privateKey: PEM,
    fetchImpl,
    log: (value) => logs.push(value),
    ...extra,
  });
  const result = await read(response);
  expect(result.status).toBe(503);
  expect(result.cache).toBe("no-store");
  expect(JSON.parse(result.body)).toEqual({
    error: "Contributions unavailable",
  });
  expect(logs).toEqual([reason]);
  assertNoSecrets(result.body);
  assertNoSecrets(result.headers);
  assertNoSecrets(logs.join("\n"));
  return result;
}

test("missing client id or private key returns 503", async () => {
  const previousId = process.env.CONTRIBUTIONS_APP_CLIENT_ID;
  const previousKey = process.env.CONTRIBUTIONS_APP_PRIVATE_KEY;
  delete process.env.CONTRIBUTIONS_APP_CLIENT_ID;
  delete process.env.CONTRIBUTIONS_APP_PRIVATE_KEY;
  try {
    for (const extra of [
      { clientId: "", privateKey: PEM },
      { clientId: CLIENT_ID, privateKey: "" },
      { clientId: undefined, privateKey: undefined },
    ]) {
      await expectFailure(
        "config_missing",
        async () => {
          throw new Error("fetch should not run");
        },
        extra,
      );
    }
  } finally {
    if (previousId === undefined)
      delete process.env.CONTRIBUTIONS_APP_CLIENT_ID;
    else process.env.CONTRIBUTIONS_APP_CLIENT_ID = previousId;
    if (previousKey === undefined) {
      delete process.env.CONTRIBUTIONS_APP_PRIVATE_KEY;
    } else process.env.CONTRIBUTIONS_APP_PRIVATE_KEY = previousKey;
  }
});

test("invalid private key returns 503", async () => {
  await expectFailure(
    "key_invalid",
    async () => {
      throw new Error("fetch should not run");
    },
    { privateKey: "not-a-private-key" },
  );
});

test("app 401, 403, and 404 return 503 as app_rejected", async () => {
  for (const status of [401, 403, 404]) {
    await expectFailure("app_rejected", async () => {
      return new Response(`rejected ${INSTALL_TOKEN} ${REPO}`, { status });
    });
  }
});

test("token mint 401, 403, and 404 return 503 as app_rejected", async () => {
  for (const status of [401, 403, 404]) {
    await expectFailure("app_rejected", async (input) => {
      if (String(input).endsWith("/installation")) {
        return Response.json({ id: INSTALLATION_ID });
      }
      return new Response(`rejected ${INSTALL_TOKEN} ${REPO}`, { status });
    });
  }
});

test("GraphQL 401 returns 503 as app_rejected", async () => {
  await expectFailure("app_rejected", async (input) => {
    if (String(input).endsWith("/installation")) {
      return Response.json({ id: INSTALLATION_ID });
    }
    if (String(input).includes("/access_tokens")) {
      return Response.json({ token: INSTALL_TOKEN }, { status: 201 });
    }
    return new Response(`bad credentials ${INSTALL_TOKEN} ${REPO}`, {
      status: 401,
    });
  });
});

test("rate-limited 403 returns 503 as upstream_error", async () => {
  await expectFailure("upstream_error", async () => {
    return new Response(`rate limited ${INSTALL_TOKEN} ${REPO}`, {
      status: 403,
      headers: { "x-ratelimit-remaining": "0" },
    });
  });
  await expectFailure("upstream_error", async (input) => {
    if (String(input).endsWith("/installation")) {
      return Response.json({ id: INSTALLATION_ID });
    }
    if (String(input).includes("/access_tokens")) {
      return Response.json({ token: INSTALL_TOKEN }, { status: 201 });
    }
    return new Response(`rate limited ${INSTALL_TOKEN} ${REPO}`, {
      status: 403,
      headers: { "retry-after": "60" },
    });
  });
});

test("HTTP 200 with GraphQL errors returns 503", async () => {
  await expectFailure("bad_payload", async (input) => {
    if (String(input).endsWith("/installation")) {
      return Response.json({ id: INSTALLATION_ID });
    }
    if (String(input).includes("/access_tokens")) {
      return Response.json({ token: INSTALL_TOKEN }, { status: 201 });
    }
    return Response.json({
      errors: [{ message: `Could not resolve ${REPO}`, type: "NOT_FOUND" }],
      data: null,
    });
  });
});

test("malformed installation id or token returns 503", async () => {
  await expectFailure("bad_payload", async () => {
    return Response.json({ id: 0 });
  });
  await expectFailure("bad_payload", async (input) => {
    if (String(input).endsWith("/installation")) {
      return Response.json({ id: INSTALLATION_ID });
    }
    return Response.json({ token: "" }, { status: 201 });
  });
});

test("malformed GraphQL payload returns 503", async () => {
  await expectFailure("bad_payload", async (input) => {
    if (String(input).endsWith("/installation")) {
      return Response.json({ id: INSTALLATION_ID });
    }
    if (String(input).includes("/access_tokens")) {
      return Response.json({ token: INSTALL_TOKEN }, { status: 201 });
    }
    return Response.json({
      data: {
        user: { contributionsCollection: { contributionCalendar: {} } },
      },
    });
  });
});

test("redirects are refused", async () => {
  await expectFailure("upstream_error", async () => {
    return new Response(null, {
      status: 302,
      headers: { Location: "https://evil.example/steal" },
    });
  });
});

test("overall time limit returns 503", async () => {
  await expectFailure(
    "upstream_error",
    (_input, init) =>
      new Promise((_, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
        });
      }),
    { timeoutMs: 20 },
  );
});

test("non-GET is rejected", async () => {
  const response = await handleContributions(request("POST"), {
    clientId: CLIENT_ID,
    privateKey: PEM,
    fetchImpl: async () => {
      throw new Error("fetch should not run");
    },
  });
  const result = await read(response);
  expect(result.status).toBe(405);
  expect(result.cache).toBe("no-store");
  assertNoSecrets(result.body);
  assertNoSecrets(result.headers);
});
