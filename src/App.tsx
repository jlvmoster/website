import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { useEffect, useRef } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { DocumentMeta } from "./components/DocumentMeta";
import { LayoutShell } from "./components/LayoutShell";
import { AboutPage } from "./pages/AboutPage";
import { ArticlePage } from "./pages/ArticlePage";
import { ArticlesPage } from "./pages/ArticlesPage";
import { HomePage } from "./pages/HomePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { ProjectPage } from "./pages/ProjectPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { UsesPage } from "./pages/UsesPage";

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const prevPathname = useRef<string | null>(null);

  useEffect(() => {
    const pathnameChanged = prevPathname.current !== pathname;
    prevPathname.current = pathname;
    // Same-page hash changes use the browser's smooth scroll.
    // Clearing the hash on the same path still scrolls to top.
    if (!pathnameChanged && hash) return;

    const id = hash.startsWith("#") ? hash.slice(1) : "";
    const el = id ? document.getElementById(id) : null;
    if (el) {
      el.scrollIntoView({ block: "start", behavior: "instant" });
      return;
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, hash]);

  return null;
}

function reportingRoute(pathname: string) {
  if (/^\/articles\/[^/]+$/.test(pathname)) return "/articles/[slug]";
  if (/^\/projects\/[^/]+$/.test(pathname)) return "/projects/[slug]";
  return pathname;
}

function SpeedInsightsReporter() {
  const { pathname } = useLocation();

  return <SpeedInsights route={reportingRoute(pathname)} />;
}

function WebAnalyticsReporter() {
  const { pathname } = useLocation();

  return <Analytics path={pathname} route={reportingRoute(pathname)} />;
}

export function App() {
  return (
    <LayoutShell>
      <ScrollToTop />
      <DocumentMeta />
      <SpeedInsightsReporter />
      <WebAnalyticsReporter />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/articles" element={<ArticlesPage />} />
        <Route path="/articles/:slug" element={<ArticlePage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:slug" element={<ProjectPage />} />
        <Route path="/uses" element={<UsesPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </LayoutShell>
  );
}
