# Website design principles

## Ponytail

Use the `ponytail` plugin skill when choosing how to implement a change; optionally use `ponytail-review` for one change, `ponytail-audit` for the whole repo, and `ponytail-debt` for recorded shortcuts. This file was compared with ponytail 5.4.0 (MIT); if ponytail disagrees with this file or `AGENTS.md`, follow this file and `AGENTS.md`, and if ponytail is unavailable, follow this file alone. Open pull requests as `AGENTS.md` says, not with ponytail's `/ponytail-task-to-pr`.

## Principles

1. **Make the smallest complete change.** Follow `ponytail`; without it, reuse existing code, avoid unneeded dependencies and abstractions, and finish every caller and test the change touches.

2. **Check existing code and current docs first.** Use `semble search` to find out how the existing website code works, and use ripgrep for exact text. Read the current docs before using any library, framework, or API.

3. **Put guardrails in the code before the docs.** When a bug could recur or the same mistake is corrected again, fix it and add the strongest automatic guardrail you can. Try architecture first, then types, lint, and CI, then tests; add docs or prose only as a last resort.

4. **Prove that fixes and checks catch the problem.** Ship every fix with a test that fails without it. Show that any new lint rule or test fails on the past mistake, or on a minimal reproduction, before relying on it.

5. **Verify what visitors actually get.** Before calling a UI, routing, theme, or content change done, run `.cursor/skills/verify-website/` and read the actual output. Check status codes, content types, and sizes as well as rendered text. Run the checks again if the tested code changes.

6. **Keep verification in step with the UI.** When UI routes, handles, or features change, update the website's verification feature map to match.

7. **Record only structural decisions as ADRs.** Write an ADR under `docs/adr/` (see `docs/adr/README.md`) only for a structural or hard-to-reverse choice, and keep routine implementation notes in code, comments, or pull requests. Never edit the body of an accepted ADR; supersede it with a new one.

8. **Keep secrets out of code and output.** Never print, log, or paste keys or tokens. Never print or commit preview access links, and delete those links, cookies, and saved auth state after a test run.
