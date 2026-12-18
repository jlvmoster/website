import type { ReactNode } from "react";
import { Footer } from "./Footer";
import { Header } from "./Header";

export function LayoutShell({ children }: { children: ReactNode }) {
  return (
    <>
      <div
        className="fixed inset-0 flex justify-center sm:px-8"
        aria-hidden="true"
      >
        <div className="flex w-full max-w-7xl lg:px-8">
          <div className="w-full bg-[var(--panel)] shadow-[0_1px_0_rgba(24,24,27,0.04)] ring-1 ring-[var(--ring)] dark:shadow-[0_1px_0_rgba(0,0,0,0.35)]" />
        </div>
      </div>
      <div id="top" className="relative flex w-full flex-col">
        <Header />
        <main tabIndex={-1} className="flex-auto focus:outline-none">
          {children}
        </main>
        <Footer />
      </div>
    </>
  );
}
