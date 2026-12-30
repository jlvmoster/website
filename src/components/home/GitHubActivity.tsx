import { useEffect, useRef, useState } from "react";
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

type Status = "loading" | "ready" | "hidden";

function scrollToLatest(node: HTMLElement) {
  const week = window.matchMedia("(min-width: 640px)").matches ? 14 : 13;
  const max = node.scrollWidth - node.clientWidth;
  node.scrollLeft = Math.max(0, max - (max % week));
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

export function ContributionGraph({ data }: { data: Contributions }) {
  const scroller = useRef<HTMLElement>(null);
  const weeks = groupWeeks(data.days);
  const first = data.days[0]?.date;
  const last = data.days[data.days.length - 1]?.date;
  const range =
    first && last
      ? `${formatCalendarDate(first)} – ${formatCalendarDate(last)}`
      : null;

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    scrollToLatest(node);
  }, []);

  return (
    <section aria-labelledby="github-activity-heading">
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
      <div className="mt-3 max-w-full overflow-hidden rounded-2xl border border-zinc-100 bg-zinc-50/40 p-3 sm:p-4 dark:border-zinc-700/40 dark:bg-zinc-800/20">
        <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
          {data.total.toLocaleString("en-US")} contributions in the last year
        </p>
        <p className="sr-only">
          {data.total.toLocaleString("en-US")} GitHub contributions in the last
          year.
        </p>
        <div className="mt-3 flex min-w-0 max-w-full gap-2 overflow-hidden">
          <div
            aria-hidden="true"
            className="flex w-7 flex-none flex-col gap-[3px] pt-5 text-[10px] leading-none text-zinc-500 dark:text-zinc-400"
          >
            {WEEKDAYS.map((day) => (
              <span
                key={day.id}
                className="flex h-[10px] items-center sm:h-[11px]"
              >
                {day.label}
              </span>
            ))}
          </div>
          {/* Scrollable region must be a tab stop so keyboard users can pan weeks. */}
          <section
            ref={scroller}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users must focus the overflow area to scroll weeks
            tabIndex={0}
            aria-label="GitHub contribution graph, scroll for earlier weeks"
            className="w-0 min-w-0 flex-1 overflow-x-auto overscroll-x-contain px-1 pb-1"
            onKeyDown={(event) => {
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
              }
            }}
          >
            <div className="inline-flex min-w-full flex-col lg:flex lg:w-full">
              <div className="mb-1 flex h-4 gap-[3px] text-[10px] leading-none text-zinc-500 lg:w-full lg:justify-between dark:text-zinc-400">
                {weeks.map((week, index) => (
                  <span
                    key={week[0]?.date}
                    className="w-[10px] flex-none overflow-visible whitespace-nowrap sm:w-[11px]"
                  >
                    {weekMonthLabel(week, weeks[index - 1]) ?? ""}
                  </span>
                ))}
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
      </div>
    </section>
  );
}

export function GitHubActivity() {
  const [status, setStatus] = useState<Status>("loading");
  const [data, setData] = useState<Contributions | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/contributions")
      .then(async (response) => {
        if (!response.ok) return null;
        return parseContributions(await response.json());
      })
      .then((parsed) => {
        if (cancelled) return;
        if (!parsed) {
          setStatus("hidden");
          return;
        }
        setData(parsed);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("hidden");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (status === "hidden") return null;

  return (
    <Container className="mt-12 max-w-full overflow-x-hidden md:mt-16">
      {status === "ready" && data ? (
        <ContributionGraph data={data} />
      ) : (
        <div
          className="min-h-[10.5rem] sm:min-h-[11.5rem]"
          aria-hidden="true"
        />
      )}
    </Container>
  );
}
