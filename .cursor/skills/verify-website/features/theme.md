# Theme toggle

The theme toggle lets a visitor switch the site between light and dark, and keeps that choice after a reload.

## Sub-features

- `theme-default` follows the OS color scheme when no choice is saved.
- `theme-dark` switches to dark from the toggle.
- `theme-persist` keeps the saved choice across a reload.
- `theme-light` switches back to light.

## How to get to it (user POV)

- Choose the sun/moon button in the header, named `Switch to dark theme` or `Switch to light theme`.

## Driving it with verify-website

Preconditions:

- `doctor` reports `DOCTOR OK`.
- The browser context emulates a light OS color scheme and has no saved `theme` value.

- **Starts light.** Open `/`. Run `bun .cursor/skills/verify-website/scripts/verify.ts drive theme`. `<html>` has no `dark` class.
- **Switch to dark.** Choose `Switch to dark theme`. `<html>` gains the `dark` class and `localStorage.theme` is `dark`.
- **Reload.** Reload the page. `<html>` still has the `dark` class.
- **Switch to light.** Choose `Switch to light theme`. `<html>` loses the `dark` class.
- **Proof.** `theme/01-light.png`, `theme/02-dark.png`, and `theme/03-back-to-light.png` with matching ARIA snapshots, plus `theme/transcript.txt`.

## Gotchas

- The button's accessible name describes the next theme, not the current one.
- With no saved choice the page follows `prefers-color-scheme`. Emulate light, or the "starts light" check fails on a dark host.
- `theme-color` meta changes are covered by the Playwright suites, not by this recipe.
