import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { navItems } from "../content/nav";
import {
  ATLANTA_PREFIX,
  ATLANTA_TIME_SLOT,
  formatAtlantaClock,
} from "../lib/atlantaTime";
import { clsx } from "../lib/clsx";
import { ContainerInner, ContainerOuter } from "./Container";

const socialLinks = [
  { href: "https://github.com/jlvmoster", label: "GitHub" },
  { href: "https://instagram.com/jlvmoster", label: "Instagram" },
  { href: "https://linkedin.com/in/jlvmoster", label: "LinkedIn" },
] as const;

function FooterClock() {
  const [instant, setInstant] = useState<Date | null>(null);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;
    const tick = () => {
      setInstant(new Date());
      // New York is a whole number of hours from UTC, so this fires on the ET minute.
      timeoutId = setTimeout(tick, 60_000 - (Date.now() % 60_000));
    };
    tick();
    return () => clearTimeout(timeoutId);
  }, []);

  return <FooterClockFace instant={instant} />;
}

export function FooterClockFace({ instant }: { instant: Date | null }) {
  return (
    <p className="font-mono whitespace-nowrap tabular-nums">
      <span className="inline-grid">
        <span className="invisible col-start-1 row-start-1" aria-hidden="true">
          {ATLANTA_TIME_SLOT}
        </span>
        <span className="col-start-1 row-start-1">
          {instant
            ? [
                ATLANTA_PREFIX,
                <time key="clock" dateTime={instant.toISOString()}>
                  {formatAtlantaClock(instant)}
                </time>,
              ]
            : [<time key="clock" />]}
        </span>
      </span>
    </p>
  );
}

export function Footer() {
  const { pathname } = useLocation();
  return (
    <footer className="mt-32 flex-none">
      <ContainerOuter>
        <div className="border-t border-zinc-100 pt-10 pb-16 dark:border-zinc-700/40">
          <ContainerInner>
            <div className="flex flex-col gap-8">
              <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
                <div className="flex flex-wrap justify-center gap-x-6 gap-y-1 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  {navItems.map((item) => {
                    const active =
                      pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);
                    return (
                      <Link
                        key={item.href}
                        to={item.href}
                        className={clsx(
                          "cursor-pointer transition-colors duration-200 ease-out",
                          active ? "text-accent" : "hover:text-accent",
                        )}
                        aria-current={active ? "page" : undefined}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
                <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-zinc-500 dark:text-zinc-400">
                  {socialLinks.map((item) => (
                    <a
                      key={item.href}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cursor-pointer transition-colors duration-200 ease-out hover:text-accent"
                    >
                      {item.label}
                    </a>
                  ))}
                  <a
                    href="#top"
                    className="cursor-pointer transition-colors duration-200 ease-out hover:text-accent"
                  >
                    Back to top
                  </a>
                </div>
              </div>
              <div className="flex flex-col items-center justify-between gap-3 text-sm text-zinc-500 sm:flex-row dark:text-zinc-400">
                <p className="text-center sm:text-left">
                  © {new Date().getFullYear()} Jalo Moster. All rights reserved.
                </p>
                <FooterClock />
              </div>
            </div>
          </ContainerInner>
        </div>
      </ContainerOuter>
    </footer>
  );
}
