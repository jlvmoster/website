import { createElement, StrictMode } from "react";
import { prerender } from "react-dom/static";
import { StaticRouter } from "react-router";
import { App } from "../src/App";

// Production React must match the client bundle or hydration mismatches.
if (process.env.NODE_ENV !== "production") {
  throw new Error("prerender about with NODE_ENV=production");
}

const file = process.argv[2];
if (!file) throw new Error("missing html file");

// react-dom/static prerender, hydrated by hydrateRoot in src/main.tsx.
const { prelude } = await prerender(
  createElement(
    StrictMode,
    null,
    createElement(StaticRouter, { location: "/about" }, createElement(App)),
  ),
);

// The shell already has this title. Leaving the copy inside #root keeps a second
// <title> in the document after the parser moves it to <head>.
const body = (await new Response(prelude).text()).replace(
  /<title>[\s\S]*?<\/title>/,
  "",
);
const html = await Bun.file(file).text();
const needle = '<div id="root"></div>';
if (!html.includes(needle)) {
  throw new Error(`no empty #root in ${file}`);
}
await Bun.write(file, html.replace(needle, `<div id="root">${body}</div>`));
