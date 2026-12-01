import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { metaForPathname, socialMetaEntries } from "../lib/siteMeta";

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

export function DocumentMeta() {
  const { pathname } = useLocation();

  useEffect(() => {
    for (const entry of socialMetaEntries(metaForPathname(pathname))) {
      upsertMeta(entry.attr, entry.key, entry.content);
    }
  }, [pathname]);

  return null;
}
