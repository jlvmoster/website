import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { clsx } from "../../lib/clsx";
import {
  type ContributionDay,
  type Contributions,
  contributionLabel,
  formatCalendarDate,
  groupWeeks,
  parseContributions,
  weekdaySunday0,
  weekMonthLabel,
} from "../../lib/contributions";
import { Container } from "../Container";

const LEVEL_CLASS = [
  "bg-zinc-200 dark:bg-zinc-700",
  "bg-accent/25 dark:bg-accent/30",
  "bg-accent/45 dark:bg-accent/50",
  "bg-accent/70 dark:bg-accent/75",
  "bg-accent",
] as const;

const WEEKDAYS = [
  { id: "sun", label: "" },
  { id: "mon", label: "Mon" },
  { id: "tue", label: "" },
  { id: "wed", label: "Wed" },
  { id: "thu", label: "" },
  { id: "fri", label: "Fri" },
  { id: "sat", label: "" },
] as const;

type Status = "loading" | "ready" | "error";

// `/api/contributions` allows 8s of work plus 1s for a cache write. 15s leaves
// room for cold start and the browser round trip, then shows the retry message.
export const CONTRIBUTIONS_TIMEOUT_MS = 15_000;

const CARD_CLASS =
  "mt-3 max-w-full overflow-hidden rounded-2xl border border-zinc-100 bg-zinc-50/40 p-3 sm:p-4 dark:border-zinc-700/40 dark:bg-zinc-800/20";

const SKELETON_TONE = "bg-zinc-200 motion-safe:animate-pulse dark:bg-zinc-700";
const SKELETON_WEEKS = Array.from({ length: 53 }, (_, week) => `week-${week}`);

function scrollToLatest(node: HTMLElement) {
  node.scrollLeft = node.scrollWidth;
}

function maxScroll(node: HTMLElement) {
  return node.scrollWidth - node.clientWidth;
}

function atLatest(node: HTMLElement) {
  return maxScroll(node) - node.scrollLeft <= 1;
}

// Month names overflow their 10px week columns, so a clipped label can only be
// detected from the painted text box. CSS cannot hide that overflow by itself.
function syncMonthLabels(node: HTMLElement) {
  const bounds = node.getBoundingClientRect();
  for (const label of node.querySelectorAll<HTMLElement>(
    "[data-month-label]",
  )) {
    const range = document.createRange();
    range.selectNodeContents(label);
    const text = range.getBoundingClientRect();
    const fullyVisible =
      text.width > 0 &&
      text.left >= bounds.left - 0.5 &&
      text.right <= bounds.right + 0.5;
    label.style.visibility = fullyVisible ? "visible" : "hidden";
  }
}

function Cell({ day }: { day: ContributionDay }) {
  return (
    <span
      title={contributionLabel(day)}
      className={clsx(
        "block h-[10px] w-[10px] rounded-[2px] sm:h-[11px] sm:w-[11px]",
        LEVEL_CLASS[day.level],
      )}
    >
      <span className="sr-only">{contributionLabel(day)}</span>
    </span>
  );
}

function WeekdayLabels() {
  return (
    <div
      aria-hidden="true"
      className="flex w-7 flex-none flex-col gap-[3px] pt-5 text-[10px] leading-none text-zinc-500 dark:text-zinc-400"
    >
      {WEEKDAYS.map((day) => (
        <span key={day.id} className="flex h-[10px] items-center sm:h-[11px]">
          {day.label}
        </span>
      ))}
    </div>
  );
}

function GraphFooter({ range }: { range: string | null }) {
  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-zinc-500 dark:text-zinc-400">
      <p>{range}</p>
      <p className="sm:hidden">← Scroll for earlier weeks</p>
      <div className="ml-auto flex items-center gap-1.5">
        <span>Less</span>
        {LEVEL_CLASS.map((tone) => (
          <span
            key={tone}
            aria-hidden="true"
            className={clsx("h-[10px] w-[10px] rounded-[2px]", tone)}
          />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}

function ActivityHeading() {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <h2
        id="github-activity-heading"
        className="text-sm font-semibold text-zinc-800 dark:text-zinc-100"
      >
        GitHub activity
      </h2>
      <a
        href="https://github.com/jlvmoster"
        target="_blank"
        rel="noopener noreferrer"
        className="cursor-pointer text-sm font-medium text-zinc-600 transition-colors duration-200 ease-out hover:text-accent focus-visible:text-accent dark:text-zinc-400"
      >
        @jlvmoster
        <span aria-hidden="true"> ↗</span>
      </a>
    </div>
  );
}

export function ContributionGraph({ data }: { data: Contributions }) {
  const scroller = useRef<HTMLElement>(null);
  const intent = useRef({ pinnedToLatest: true, savedScrollLeft: 0 });
  const weeks = groupWeeks(data.days);
  const first = data.days[0]?.date;
  const last = data.days[data.days.length - 1]?.date;
  const range =
    first && last
      ? `${formatCalendarDate(first)} – ${formatCalendarDate(last)}`
      : null;

  useLayoutEffect(() => {
    const node = scroller.current;
    if (!node) return;
    scrollToLatest(node);
    syncMonthLabels(node);
    intent.current = { pinnedToLatest: true, savedScrollLeft: node.scrollLeft };

    // Keep the visitor's last real scroll. A resize can clamp scrollLeft to the
    // new maximum and fire scroll; that clamp is not a choice of newest weeks.
    let lastMax = maxScroll(node);
    let holdIntent = false;
    let heldScrollLeft = node.scrollLeft;

    const rememberVisitorScroll = () => {
      intent.current.savedScrollLeft = node.scrollLeft;
      intent.current.pinnedToLatest = atLatest(node);
      heldScrollLeft = intent.current.savedScrollLeft;
    };

    const onScroll = () => {
      syncMonthLabels(node);
      if (Math.abs(maxScroll(node) - lastMax) > 0.5) return;
      if (holdIntent && Math.abs(node.scrollLeft - heldScrollLeft) <= 1) return;
      holdIntent = false;
      rememberVisitorScroll();
    };

    const onResize = () => {
      const currentMax = maxScroll(node);
      if (Math.abs(currentMax - lastMax) > 0.5) {
        if (intent.current.pinnedToLatest) scrollToLatest(node);
        else
          node.scrollLeft = Math.min(
            intent.current.savedScrollLeft,
            Math.max(0, currentMax),
          );
        lastMax = currentMax;
        holdIntent = true;
        heldScrollLeft = node.scrollLeft;
        if (intent.current.pinnedToLatest)
          intent.current.savedScrollLeft = node.scrollLeft;
      }
      syncMonthLabels(node);
    };

    node.addEventListener("scroll", onScroll);
    const resize = new ResizeObserver(onResize);
    resize.observe(node);
    return () => {
      node.removeEventListener("scroll", onScroll);
      resize.disconnect();
    };
  }, []);

  return (
    <section aria-labelledby="github-activity-heading">
      <ActivityHeading />
      <div className={CARD_CLASS}>
        <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
          {data.total.toLocaleString("en-US")} contributions in the last year
        </p>
        <div className="mt-3 flex min-w-0 max-w-full gap-2 overflow-visible">
          <WeekdayLabels />
          {/* Scrollable region must be a tab stop so keyboard users can pan weeks. */}
          <section
            ref={scroller}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users must focus the overflow area to scroll weeks
            tabIndex={0}
            aria-label="GitHub contribution graph, scroll for earlier weeks"
            className="w-0 min-w-0 flex-1 overflow-x-auto overscroll-x-contain px-1 pb-1"
            onPointerDown={(event) => {
              event.currentTarget.setAttribute("data-pointer-focus", "");
            }}
            onBlur={(event) => {
              event.currentTarget.removeAttribute("data-pointer-focus");
            }}
            onKeyDown={(event) => {
              event.currentTarget.removeAttribute("data-pointer-focus");
              const node = scroller.current;
              if (!node) return;
              if (event.key === "ArrowRight") {
                event.preventDefault();
                node.scrollLeft += 48;
              } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                node.scrollLeft -= 48;
              } else if (event.key === "Home") {
                event.preventDefault();
                node.scrollLeft = 0;
              } else if (event.key === "End") {
                event.preventDefault();
                scrollToLatest(node);
              } else {
                return;
              }
              intent.current.savedScrollLeft = node.scrollLeft;
              intent.current.pinnedToLatest = atLatest(node);
            }}
          >
            <div className="flex min-w-full flex-col lg:w-full">
              <div className="mb-1 flex h-4 gap-[3px] text-[10px] leading-none text-zinc-500 lg:w-full lg:justify-between dark:text-zinc-400">
                {weeks.map((week, index) => {
                  const label = weekMonthLabel(week, weeks[index - 1]);
                  return (
                    <span
                      key={week[0]?.date}
                      data-month-label={label ? "" : undefined}
                      className="w-[10px] flex-none overflow-visible whitespace-nowrap sm:w-[11px]"
                    >
                      {label ?? ""}
                    </span>
                  );
                })}
              </div>
              <div className="flex gap-[3px] lg:w-full lg:justify-between">
                {weeks.map((week) => (
                  <div key={week[0]?.date} className="flex flex-col gap-[3px]">
                    {WEEKDAYS.map((slot, weekday) => {
                      const day = week.find(
                        (item) => weekdaySunday0(item.date) === weekday,
                      );
                      return day ? (
                        <Cell key={day.date} day={day} />
                      ) : (
                        <span
                          key={`${week[0]?.date}-${slot.id}`}
                          className="block h-[10px] w-[10px] sm:h-[11px] sm:w-[11px]"
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
        <GraphFooter range={range} />
      </div>
    </section>
  );
}

function GraphBodyPlaceholder() {
  return (
    <>
      <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
        1,690 contributions in the last year
      </p>
      <div className="mt-3 flex min-w-0 max-w-full gap-2 overflow-visible">
        <WeekdayLabels />
        <div className="w-0 min-w-0 flex-1 overflow-x-auto px-1 pb-1">
          <div className="mb-1 h-4" />
          <div className="flex flex-col gap-[3px]">
            {WEEKDAYS.map((day) => (
              <span
                key={day.id}
                className="block h-[10px] w-[10px] sm:h-[11px] sm:w-[11px]"
              />
            ))}
          </div>
        </div>
      </div>
      <GraphFooter range="Dec 28, 2025 – Dec 30, 2026" />
    </>
  );
}

function GraphPlaceholder() {
  return (
    <section aria-labelledby="github-activity-heading" aria-busy="true">
      <ActivityHeading />
      <div className={`relative ${CARD_CLASS}`} aria-hidden="true">
        <div className="invisible">
          <GraphBodyPlaceholder />
        </div>
        <div className="absolute inset-0 p-3 sm:p-4">
          <p className="text-sm font-semibold">
            <span
              className={`inline-block h-[1.25rem] w-56 max-w-full rounded ${SKELETON_TONE}`}
            />
          </p>
          <div className="mt-3 flex min-w-0 max-w-full gap-2 overflow-visible">
            <WeekdayLabels />
            <div className="w-0 min-w-0 flex-1 overflow-hidden px-1 pb-1">
              <div className="mb-1 h-4" />
              <div className="flex gap-[3px]">
                {SKELETON_WEEKS.map((week) => (
                  <div key={week} className="flex flex-col gap-[3px]">
                    {WEEKDAYS.map((day) => (
                      <span
                        key={day.id}
                        className={`block h-[10px] w-[10px] rounded-[2px] sm:h-[11px] sm:w-[11px] ${SKELETON_TONE}`}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-2">
            <span
              className={`inline-block h-2.5 w-40 max-w-full rounded ${SKELETON_TONE}`}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function GraphError({ onRetry }: { onRetry: () => void }) {
  return (
    <section aria-labelledby="github-activity-heading">
      <ActivityHeading />
      <div className={`relative ${CARD_CLASS}`}>
        <div className="invisible" aria-hidden="true">
          <GraphBodyPlaceholder />
        </div>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 text-center">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Couldn't load GitHub activity.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex cursor-pointer items-center justify-center rounded-md bg-zinc-50 px-3 py-2 text-sm font-medium text-zinc-900 transition-[color,background-color] duration-200 ease-out hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:bg-zinc-800/50 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
          >
            Try again
          </button>
        </div>
      </div>
    </section>
  );
}

export function GitHubActivity() {
  const [status, setStatus] = useState<Status>("loading");
  const [data, setData] = useState<Contributions | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      CONTRIBUTIONS_TIMEOUT_MS,
    );
    // Required by biome lint/correctness/useExhaustiveDependencies: `attempt` is in the dependency list so Try again retriggers this effect, and the rule treats the dependency as extra unless the effect body reads it.
    void attempt;
    fetch("/api/contributions", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return null;
        return parseContributions(await response.json());
      })
      .then((parsed) => {
        if (cancelled) return;
        if (!parsed) {
          setStatus("error");
          return;
        }
        setData(parsed);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      })
      .finally(() => {
        clearTimeout(timer);
      });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);

  return (
    <Container className="mt-12 max-w-full overflow-x-hidden md:mt-16">
      {status === "ready" && data ? (
        <ContributionGraph data={data} />
      ) : status === "error" ? (
        <GraphError
          onRetry={() => {
            setData(null);
            setStatus("loading");
            setAttempt((value) => value + 1);
          }}
        />
      ) : (
        <GraphPlaceholder />
      )}
      <p className="sr-only" role="status" aria-live="polite">
        {status === "error" ? "Couldn't load GitHub activity." : ""}
      </p>
    </Container>
  );
}
