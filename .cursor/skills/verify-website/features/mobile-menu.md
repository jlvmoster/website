# Mobile menu

The mobile menu lets a visitor on a phone open a navigation dialog, jump to a page, and close the dialog, with focus returning to the menu button.

## Sub-features

- `menu-open` opens the `Navigation` dialog from `Open menu`.
- `menu-navigate` opens a page from the dialog and closes it.
- `menu-escape` closes the dialog with Escape and restores focus to `Open menu`.
- `menu-close` closes the dialog with `Close menu` or the backdrop.

## How to get to it (user POV)

- At a phone width, choose `Menu` (button named `Open menu`) in the header.
- Choose a page in the dialog, or close it with the X, the backdrop, or Escape.

## Driving it with verify-website

Preconditions:

- `doctor` reports `DOCTOR OK`.
- Viewport is 390x844 so the desktop header links are hidden and `Open menu` is shown.

- **Open.** Open `/` and choose `Open menu`. Run `bun .cursor/skills/verify-website/scripts/verify.ts drive mobile-menu`. A dialog appears listing `About`, `Articles`, `Projects`, `Uses`.
- **Navigate.** Choose `Projects` in the dialog. The URL becomes `/projects` and the dialog is gone.
- **Escape.** Choose `Open menu` again and press Escape. The dialog is gone and focus is on `Open menu`.
- **Close button.** Choose `Open menu` and choose the panel `Close menu` button. The dialog is gone.
- **Backdrop.** Choose `Open menu` and click the backdrop `Close menu` control. The dialog is gone.
- **Proof.** `mobile-menu/01-menu-open.png`, `mobile-menu/02-after-projects.png`, `mobile-menu/03-after-close-button.png`, and `mobile-menu/04-after-backdrop.png` with ARIA snapshots, plus `mobile-menu/transcript.txt`.

## Gotchas

- At desktop width the `Open menu` button is hidden. Set the phone viewport first.
- Two controls share the accessible name `Close menu`: the panel X and the full-screen backdrop. Target the panel X inside the rounded panel, and click the backdrop near the bottom of the viewport so the panel does not intercept the click.
