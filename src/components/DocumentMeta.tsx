import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import {
  absoluteUrl,
  metaForPathname,
  socialMetaEntries,
} from "../lib/siteMeta";

function upsertMeta(attr: "property" | "name", key: string, content: string) {
  const selector = `meta[${attr}="${key}"]`;
  let el = document.head.querySelector(selector);
  if (!(el instanceof HTMLMetaElement)) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.append(el);
  }
  el.setAttribute("content", content);
}

function retainCanonical(href: string) {
  const links = [...document.head.querySelectorAll('link[rel="canonical"]')];
  const found = links[0];
  const el =
    found instanceof HTMLLinkElement ? found : document.createElement("link");
  if (el !== found) {
    el.rel = "canonical";
    document.head.append(el);
  }
  el.setAttribute("href", href);
  for (const extra of links.slice(1)) extra.remove();
}

function dropUrlTags() {
  for (const el of document.head.querySelectorAll('link[rel="canonical"]')) {
    el.remove();
  }
  document.head.querySelector('meta[property="og:url"]')?.remove();
  document.head.querySelector('meta[name="twitter:url"]')?.remove();
}

export function DocumentMeta() {
  const { pathname } = useLocation();

  useEffect(() => {
    const meta = metaForPathname(pathname);
    // The shell owns the only <title>. createRoot hoists a second one if a page renders <title>.
    document.title = meta.title;
    const descriptions = [
      ...document.head.querySelectorAll('meta[name="description"]'),
    ];
    if (descriptions.length === 0) {
      upsertMeta("name", "description", meta.description);
    } else {
      descriptions[0]?.setAttribute("content", meta.description);
      for (const extra of descriptions.slice(1)) extra.remove();
    }
    for (const entry of socialMetaEntries(meta)) {
      upsertMeta(entry.attr, entry.key, entry.content);
    }
    if (meta.omitUrl === true) dropUrlTags();
    else retainCanonical(absoluteUrl(meta.path));
  }, [pathname]);

  return null;
}
