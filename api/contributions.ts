import { createPrivateKey, createSign } from "node:crypto";

const GITHUB_API = "https://api.github.com";
const INSTALLATION_URL = `${GITHUB_API}/users/jlvmoster/installation`;
const GITHUB_GRAPHQL = `${GITHUB_API}/graphql`;
const LOGIN = "jlvmoster";
const QUERY = `query {
  user(login: "${LOGIN}") {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}`;

const LEVELS = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
} as const;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIMEOUT_MS = 8000;
const API_VERSION = "2026-03-10";
// Fresh for 1 hour, then stale for 23 more hours while the CDN revalidates.
// A revoked or expired token therefore surfaces as a 503 within about a day.
const SUCCESS_CACHE =
  "public, max-age=0, s-maxage=3600, stale-while-revalidate=82800";
const GENERIC_ERROR = { error: "Contributions unavailable" };

type Reason =
  | "config_missing"
  | "key_invalid"
  | "app_rejected"
  | "upstream_error"
  | "bad_payload";

type Day = { date: string; count: number; level: 0 | 1 | 2 | 3 | 4 };

export type ContributionsPayload = { total: number; days: Day[] };

type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

type Deps = {
  fetchImpl?: FetchLike;
  timeoutMs?: number;
  clientId?: string | undefined;
  privateKey?: string | undefined;
  now?: () => number;
  log?: (reason: Reason) => void;
};

class Fail extends Error {
  reason: Reason;
  constructor(reason: Reason) {
    super(reason);
    this.reason = reason;
  }
}

function json(body: unknown, status: number, cacheControl: string): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": cacheControl,
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

function fail(reason: Reason, log: (reason: Reason) => void): Response {
  log(reason);
  return json(GENERIC_ERROR, 503, "no-store");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function normalizePem(value: string): string {
  return value.includes("\\n") ? value.replace(/\\n/g, "\n") : value;
}

function base64url(value: string | Buffer): string {
  return Buffer.from(value).toString("base64url");
}

function signAppJwt(clientId: string, pem: string, nowMs: number): string {
  let key: ReturnType<typeof createPrivateKey>;
  try {
    key = createPrivateKey(normalizePem(pem));
  } catch {
    throw new Fail("key_invalid");
  }
  const now = Math.floor(nowMs / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64url(
    JSON.stringify({ iat: now - 60, exp: now + 540, iss: clientId }),
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${payload}`);
  try {
    return `${header}.${payload}.${signer.sign(key).toString("base64url")}`;
  } catch {
    throw new Fail("key_invalid");
  }
}

function isRateLimit(response: Response): boolean {
  return (
    response.headers.get("x-ratelimit-remaining") === "0" ||
    response.headers.has("retry-after")
  );
}

function appCallReason(response: Response): Reason {
  if (response.status === 403 && isRateLimit(response)) return "upstream_error";
  if (
    response.status === 401 ||
    response.status === 403 ||
    response.status === 404
  ) {
    return "app_rejected";
  }
  return "upstream_error";
}

async function githubFetch(
  fetchImpl: FetchLike,
  url: string,
  init: RequestInit,
  deadline: number,
): Promise<Response> {
  const remaining = deadline - Date.now();
  if (remaining <= 0) throw new Fail("upstream_error");
  let response: Response;
  try {
    response = await fetchImpl(url, {
      ...init,
      redirect: "manual",
      signal: AbortSignal.timeout(remaining),
    });
  } catch {
    throw new Fail("upstream_error");
  }
  if (response.status >= 300 && response.status < 400) {
    throw new Fail("upstream_error");
  }
  return response;
}

function githubHeaders(credential: string): HeadersInit {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${credential}`,
    "X-GitHub-Api-Version": API_VERSION,
    "User-Agent": "moster.dev",
  };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new Fail("bad_payload");
  }
}

function parseCalendar(payload: unknown): ContributionsPayload | null {
  if (!isRecord(payload)) return null;
  if (Array.isArray(payload.errors) && payload.errors.length > 0) return null;
  const data = payload.data;
  if (!isRecord(data) || !isRecord(data.user)) return null;
  const collection = data.user.contributionsCollection;
  if (!isRecord(collection) || !isRecord(collection.contributionCalendar)) {
    return null;
  }
  const calendar = collection.contributionCalendar;
  if (
    typeof calendar.totalContributions !== "number" ||
    !Number.isInteger(calendar.totalContributions) ||
    calendar.totalContributions < 0 ||
    !Array.isArray(calendar.weeks)
  ) {
    return null;
  }

  const days: Day[] = [];
  for (const week of calendar.weeks) {
    if (!isRecord(week) || !Array.isArray(week.contributionDays)) return null;
    for (const day of week.contributionDays) {
      if (!isRecord(day)) return null;
      if (typeof day.date !== "string" || !DATE.test(day.date)) return null;
      if (
        typeof day.contributionCount !== "number" ||
        !Number.isInteger(day.contributionCount) ||
        day.contributionCount < 0
      ) {
        return null;
      }
      if (
        typeof day.contributionLevel !== "string" ||
        !(day.contributionLevel in LEVELS)
      ) {
        return null;
      }
      days.push({
        date: day.date,
        count: day.contributionCount,
        level: LEVELS[day.contributionLevel as keyof typeof LEVELS],
      });
    }
  }
  if (days.length === 0) return null;
  days.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return { total: calendar.totalContributions, days };
}

async function installationToken(
  fetchImpl: FetchLike,
  jwt: string,
  deadline: number,
): Promise<string> {
  const installation = await githubFetch(
    fetchImpl,
    INSTALLATION_URL,
    { method: "GET", headers: githubHeaders(jwt) },
    deadline,
  );
  if (installation.status !== 200) throw new Fail(appCallReason(installation));
  const installationBody = await readJson(installation);
  if (
    !isRecord(installationBody) ||
    typeof installationBody.id !== "number" ||
    !Number.isInteger(installationBody.id) ||
    installationBody.id <= 0
  ) {
    throw new Fail("bad_payload");
  }

  const minted = await githubFetch(
    fetchImpl,
    `${GITHUB_API}/app/installations/${installationBody.id}/access_tokens`,
    { method: "POST", headers: githubHeaders(jwt) },
    deadline,
  );
  if (minted.status !== 201) throw new Fail(appCallReason(minted));
  const mintedBody = await readJson(minted);
  if (
    !isRecord(mintedBody) ||
    typeof mintedBody.token !== "string" ||
    mintedBody.token.trim() === ""
  ) {
    throw new Fail("bad_payload");
  }
  return mintedBody.token;
}

export async function handleContributions(
  request: Request,
  deps: Deps = {},
): Promise<Response> {
  const log = deps.log ?? ((reason: Reason) => console.error(reason));
  if (request.method !== "GET") {
    return json({ error: "Method not allowed" }, 405, "no-store");
  }

  const clientId = deps.clientId ?? process.env.CONTRIBUTIONS_APP_CLIENT_ID;
  const privateKey =
    deps.privateKey ?? process.env.CONTRIBUTIONS_APP_PRIVATE_KEY;
  if (
    typeof clientId !== "string" ||
    clientId.trim() === "" ||
    typeof privateKey !== "string" ||
    privateKey.trim() === ""
  ) {
    return fail("config_missing", log);
  }

  const fetchImpl = deps.fetchImpl ?? fetch;
  const timeoutMs = deps.timeoutMs ?? TIMEOUT_MS;
  const deadline = Date.now() + timeoutMs;
  const now = deps.now ?? Date.now;

  try {
    const jwt = signAppJwt(clientId.trim(), privateKey, now());
    const token = await installationToken(fetchImpl, jwt, deadline);
    const response = await githubFetch(
      fetchImpl,
      GITHUB_GRAPHQL,
      {
        method: "POST",
        headers: {
          ...githubHeaders(token),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query: QUERY }),
      },
      deadline,
    );

    if (response.status === 401) throw new Fail("app_rejected");
    if (response.status === 403 && isRateLimit(response)) {
      throw new Fail("upstream_error");
    }
    if (response.status !== 200) throw new Fail("upstream_error");

    const payload = await readJson(response);
    if (isRecord(payload) && Array.isArray(payload.errors)) {
      const rejected = payload.errors.some((error) => {
        if (!isRecord(error) || typeof error.type !== "string") return false;
        return error.type === "UNAUTHORIZED" || error.type === "FORBIDDEN";
      });
      throw new Fail(rejected ? "app_rejected" : "bad_payload");
    }

    const parsed = parseCalendar(payload);
    if (!parsed) throw new Fail("bad_payload");
    return json(parsed, 200, SUCCESS_CACHE);
  } catch (error) {
    const reason = error instanceof Fail ? error.reason : "upstream_error";
    return fail(reason, log);
  }
}

export async function GET(request: Request): Promise<Response> {
  return handleContributions(request);
}
