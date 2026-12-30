## Git workflow

This repo uses `rules/gitflow/skullcandy.md` from `mosterful/mosterrules`. Feature branches are cut from `qa` and pull requests target `qa`. Releases are a `qa` -> `master` pull request. The `master-head-gate` check (`.github/workflows/master-head-gate.yml`) fails a pull request into `master` whose head isn't this repo's `qa`.

Push your branch, then run `scripts/open-pr.sh <branch> qa "<title>" "<body>"`. Don't use Cursor's create-PR action.

PRs in this repo name their JALO issue key in the title or body (e.g. `JALO-123`); nightly-audit fixes name the issue they came from, or `JALO-none (nightly audit)` when there isn't one. PR bodies also include the template's `## Constraints` section (the issue's limits on the work itself and how the PR meets each, or "None"); bot PRs go through `scripts/open-pr.sh`, which does not load the template, so the caller writes the section into the body. This applies to jlvmoster/website only; other public repos keep Linear keys out of PRs and commits.

`MOSTER_DEV_APP_ID` and `MOSTER_DEV_PRIVATE_KEY_B64` must be set.

## Architecture decisions

Repo-level architecture and code decisions live in git under `docs/adr/`. See `docs/adr/README.md`.

Read [docs/engineering/design-principles.md](docs/engineering/design-principles.md) before changing code or UI.

## Code search

Use `semble search` for "how does X work" questions and symbol lookups. Keep ripgrep for exact text.
