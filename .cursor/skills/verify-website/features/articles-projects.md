# Articles and projects

A visitor can open an article from the articles list, return with the back link, open a project case study from the projects list, and return to the projects list.

## Sub-features

- `article-open` opens an article from its card on `/articles`.
- `article-back` returns to `/articles` through `Go back to articles`.
- `project-open` opens a case study from its card on `/projects`.
- `project-back` returns to `/projects` through `Back to projects`.
- `neighbor-nav` moves between adjacent articles or projects.

## How to get to it (user POV)

- Choose `Articles` in the header, then an article card.
- Choose `Projects` in the header, then a project card.
- Use the writing and projects columns on the home page.
- On an article or project page, choose a neighbor under `More writing` or `More projects`.

## Driving it with verify-website

Preconditions:

- `doctor` reports `DOCTOR OK`.
- The article `hello-world` and the project `moster-dev` exist in `src/content/`.

- **Articles list.** Open `/articles`. Run `bun .cursor/skills/verify-website/scripts/verify.ts drive articles-projects`.
- **Open article.** Choose the card linking to `/articles/hello-world`. The URL becomes `/articles/hello-world` and the `h1` reads `Hello, world`.
- **Neighbor article.** Choose `How I built moster.dev` under `More writing`. The URL becomes `/articles/how-i-built-moster-dev` and the `h1` reads `How I built moster.dev`.
- **Back to articles.** Choose `Go back to articles`. The URL becomes `/articles`.
- **Open project.** Open `/projects` and choose the card linking to `/projects/moster-dev`. The URL becomes `/projects/moster-dev`.
- **Neighbor project.** Choose `LLM Wiki Harness` under `More projects`. The URL becomes `/projects/llm-wiki-harness` and the `h1` reads `LLM Wiki Harness`.
- **Back to projects.** Choose `Back to projects`. The URL becomes `/projects`.
- **Proof.** `articles-projects/01-articles.png`, `02-article.png`, `03-neighbor-article.png`, `04-project.png`, and `05-neighbor-project.png` with ARIA snapshots, plus `articles-projects/transcript.txt`.

## Gotchas

- Wait for the article `h1` after the card click; the URL updates before the article renders.
- Neighbor order follows `getAdjacent`: next is the newer item, previous is the older one. `hello-world` is the oldest article, so its neighbor is `How I built moster.dev`. `moster-dev` is first in the projects list, so its neighbor is `LLM Wiki Harness`.
- If a content slug is renamed, update this file and the helper together.
