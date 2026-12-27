import { useLayoutEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { navItems } from "../content/nav";
import { clsx } from "../lib/clsx";
import { Avatar, AvatarContainer } from "./Avatar";
import { ContainerInner, ContainerOuter } from "./Container";
import { MobileNavigation } from "./MobileNavigation";
import { ThemeToggle } from "./ThemeToggle";

const avatarDockDistance = 136;
const navHideDistance = 64;
const homeNavHideStart = avatarDockDistance;
const pageNavHideStart = 64;
const homeAvatarAnimDistance = avatarDockDistance + navHideDistance;
const avatarDockScale = 36 / 96;

function DesktopNavItem({ href, label }: { href: string; label: string }) {
  return (
    <li>
      <NavLink
        to={href}
        caseSensitive
        className={({ isActive }) =>
          clsx(
            "relative block cursor-pointer px-3 py-2 transition-colors duration-200 ease-out",
            isActive ? "text-accent" : "hover:text-accent",
          )
        }
      >
        {({ isActive }) => (
          <>
            {label}
            {isActive ? (
              <span className="absolute inset-x-1 -bottom-px h-px bg-linear-to-r from-accent/0 via-accent/70 to-accent/0" />
            ) : null}
          </>
        )}
      </NavLink>
    </li>
  );
}

function DesktopNav() {
  return (
    <nav className="pointer-events-auto hidden md:block">
      <ul className="flex rounded-full bg-white/90 px-3 font-mono text-sm font-medium tracking-wide text-zinc-800 shadow-lg ring-1 shadow-zinc-800/5 ring-zinc-900/5 backdrop-blur-sm dark:bg-zinc-800/90 dark:text-zinc-200 dark:ring-white/10">
        {navItems.map((item) => (
          <DesktopNavItem key={item.href} href={item.href} label={item.label} />
        ))}
      </ul>
    </nav>
  );
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(Math.max(n, min), max);
}

function supportsScrollTimeline(): boolean {
  return (
    typeof ScrollTimeline === "function" &&
    CSS.supports("animation-timeline: scroll()")
  );
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

type HomeAvatarLayout = {
  homeTop0: number;
  homeLeft: number;
  navTop: number;
  navLeft: number;
};

function readHomeAvatarLayout(
  homeSlot: HTMLDivElement,
  navSlot: HTMLDivElement,
  compensateHide = true,
): HomeAvatarLayout {
  const scrollY = window.scrollY;
  const hideDistance = compensateHide
    ? clamp(scrollY - homeNavHideStart, 0, navHideDistance)
    : 0;
  const homeRect = homeSlot.getBoundingClientRect();
  const navRect = navSlot.getBoundingClientRect();
  return {
    homeTop0: homeRect.top + scrollY,
    homeLeft: homeRect.left,
    navTop: navRect.top + hideDistance,
    navLeft: navRect.left,
  };
}

function homeAvatarPose(
  scrollY: number,
  layout: HomeAvatarLayout,
): { left: number; top: number; scale: number } {
  const dockProgress =
    clamp(scrollY, 0, avatarDockDistance) / avatarDockDistance;
  const hideDistance = clamp(scrollY - homeNavHideStart, 0, navHideDistance);
  const startTop = layout.homeTop0 - scrollY;
  const startLeft = layout.homeLeft;
  const targetTop = layout.navTop + 2 - hideDistance;
  const targetLeft = layout.navLeft + 2;
  return {
    top: startTop + (targetTop - startTop) * dockProgress,
    left: startLeft + (targetLeft - startLeft) * dockProgress,
    scale: 1 + (avatarDockScale - 1) * dockProgress,
  };
}

function homeAvatarKeyframes(layout: HomeAvatarLayout): Keyframe[] {
  const frames: Keyframe[] = [];
  for (let scrollY = 0; scrollY <= homeAvatarAnimDistance; scrollY += 1) {
    const pose = homeAvatarPose(scrollY, layout);
    frames.push({
      offset: scrollY / homeAvatarAnimDistance,
      transform: `translate3d(${pose.left}px, ${pose.top}px, 0) scale(${pose.scale})`,
    });
  }
  return frames;
}

function navHideKeyframes(): Keyframe[] {
  return [
    { transform: "translate3d(0, 0, 0)" },
    { transform: `translate3d(0, ${-navHideDistance}px, 0)` },
  ];
}

export function Header() {
  const { pathname } = useLocation();
  const isHome = pathname === "/";
  const homeAvatarRef = useRef<HTMLAnchorElement>(null);
  const homeAvatarSlotRef = useRef<HTMLDivElement>(null);
  const navAvatarSlotRef = useRef<HTMLDivElement>(null);
  const navShellRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const navShell = navShellRef.current;
    if (!navShell) return;

    const animations: Animation[] = [];
    const useScrollTimeline = supportsScrollTimeline();

    function clearInlineMotion() {
      const navShell = navShellRef.current;
      if (navShell) navShell.style.transform = "";
      const avatar = homeAvatarRef.current;
      if (!avatar) return;
      avatar.style.position = "";
      avatar.style.left = "";
      avatar.style.top = "";
      avatar.style.transform = "";
    }

    function cancelAnimations() {
      for (const animation of animations) animation.cancel();
      animations.length = 0;
    }

    function bindScrollTimeline() {
      const navShell = navShellRef.current;
      if (!navShell) return;

      cancelAnimations();
      clearInlineMotion();

      let restLayout: HomeAvatarLayout | undefined;
      if (isHome) {
        const homeSlot = homeAvatarSlotRef.current;
        const navSlot = navAvatarSlotRef.current;
        if (homeSlot && navSlot) {
          restLayout = readHomeAvatarLayout(homeSlot, navSlot, false);
        }
      }

      const timeline = new ScrollTimeline({
        source: document.documentElement,
        axis: "block",
      });
      const hideStart = isHome ? homeNavHideStart : pageNavHideStart;
      animations.push(
        navShell.animate(navHideKeyframes(), {
          fill: "both",
          timeline,
          rangeStart: `${hideStart}px`,
          rangeEnd: `${hideStart + navHideDistance}px`,
        }),
      );

      if (!isHome) return;

      const avatar = homeAvatarRef.current;
      if (!avatar || !restLayout) return;

      avatar.style.left = "0px";
      avatar.style.top = "0px";
      animations.push(
        avatar.animate(homeAvatarKeyframes(restLayout), {
          fill: "both",
          timeline,
          rangeStart: "0px",
          rangeEnd: `${homeAvatarAnimDistance}px`,
        }),
      );
      avatar.style.opacity = "1";
    }

    function updateFromScroll() {
      const navShell = navShellRef.current;
      if (!navShell) return;

      const hideDistance = clamp(
        window.scrollY - (isHome ? homeNavHideStart : pageNavHideStart),
        0,
        navHideDistance,
      );
      navShell.style.transform = `translate3d(0, ${-hideDistance}px, 0)`;

      if (!isHome) return;

      const avatar = homeAvatarRef.current;
      const homeSlot = homeAvatarSlotRef.current;
      const navSlot = navAvatarSlotRef.current;
      if (!avatar || !homeSlot || !navSlot) return;

      const pose = homeAvatarPose(
        window.scrollY,
        readHomeAvatarLayout(homeSlot, navSlot),
      );

      avatar.style.opacity = "1";
      avatar.style.left = `${pose.left}px`;
      avatar.style.top = `${pose.top}px`;
      avatar.style.transform = `translate3d(0, 0, 0) scale(${pose.scale})`;
    }

    function applyReducedMotion() {
      cancelAnimations();
      clearInlineMotion();
      if (!isHome) return;

      const avatar = homeAvatarRef.current;
      if (!avatar) return;
      // Keep the large photo in the hero slot so it stays still and scrolls
      // with the page instead of docking into the nav.
      avatar.style.position = "absolute";
      avatar.style.left = "0px";
      avatar.style.top = "0px";
      avatar.style.opacity = "1";
    }

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let teardownMotion = () => {};

    function startMotion() {
      teardownMotion();
      teardownMotion = () => {};

      if (prefersReducedMotion()) {
        applyReducedMotion();
        teardownMotion = () => {
          clearInlineMotion();
        };
        return;
      }

      if (useScrollTimeline) {
        bindScrollTimeline();
        window.addEventListener("resize", bindScrollTimeline);
        window.visualViewport?.addEventListener("resize", bindScrollTimeline);
        teardownMotion = () => {
          window.removeEventListener("resize", bindScrollTimeline);
          window.visualViewport?.removeEventListener(
            "resize",
            bindScrollTimeline,
          );
          cancelAnimations();
          clearInlineMotion();
        };
        return;
      }

      updateFromScroll();
      window.addEventListener("scroll", updateFromScroll, { passive: true });
      window.addEventListener("resize", updateFromScroll);
      teardownMotion = () => {
        window.removeEventListener("scroll", updateFromScroll);
        window.removeEventListener("resize", updateFromScroll);
      };
    }

    startMotion();
    motionQuery.addEventListener("change", startMotion);
    return () => {
      motionQuery.removeEventListener("change", startMotion);
      teardownMotion();
    };
  }, [isHome]);

  return (
    <header className="pointer-events-none relative z-50 flex flex-none flex-col">
      <div
        ref={navShellRef}
        className="fixed inset-x-0 top-0 z-10 h-16 pt-6 will-change-transform"
      >
        <ContainerOuter>
          <ContainerInner className="w-full">
            <div className="relative flex gap-4">
              <div className="flex flex-1">
                {isHome ? (
                  <div
                    ref={navAvatarSlotRef}
                    className="h-10 w-10"
                    aria-hidden="true"
                  />
                ) : (
                  <AvatarContainer className="pointer-events-auto">
                    <Avatar />
                  </AvatarContainer>
                )}
              </div>
              <div className="flex flex-1 justify-end md:justify-center">
                <div className="pointer-events-auto md:hidden">
                  <MobileNavigation />
                </div>
                <DesktopNav />
              </div>
              <div className="flex justify-end md:flex-1">
                <div className="pointer-events-auto">
                  <ThemeToggle />
                </div>
              </div>
            </div>
          </ContainerInner>
        </ContainerOuter>
      </div>
      <div className="h-16" />
      {isHome ? (
        <div className="mt-16 pt-6">
          <ContainerOuter>
            <ContainerInner className="w-full">
              <div
                ref={homeAvatarSlotRef}
                className="relative h-24 w-24 origin-left"
              >
                <Avatar
                  ref={homeAvatarRef}
                  large
                  className="fixed z-20 block origin-top-left will-change-transform"
                  style={{ opacity: 0 }}
                />
              </div>
            </ContainerInner>
          </ContainerOuter>
        </div>
      ) : null}
    </header>
  );
}
