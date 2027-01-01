import { afterEach, expect, test } from "bun:test";
import { generateKeyPairSync, verify } from "node:crypto";
import {
  CONTRIBUTIONS_CACHE_KEY,
  type ContributionsCache,
  handleContributions,
} from "../api/contributions";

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

function request(
  method = "GET",
  url = "http://localhost/api/contributions",
  headers?: HeadersInit,
) {
  return new Request(url, { method, headers });
}

type CacheWrite = { key: string; value: unknown; ttl?: number };

function memoryCache(clock: () => number = Date.now) {
  const store = new Map<string, { value: unknown; expires: number }>();
  const keys = new Set<string>();
  const writes: CacheWrite[] = [];
  const cache: ContributionsCache & {
    keys: Set<string>;
    writes: CacheWrite[];
    seed: (value: unknown, ttl?: number) => void;
  } = {
    keys,
    writes,
    seed(value, ttl = 3600) {
      store.set(CONTRIBUTIONS_CACHE_KEY, {
        value,
        expires: clock() + ttl * 1000,
      });
    },
    async get(key) {
      keys.add(key);
      const entry = store.get(key);
      if (!entry) return null;
      if (entry.expires < clock()) {
        store.delete(key);
        return null;
      }
      return entry.value;
    },
    async set(key, value, options) {
      keys.add(key);
      writes.push({ key, value, ttl: options?.ttl });
      store.set(key, {
        value,
        expires: clock() + (options?.ttl ?? 0) * 1000,
      });
    },
  };
  return cache;
}

function untouchedCache(): ContributionsCache {
  return {
    async get() {
      throw new Error("cache should not run");
    },
    async set() {
      throw new Error("cache should not run");
    },
  };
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
    cache: memoryCache(() => nowMs),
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
    cache: memoryCache(() => nowMs),
    fetchImpl: happyFetch(nowMs, seen),
  });
  const result = await read(response);
  expect(result.status).toBe(200);
  expect(seen).toHaveLength(3);
  assertNoSecrets(result.body);
  assertNoSecrets(logs.join("\n"));
});

test("PEM padded with leading and trailing whitespace is accepted", async () => {
  captureLogs();
  const nowMs = Date.now();
  const seen: string[] = [];
  const response = await handleContributions(request(), {
    clientId: CLIENT_ID,
    privateKey: `\n  ${PEM}  \n`,
    now: () => nowMs,
    cache: memoryCache(() => nowMs),
    fetchImpl: happyFetch(nowMs, seen),
    log: (reason) => logs.push(reason),
  });
  const result = await read(response);
  expect(result.status).toBe(200);
  expect(logs).not.toContain("key_invalid");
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
    cache: extra.cache ?? memoryCache(),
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
        { ...extra, cache: untouchedCache() },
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

test("GitHub calendar with an impossible date returns 503", async () => {
  await expectFailure("bad_payload", async (input) => {
    if (String(input).endsWith("/installation")) {
      return Response.json({ id: INSTALLATION_ID });
    }
    if (String(input).includes("/access_tokens")) {
      return Response.json({ token: INSTALL_TOKEN }, { status: 201 });
    }
    return Response.json({
      data: {
        user: {
          contributionsCollection: {
            contributionCalendar: {
              totalContributions: 1,
              weeks: [
                {
                  contributionDays: [
                    githubDay("2026-02-30", 1, "FIRST_QUARTILE"),
                  ],
                },
              ],
            },
          },
        },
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
    cache: untouchedCache(),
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

function assertCacheClean(cache: ReturnType<typeof memoryCache>) {
  expect([...cache.keys]).toEqual([CONTRIBUTIONS_CACHE_KEY]);
  for (const write of cache.writes) {
    expect(write.key).toBe(CONTRIBUTIONS_CACHE_KEY);
    const text = JSON.stringify(write.value);
    assertNoSecrets(text);
    expect(text).not.toContain(CLIENT_ID);
  }
}

test("a later query string or Authorization header reuses one cache key", async () => {
  const nowMs = Date.now();
  const cache = memoryCache(() => nowMs);
  const seen: string[] = [];
  const deps = {
    clientId: CLIENT_ID,
    privateKey: PEM,
    now: () => nowMs,
    cache,
    fetchImpl: happyFetch(nowMs, seen),
  };
  const first = await read(await handleContributions(request(), deps));
  expect(first.status).toBe(200);
  expect(seen).toHaveLength(3);

  const second = await read(
    await handleContributions(
      request("GET", "http://localhost/api/contributions?x=1"),
      deps,
    ),
  );
  const third = await read(
    await handleContributions(
      request("GET", "http://localhost/api/contributions?x=2", {
        Authorization: "Bearer caller-token",
      }),
      deps,
    ),
  );
  expect(second.status).toBe(200);
  expect(third.status).toBe(200);
  expect(seen).toHaveLength(3);
  expect(JSON.parse(second.body)).toEqual(JSON.parse(first.body));
  assertCacheClean(cache);
  const stored = cache.writes.at(-1)?.value;
  expect(stored).toEqual({
    total: 4,
    days: [
      { date: "2026-12-28", count: 0, level: 0 },
      { date: "2026-12-29", count: 1, level: 1 },
      { date: "2026-12-30", count: 3, level: 2 },
    ],
  });
});

test("a failure pauses GitHub until the pause ends", async () => {
  let nowMs = Date.now();
  const cache = memoryCache(() => nowMs);
  let calls = 0;
  const deps = {
    clientId: CLIENT_ID,
    privateKey: PEM,
    now: () => nowMs,
    cache,
    log: (reason: string) => logs.push(reason),
    fetchImpl: async () => {
      calls += 1;
      return new Response("nope", { status: 500 });
    },
  };
  captureLogs();
  expect((await handleContributions(request(), deps)).status).toBe(503);
  expect(calls).toBe(1);
  // The 30-second refresh marker would also block a retry, so step past it
  // and confirm the 5-minute pause is what still holds GitHub off.
  nowMs += 31_000;
  expect((await handleContributions(request(), deps)).status).toBe(503);
  expect(calls).toBe(1);
  nowMs += 269_000;
  expect((await handleContributions(request(), deps)).status).toBe(503);
  expect(calls).toBe(1);
  nowMs += 1;
  expect((await handleContributions(request(), deps)).status).toBe(503);
  expect(calls).toBe(2);
  assertCacheClean(cache);
});

async function pauseAfter(
  headers: HeadersInit,
  fetchTail: (input: string | URL | Request) => Promise<Response> | Response,
) {
  let nowMs = 1_800_000_000_000;
  const cache = memoryCache(() => nowMs);
  let calls = 0;
  const deps = {
    clientId: CLIENT_ID,
    privateKey: PEM,
    now: () => nowMs,
    cache,
    fetchImpl: async (input: string | URL | Request) => {
      calls += 1;
      const tail = await fetchTail(input);
      if (tail) return tail;
      return new Response("limited", { status: 403, headers });
    },
  };
  expect((await handleContributions(request(), deps)).status).toBe(503);
  const pause = cache.writes.find(
    (write) =>
      typeof write.value === "object" &&
      write.value !== null &&
      "pause" in write.value,
  );
  return {
    cache,
    calls: () => calls,
    pause,
    advance: (ms: number) => {
      nowMs += ms;
    },
    retry: () => handleContributions(request(), deps),
  };
}

test("retry-after seconds, HTTP dates, and reset headers lengthen the pause", async () => {
  const seconds = await pauseAfter({ "retry-after": "600" }, async () => {
    return new Response("limited", {
      status: 403,
      headers: { "retry-after": "600" },
    });
  });
  expect(seconds.pause?.ttl).toBe(600);
  seconds.advance(301_000);
  expect((await seconds.retry()).status).toBe(503);
  expect(seconds.calls()).toBe(1);

  const when = new Date(1_800_000_000_000 + 900_000).toUTCString();
  const dated = await pauseAfter({ "retry-after": when }, async () => {
    return new Response("limited", {
      status: 403,
      headers: { "retry-after": when },
    });
  });
  expect(dated.pause?.ttl).toBe(900);

  const reset = String(Math.floor(1_800_000_000_000 / 1000) + 1200);
  const limited = await pauseAfter({}, async () => {
    return new Response("limited", {
      status: 403,
      headers: {
        "x-ratelimit-remaining": "0",
        "x-ratelimit-reset": reset,
      },
    });
  });
  expect(limited.pause?.ttl).toBe(1200);

  const graphql = await pauseAfter({}, async (input) => {
    if (String(input).endsWith("/installation")) {
      return Response.json({ id: INSTALLATION_ID });
    }
    if (String(input).includes("/access_tokens")) {
      return Response.json({ token: INSTALL_TOKEN }, { status: 201 });
    }
    return Response.json(
      { errors: [{ type: "RATE_LIMITED", message: "slow down" }] },
      {
        status: 200,
        headers: {
          "x-ratelimit-remaining": "0",
          "x-ratelimit-reset": reset,
        },
      },
    );
  });
  expect(graphql.pause?.ttl).toBe(1200);
});

test("reset with remaining above zero, invalid waits, and oversized waits", async () => {
  const reset = String(Math.floor(1_800_000_000_000 / 1000) + 5000);
  const ordinary = await pauseAfter({}, async () => {
    return new Response("nope", {
      status: 500,
      headers: {
        "x-ratelimit-remaining": "10",
        "x-ratelimit-reset": reset,
      },
    });
  });
  expect(ordinary.pause?.ttl).toBe(300);

  const invalid = await pauseAfter({}, async () => {
    return new Response("nope", {
      status: 500,
      headers: { "retry-after": "soon", "x-ratelimit-reset": "later" },
    });
  });
  expect(invalid.pause?.ttl).toBe(300);

  const oversized = await pauseAfter({}, async () => {
    return new Response("limited", {
      status: 403,
      headers: { "retry-after": "999999" },
    });
  });
  expect(oversized.pause?.ttl).toBe(86400);
});

test("cache read or write failure returns 503 without calling GitHub", async () => {
  const throwingRead: ContributionsCache = {
    async get() {
      throw new Error("read failed");
    },
    async set() {
      throw new Error("set should not run");
    },
  };
  await expectFailure(
    "cache_unavailable",
    async () => {
      throw new Error("fetch should not run");
    },
    { cache: throwingRead },
  );

  const throwingWrite: ContributionsCache = {
    async get() {
      return null;
    },
    async set() {
      throw new Error("write failed");
    },
  };
  await expectFailure(
    "cache_unavailable",
    async () => {
      throw new Error("fetch should not run");
    },
    { cache: throwingWrite },
  );

  const silent: ContributionsCache = {
    async get() {
      return null;
    },
    async set() {},
  };
  await expectFailure(
    "cache_unavailable",
    async () => {
      throw new Error("fetch should not run");
    },
    { cache: silent },
  );
});

test("a hanging cache ends within the time limit", async () => {
  const started = Date.now();
  await expectFailure(
    "cache_unavailable",
    async () => {
      throw new Error("fetch should not run");
    },
    {
      timeoutMs: 40,
      cache: {
        get: () => new Promise(() => {}),
        set: async () => {},
      },
    },
  );
  expect(Date.now() - started).toBeLessThan(1000);
});

test("a failed final data write still returns 200", async () => {
  const cache = memoryCache();
  const originalSet = cache.set.bind(cache);
  cache.set = async (key, value, options) => {
    if (typeof value === "object" && value !== null && "total" in value) {
      throw new Error("final write failed");
    }
    return originalSet(key, value, options);
  };
  const seen: string[] = [];
  const response = await handleContributions(request(), {
    clientId: CLIENT_ID,
    privateKey: PEM,
    cache,
    fetchImpl: happyFetch(Date.now(), seen),
  });
  expect(response.status).toBe(200);
  expect(seen).toHaveLength(3);
});

test("a second request during a refresh makes no GitHub calls", async () => {
  const cache = memoryCache();
  let calls = 0;
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const deps = {
    clientId: CLIENT_ID,
    privateKey: PEM,
    cache,
    fetchImpl: async (input: string | URL | Request, init?: RequestInit) => {
      calls += 1;
      await gate;
      return happyFetch(Date.now(), [])(input, init);
    },
  };
  const first = handleContributions(request(), deps);
  const started = Date.now();
  while (calls === 0 && Date.now() - started < 1000) {
    await Bun.sleep(5);
  }
  expect(calls).toBeGreaterThan(0);
  const before = calls;
  const second = await read(await handleContributions(request(), deps));
  expect(second.status).toBe(503);
  expect(calls).toBe(before);
  release?.();
  expect((await first).status).toBe(200);
});

function hangUntilAbort(init?: RequestInit): Promise<Response> {
  return new Promise((_, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
    });
  });
}

async function expectHangPause(
  hang: (
    input: string | URL | Request,
    init?: RequestInit,
  ) => Promise<Response>,
) {
  let nowMs = Date.now();
  const cache = memoryCache(() => nowMs);
  let calls = 0;
  const deps = {
    clientId: CLIENT_ID,
    privateKey: PEM,
    now: () => nowMs,
    cache,
    timeoutMs: 30,
    log: (reason: string) => logs.push(reason),
    fetchImpl: async (input: string | URL | Request, init?: RequestInit) => {
      calls += 1;
      return hang(input, init);
    },
  };
  captureLogs();
  const result = await read(await handleContributions(request(), deps));
  expect(result.status).toBe(503);
  expect(result.cache).toBe("no-store");
  expect(JSON.parse(result.body)).toEqual({
    error: "Contributions unavailable",
  });
  expect(logs).toEqual(["upstream_error"]);
  expect(cache.writes.at(-1)).toEqual({
    key: CONTRIBUTIONS_CACHE_KEY,
    value: { pause: true },
    ttl: 300,
  });
  const afterFirst = calls;
  expect(afterFirst).toBeGreaterThan(0);
  expect((await handleContributions(request(), deps)).status).toBe(503);
  expect(calls).toBe(afterFirst);
  nowMs += 31_000;
  expect((await handleContributions(request(), deps)).status).toBe(503);
  expect(calls).toBe(afterFirst);
  nowMs += 269_001;
  expect((await handleContributions(request(), deps)).status).toBe(503);
  expect(calls).toBeGreaterThan(afterFirst);
}

test("a hung first GitHub call still saves the five-minute pause", async () => {
  await expectHangPause((_input, init) => hangUntilAbort(init));
});

test("a hung GraphQL call still saves the five-minute pause", async () => {
  await expectHangPause(async (input, init) => {
    if (String(input).endsWith("/installation")) {
      return Response.json({ id: INSTALLATION_ID });
    }
    if (String(input).includes("/access_tokens")) {
      return Response.json({ token: INSTALL_TOKEN }, { status: 201 });
    }
    return hangUntilAbort(init);
  });
});

test("a success just before the deadline still stores the calendar", async () => {
  const realNow = Date.now;
  let skew = 0;
  Date.now = () => realNow() + skew;
  try {
    const cache = memoryCache();
    const seen: string[] = [];
    const response = await handleContributions(request(), {
      clientId: CLIENT_ID,
      privateKey: PEM,
      cache,
      timeoutMs: 8000,
      fetchImpl: async (input, init) => {
        const result = await happyFetch(realNow(), seen)(input, init);
        if (String(input).endsWith("/graphql")) skew = 8001;
        return result;
      },
    });
    expect(response.status).toBe(200);
    expect(cache.writes.at(-1)).toEqual({
      key: CONTRIBUTIONS_CACHE_KEY,
      value: {
        total: 4,
        days: [
          { date: "2026-12-28", count: 0, level: 0 },
          { date: "2026-12-29", count: 1, level: 1 },
          { date: "2026-12-30", count: 3, level: 2 },
        ],
      },
      ttl: 3600,
    });
  } finally {
    Date.now = realNow;
  }
});

test("a hanging final cache write ends on its own limit", async () => {
  const dataCache = memoryCache();
  const dataSet = dataCache.set.bind(dataCache);
  dataCache.set = async (key, value, options) => {
    if (typeof value === "object" && value !== null && "total" in value) {
      return new Promise(() => {});
    }
    return dataSet(key, value, options);
  };
  const dataStarted = Date.now();
  const dataResponse = await handleContributions(request(), {
    clientId: CLIENT_ID,
    privateKey: PEM,
    cache: dataCache,
    cacheWriteTimeoutMs: 40,
    fetchImpl: happyFetch(Date.now(), []),
  });
  expect(dataResponse.status).toBe(200);
  expect(Date.now() - dataStarted).toBeLessThan(1000);

  const pauseCache = memoryCache();
  const pauseSet = pauseCache.set.bind(pauseCache);
  pauseCache.set = async (key, value, options) => {
    if (typeof value === "object" && value !== null && "pause" in value) {
      return new Promise(() => {});
    }
    return pauseSet(key, value, options);
  };
  const pauseStarted = Date.now();
  const pauseResponse = await handleContributions(request(), {
    clientId: CLIENT_ID,
    privateKey: PEM,
    cache: pauseCache,
    cacheWriteTimeoutMs: 40,
    log: (reason) => logs.push(reason),
    fetchImpl: async () => new Response("nope", { status: 500 }),
  });
  expect(pauseResponse.status).toBe(503);
  expect(Date.now() - pauseStarted).toBeLessThan(1000);
});

test("malformed stored data is never served", async () => {
  const cache = memoryCache();
  cache.seed({
    total: 99,
    days: [{ date: "2026-12-30", count: 1, level: 1, repo: REPO }],
  });
  const seen: string[] = [];
  const response = await handleContributions(request(), {
    clientId: CLIENT_ID,
    privateKey: PEM,
    cache,
    fetchImpl: happyFetch(Date.now(), seen),
  });
  const result = await read(response);
  expect(result.status).toBe(200);
  expect(JSON.parse(result.body).total).toBe(4);
  expect(result.body).not.toContain(REPO);
  expect(seen).toHaveLength(3);
  assertCacheClean(cache);
});

test("stored payload with an impossible calendar date is never served", async () => {
  const cache = memoryCache();
  cache.seed({
    total: 1,
    days: [{ date: "2026-02-30", count: 1, level: 1 }],
  });
  const seen: string[] = [];
  const response = await handleContributions(request(), {
    clientId: CLIENT_ID,
    privateKey: PEM,
    cache,
    fetchImpl: happyFetch(Date.now(), seen),
  });
  const result = await read(response);
  expect(result.status).toBe(200);
  expect(JSON.parse(result.body).total).toBe(4);
  expect(result.body).not.toContain("2026-02-30");
  expect(seen).toHaveLength(3);
  assertCacheClean(cache);
});
