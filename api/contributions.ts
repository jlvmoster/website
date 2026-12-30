const GITHUB_GRAPHQL = "https://api.github.com/graphql";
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
// Fresh for 1 hour, then stale for 23 more hours while the CDN revalidates.
// A revoked or expired token therefore surfaces as a 503 within about a day.
const SUCCESS_CACHE =
  "public, max-age=0, s-maxage=3600, stale-while-revalidate=82800";
const GENERIC_ERROR = { error: "Contributions unavailable" };

type Reason =
  "token_missing" | "token_rejected" | "upstream_error" | "bad_payload";

type Day = { date: string; count: number; level: 0 | 1 | 2 | 3 | 4 };

export type ContributionsPayload = { total: number; days: Day[] };

type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

type Deps = {
  fetchImpl?: FetchLike;
  timeoutMs?: number;
  token?: string | undefined;
  log?: (reason: Reason) => void;
};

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

export async function handleContributions(
  request: Request,
  deps: Deps = {},
): Promise<Response> {
  const log = deps.log ?? ((reason: Reason) => console.error(reason));
  if (request.method !== "GET") {
    return json({ error: "Method not allowed" }, 405, "no-store");
  }

  const token = deps.token ?? process.env.GITHUB_CONTRIBUTIONS_TOKEN;
  if (typeof token !== "string" || token.trim() === "") {
    return fail("token_missing", log);
  }

  const fetchImpl = deps.fetchImpl ?? fetch;
  const timeoutMs = deps.timeoutMs ?? TIMEOUT_MS;
  let response: Response;
  try {
    response = await fetchImpl(GITHUB_GRAPHQL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": "moster.dev",
      },
      body: JSON.stringify({ query: QUERY }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return fail("upstream_error", log);
  }

  if (response.status === 401) return fail("token_rejected", log);
  if (response.status === 403 || response.status === 429) {
    return fail("upstream_error", log);
  }
  if (response.status !== 200) return fail("upstream_error", log);

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return fail("bad_payload", log);
  }

  if (isRecord(payload) && Array.isArray(payload.errors)) {
    const rejected = payload.errors.some((error) => {
      if (!isRecord(error) || typeof error.type !== "string") return false;
      return error.type === "UNAUTHORIZED" || error.type === "FORBIDDEN";
    });
    return fail(rejected ? "token_rejected" : "bad_payload", log);
  }

  const parsed = parseCalendar(payload);
  if (!parsed) return fail("bad_payload", log);
  return json(parsed, 200, SUCCESS_CACHE);
}

export async function GET(request: Request): Promise<Response> {
  return handleContributions(request);
}
