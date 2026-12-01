import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import {
  absoluteUrl,
  indexablePages,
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
    const shareUrl =
      meta.omitUrl !== true &&
      indexablePages().some((page) => page.path === meta.path);
    const descriptions = [
      ...document.head.querySelectorAll('meta[name="description"]'),
    ];
    if (descriptions.length === 0) {
      upsertMeta("name", "description", meta.description);
    } else {
      descriptions[0]?.setAttribute("content", meta.description);
      for (const extra of descriptions.slice(1)) extra.remove();
    }
    for (const entry of socialMetaEntries(
      shareUrl ? meta : { ...meta, omitUrl: true },
    )) {
      upsertMeta(entry.attr, entry.key, entry.content);
    }
    if (shareUrl) retainCanonical(absoluteUrl(meta.path));
    else dropUrlTags();
  }, [pathname]);

  return null;
}
