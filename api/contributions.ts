import { createPrivateKey, createSign } from "node:crypto";
import { getCache } from "@vercel/functions";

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
const CACHE_WRITE_TIMEOUT_MS = 1000;
const API_VERSION = "2026-03-10";
// Fixed key: Hobby shares one runtime cache across the team, and entries
// survive deployments. Nothing from the request is part of the key.
export const CONTRIBUTIONS_CACHE_KEY = "moster-dev:contributions:v1";
const REFRESH_TTL_S = 30;
const DATA_TTL_S = 3600;
const PAUSE_TTL_S = 300;
const PAUSE_CAP_S = 86400;
// CDN: fresh for 1 hour, then stale for up to 23 more hours while it
// revalidates, so a response can be about a day old. The runtime cache holds
// the same payload for 1 hour, so a CDN miss usually skips GitHub. A failed
// refresh pauses GitHub for at least 5 minutes.
const SUCCESS_CACHE =
  "public, max-age=0, s-maxage=3600, stale-while-revalidate=82800";
const GENERIC_ERROR = { error: "Contributions unavailable" };
const REFRESH_MARKER = { refresh: true };
const PAUSE_MARKER = { pause: true };

type Reason =
  | "config_missing"
  | "key_invalid"
  | "app_rejected"
  | "upstream_error"
  | "bad_payload"
  | "cache_unavailable";

type Day = { date: string; count: number; level: 0 | 1 | 2 | 3 | 4 };

export type ContributionsPayload = { total: number; days: Day[] };

type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type ContributionsCache = {
  get: (key: string) => Promise<unknown>;
  set: (
    key: string,
    value: unknown,
    options?: { ttl?: number },
  ) => Promise<void>;
};

type Deps = {
  fetchImpl?: FetchLike;
  timeoutMs?: number;
  clientId?: string | undefined;
  privateKey?: string | undefined;
  now?: () => number;
  cache?: ContributionsCache;
  cacheWriteTimeoutMs?: number;
  log?: (reason: Reason) => void;
};

class Fail extends Error {
  reason: Reason;
  headers?: Headers;
  constructor(reason: Reason, headers?: Headers) {
    super(reason);
    this.reason = reason;
    this.headers = headers;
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

function onlyKeys(value: Record<string, unknown>, keys: string[]): boolean {
  const actual = Object.keys(value);
  return actual.length === keys.length && keys.every((key) => key in value);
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

async function withDeadline<T>(
  deadline: number,
  work: () => Promise<T>,
  reason: Reason,
): Promise<T> {
  const remaining = deadline - Date.now();
  if (remaining <= 0) throw new Fail(reason);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work(),
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Fail(reason)), remaining);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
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
    throw new Fail("upstream_error", response.headers);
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
    throw new Fail("bad_payload", response.headers);
  }
}

function isCalendarDate(iso: string): boolean {
  if (!DATE.test(iso)) return false;
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

function parseDay(value: unknown): Day | null {
  if (!isRecord(value) || !onlyKeys(value, ["date", "count", "level"])) {
    return null;
  }
  if (typeof value.date !== "string" || !isCalendarDate(value.date)) {
    return null;
  }
  if (
    typeof value.count !== "number" ||
    !Number.isInteger(value.count) ||
    value.count < 0
  ) {
    return null;
  }
  if (
    value.level !== 0 &&
    value.level !== 1 &&
    value.level !== 2 &&
    value.level !== 3 &&
    value.level !== 4
  ) {
    return null;
  }
  return { date: value.date, count: value.count, level: value.level };
}

function parseStoredPayload(value: unknown): ContributionsPayload | null {
  if (!isRecord(value) || !onlyKeys(value, ["total", "days"])) return null;
  if (
    typeof value.total !== "number" ||
    !Number.isInteger(value.total) ||
    value.total < 0 ||
    !Array.isArray(value.days) ||
    value.days.length === 0
  ) {
    return null;
  }
  const days: Day[] = [];
  for (const day of value.days) {
    const parsed = parseDay(day);
    if (!parsed) return null;
    days.push(parsed);
  }
  return { total: value.total, days };
}

function isMarker(value: unknown, key: "refresh" | "pause"): boolean {
  return isRecord(value) && onlyKeys(value, [key]) && value[key] === true;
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
      if (typeof day.date !== "string" || !isCalendarDate(day.date)) {
        return null;
      }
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

function retryAfterSeconds(value: string | null, nowMs: number): number | null {
  if (!value) return null;
  if (/^\d+$/.test(value)) {
    const seconds = Number(value);
    return Number.isSafeInteger(seconds) ? seconds : null;
  }
  const at = Date.parse(value);
  if (!Number.isFinite(at)) return null;
  const seconds = Math.ceil((at - nowMs) / 1000);
  return seconds > 0 ? seconds : null;
}

function resetWaitSeconds(headers: Headers, nowMs: number): number | null {
  if (headers.get("x-ratelimit-remaining") !== "0") return null;
  const reset = headers.get("x-ratelimit-reset");
  if (!reset || !/^\d+$/.test(reset)) return null;
  const epoch = Number(reset);
  if (!Number.isSafeInteger(epoch)) return null;
  const seconds = epoch - Math.floor(nowMs / 1000);
  return seconds > 0 ? seconds : null;
}

function pauseTtl(headers: Headers | undefined, nowMs: number): number {
  let ttl = PAUSE_TTL_S;
  if (headers) {
    const retry = retryAfterSeconds(headers.get("retry-after"), nowMs);
    if (retry !== null) ttl = Math.max(ttl, retry);
    const reset = resetWaitSeconds(headers, nowMs);
    if (reset !== null) ttl = Math.max(ttl, reset);
  }
  return Math.min(ttl, PAUSE_CAP_S);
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
  if (installation.status !== 200) {
    throw new Fail(appCallReason(installation), installation.headers);
  }
  const installationBody = await readJson(installation);
  if (
    !isRecord(installationBody) ||
    typeof installationBody.id !== "number" ||
    !Number.isInteger(installationBody.id) ||
    installationBody.id <= 0
  ) {
    throw new Fail("bad_payload", installation.headers);
  }

  const minted = await githubFetch(
    fetchImpl,
    `${GITHUB_API}/app/installations/${installationBody.id}/access_tokens`,
    { method: "POST", headers: githubHeaders(jwt) },
    deadline,
  );
  if (minted.status !== 201) {
    throw new Fail(appCallReason(minted), minted.headers);
  }
  const mintedBody = await readJson(minted);
  if (
    !isRecord(mintedBody) ||
    typeof mintedBody.token !== "string" ||
    mintedBody.token.trim() === ""
  ) {
    throw new Fail("bad_payload", minted.headers);
  }
  return mintedBody.token;
}

async function loadCalendar(
  fetchImpl: FetchLike,
  clientId: string,
  privateKey: string,
  nowMs: number,
  deadline: number,
): Promise<ContributionsPayload> {
  const jwt = signAppJwt(clientId, privateKey, nowMs);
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

  if (response.status === 401) throw new Fail("app_rejected", response.headers);
  if (response.status === 403 && isRateLimit(response)) {
    throw new Fail("upstream_error", response.headers);
  }
  if (response.status !== 200) {
    throw new Fail("upstream_error", response.headers);
  }

  const payload = await readJson(response);
  if (isRecord(payload) && Array.isArray(payload.errors)) {
    const rejected = payload.errors.some((error) => {
      if (!isRecord(error) || typeof error.type !== "string") return false;
      return error.type === "UNAUTHORIZED" || error.type === "FORBIDDEN";
    });
    throw new Fail(rejected ? "app_rejected" : "bad_payload", response.headers);
  }

  const parsed = parseCalendar(payload);
  if (!parsed) throw new Fail("bad_payload", response.headers);
  return parsed;
}

async function cacheGet(
  cache: ContributionsCache,
  deadline: number,
): Promise<unknown> {
  try {
    return await withDeadline(
      deadline,
      () => cache.get(CONTRIBUTIONS_CACHE_KEY),
      "cache_unavailable",
    );
  } catch (error) {
    if (error instanceof Fail) throw error;
    throw new Fail("cache_unavailable");
  }
}

async function cacheSet(
  cache: ContributionsCache,
  value: unknown,
  ttl: number,
  deadline: number,
): Promise<void> {
  try {
    await withDeadline(
      deadline,
      () => cache.set(CONTRIBUTIONS_CACHE_KEY, value, { ttl }),
      "cache_unavailable",
    );
  } catch (error) {
    if (error instanceof Fail) throw error;
    throw new Fail("cache_unavailable");
  }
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
  const cacheWriteTimeoutMs =
    deps.cacheWriteTimeoutMs ?? CACHE_WRITE_TIMEOUT_MS;
  // Cache reads, the refresh marker, and GitHub share this deadline.
  // The pause or data write after GitHub gets its own limit below.
  const deadline = Date.now() + timeoutMs;
  const now = deps.now ?? Date.now;
  const cache = deps.cache ?? getCache();

  let stored: unknown;
  try {
    stored = await cacheGet(cache, deadline);
  } catch {
    return fail("cache_unavailable", log);
  }

  const cached = parseStoredPayload(stored);
  if (cached) return json(cached, 200, SUCCESS_CACHE);
  if (isMarker(stored, "pause") || isMarker(stored, "refresh")) {
    return fail(
      isMarker(stored, "pause") ? "upstream_error" : "cache_unavailable",
      log,
    );
  }

  // The runtime cache client turns read and write errors into a miss, and a
  // paused Hobby cache can look empty too. Prove the write before calling GitHub.
  try {
    await cacheSet(cache, REFRESH_MARKER, REFRESH_TTL_S, deadline);
    const confirmed = await cacheGet(cache, deadline);
    if (!isMarker(confirmed, "refresh")) {
      return fail("cache_unavailable", log);
    }
  } catch {
    return fail("cache_unavailable", log);
  }

  try {
    const parsed = await loadCalendar(
      fetchImpl,
      clientId.trim(),
      privateKey.trim(),
      now(),
      deadline,
    );
    try {
      // Own 1-second limit, started now, so a GitHub call that used the
      // 8-second budget can still store the result.
      await cacheSet(
        cache,
        parsed,
        DATA_TTL_S,
        Date.now() + cacheWriteTimeoutMs,
      );
    } catch {
      // The 30-second refresh marker still limits repeats if this write fails.
    }
    return json(parsed, 200, SUCCESS_CACHE);
  } catch (error) {
    const reason = error instanceof Fail ? error.reason : "upstream_error";
    const headers = error instanceof Fail ? error.headers : undefined;
    try {
      await cacheSet(
        cache,
        PAUSE_MARKER,
        pauseTtl(headers, now()),
        Date.now() + cacheWriteTimeoutMs,
      );
    } catch {
      // Still return the generic failure if the pause cannot be stored.
    }
    return fail(reason, log);
  }
}

export async function GET(request: Request): Promise<Response> {
  return handleContributions(request);
}
