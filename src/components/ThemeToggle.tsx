import { useEffect, useState } from "react";
import { type ResolvedTheme, useTheme } from "../lib/useTheme";
import { MoonIcon, SunIcon } from "./icons";

function otherTheme(theme: ResolvedTheme): ResolvedTheme {
  return theme === "dark" ? "light" : "dark";
}

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  // The server has no saved theme, so the first paint is light. Applying the
  // saved choice during render would mismatch hydration on /about.
  const [shown, setShown] = useState<ResolvedTheme>("light");
  useEffect(() => {
    setShown(resolvedTheme);
  }, [resolvedTheme]);
  const nextTheme = otherTheme(shown);

  return (
    <button
      type="button"
      aria-label={`Switch to ${nextTheme} theme`}
      className="group cursor-pointer rounded-full bg-white/90 px-3 py-2 shadow-lg ring-1 shadow-zinc-800/5 ring-zinc-900/5 backdrop-blur-sm transition-[box-shadow,background-color,transform] duration-200 ease-out active:scale-[0.97] motion-reduce:active:scale-100 dark:bg-zinc-800/90 dark:ring-white/10 dark:hover:ring-white/20"
      onClick={() => setTheme(otherTheme(resolvedTheme))}
    >
      <SunIcon className="h-6 w-6 transition dark:hidden" />
      <MoonIcon className="hidden h-6 w-6 transition dark:block" />
    </button>
  );
}
