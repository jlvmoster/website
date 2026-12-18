import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { NavLink } from "react-router-dom";
import { navItems } from "../content/nav";
import { clsx } from "../lib/clsx";
import { ChevronDownIcon, CloseIcon } from "./icons";

export function MobileNavigation() {
  const [open, setOpen] = useState(false);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const closeFocusRef = useRef<"opener" | "main" | "desktop" | null>(null);

  function closeMenu() {
    closeFocusRef.current = "opener";
    setOpen(false);
  }

  useLayoutEffect(() => {
    const root = document.getElementById("root");
    if (!open) {
      const target = closeFocusRef.current;
      closeFocusRef.current = null;
      if (target === "opener") {
        openButtonRef.current?.focus({ preventScroll: true });
      } else if (target === "main") {
        document
          .querySelector<HTMLElement>("main")
          ?.focus({ preventScroll: true });
      } else if (target === "desktop") {
        const link =
          document.querySelector<HTMLElement>(
            "header nav a[aria-current='page']",
          ) ?? document.querySelector<HTMLElement>("header nav a");
        link?.focus({ preventScroll: true });
      }
      return;
    }

    // showModal() marks the rest of the page inert. aria-modal does not.
    // Chromium still parks Tab on document.body after the last control.
    if (root) root.inert = true;
    closeButtonRef.current?.focus({ preventScroll: true });

    // md:hidden hides the opener at 768px. Close so the desktop nav is reachable.
    const desktop = window.matchMedia("(min-width: 768px)");
    const onDesktop = (event: MediaQueryListEvent) => {
      if (!event.matches) return;
      closeFocusRef.current = "desktop";
      setOpen(false);
    };
    desktop.addEventListener("change", onDesktop);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeFocusRef.current = "opener";
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const dialog =
        closeButtonRef.current?.closest<HTMLElement>("[role=dialog]");
      if (!dialog) return;
      const focusable = [
        ...dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]):not([tabindex="-1"])',
        ),
      ];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      const atEdge = event.shiftKey ? active === first : active === last;
      if (!atEdge && dialog.contains(active)) return;
      event.preventDefault();
      (event.shiftKey ? last : first).focus({ preventScroll: true });
    };
    window.addEventListener("keydown", onKey);
    return () => {
      desktop.removeEventListener("change", onDesktop);
      window.removeEventListener("keydown", onKey);
      if (root) root.inert = false;
    };
  }, [open]);

  return (
    <>
      <button
        ref={openButtonRef}
        type="button"
        className="group flex cursor-pointer items-center rounded-full bg-white/90 px-4 py-2 font-mono text-sm font-medium tracking-wide text-zinc-800 shadow-lg ring-1 shadow-zinc-800/5 ring-zinc-900/5 backdrop-blur-sm transition-[box-shadow,background-color,transform] duration-200 ease-out active:scale-[0.97] motion-reduce:active:scale-100 dark:bg-zinc-800/90 dark:text-zinc-200 dark:ring-white/10 dark:tracking-wider dark:hover:ring-white/20"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Open menu"
      >
        Menu
        <ChevronDownIcon className="ml-3 h-2 w-2 stroke-zinc-500 transition-[stroke] duration-200 group-hover:stroke-zinc-700 dark:group-hover:stroke-zinc-400" />
      </button>
      {open
        ? createPortal(
            // Outside the translated header shell, which paints under the hero avatar.
            <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
              <button
                type="button"
                className="fixed inset-0 cursor-pointer bg-zinc-800/40 backdrop-blur-xs dark:bg-black/80"
                aria-label="Close menu"
                tabIndex={-1}
                onClick={closeMenu}
              />
              <div className="fixed inset-x-4 top-8 z-50 origin-top rounded-3xl bg-white p-8 ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-zinc-800">
                <div className="flex flex-row-reverse items-center justify-between">
                  <button
                    ref={closeButtonRef}
                    type="button"
                    aria-label="Close menu"
                    className="-m-1 cursor-pointer rounded-md p-1 transition-colors duration-200 ease-out hover:text-zinc-800 dark:hover:text-zinc-200"
                    onClick={closeMenu}
                  >
                    <CloseIcon className="h-6 w-6 text-zinc-500 dark:text-zinc-400" />
                  </button>
                  <h2 className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                    Navigation
                  </h2>
                </div>
                <nav className="mt-6">
                  <ul className="-my-2 divide-y divide-zinc-100 font-mono text-base tracking-wide text-zinc-800 dark:divide-zinc-100/5 dark:tracking-wider dark:text-zinc-300">
                    {navItems.map((item) => (
                      <li key={item.href}>
                        <NavLink
                          to={item.href}
                          caseSensitive
                          className={({ isActive }) =>
                            clsx(
                              "block cursor-pointer py-2 transition-colors duration-200 ease-out",
                              isActive ? "text-accent" : "hover:text-accent",
                            )
                          }
                          onClick={() => {
                            closeFocusRef.current = "main";
                            setOpen(false);
                          }}
                        >
                          {item.label}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                </nav>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
