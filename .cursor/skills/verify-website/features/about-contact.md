# About contact and CV

The About page lets a visitor copy Jalo's email address with one click and see a `Copied` confirmation, and the home page lets a visitor download the CV as a PDF.

## Sub-features

- `contact-copy` copies `jalo@moster.dev` to the clipboard and shows `Copied`.
- `contact-stay` keeps the visitor on `/about` instead of opening a mail client.
- `contact-links` shows the GitHub, Instagram, and LinkedIn contact links.
- `cv-download` serves `/cv.pdf` from the home `Download CV` link.

## How to get to it (user POV)

- Open `About`, then choose the `Email` entry showing `jalo@moster.dev`.
- Open the GitHub, Instagram, or LinkedIn contact entry on About.
- Open the home page and choose `Download CV` under `Work`.

## Driving it with verify-website

Preconditions:

- `doctor` reports `DOCTOR OK`.
- The browser context grants `clipboard-read` and `clipboard-write`.

- **About loads.** Open `/about`. Run `bun .cursor/skills/verify-website/scripts/verify.ts drive about-contact`. Exactly one `a[href="mailto:jalo@moster.dev"]` is present.
- **Copy email.** Choose the email entry. `Copied` appears, the clipboard reads `jalo@moster.dev`, and the URL stays `/about`.
- **Contact links.** The About GitHub, Instagram, and LinkedIn links point at `https://github.com/jlvmoster`, `https://instagram.com/jlvmoster`, and `https://linkedin.com/in/jlvmoster`.
- **CV file.** Request `/cv.pdf`. The status is 200 with content type `application/pdf`.
- **CV link.** Open `/`. The `Download CV` link points to `/cv.pdf`.
- **Proof.** `about-contact/01-about.png` and `about-contact/02-copied.png` with ARIA snapshots, plus `about-contact/transcript.txt`.

## Gotchas

- `Copied` appears even when the wrong text was written. Always read the clipboard back; the visible confirmation alone is not proof.
- `Copied` disappears after about two seconds. Check it promptly.
- Scope contact-link checks to `main`. The footer repeats GitHub, Instagram, and LinkedIn with the same destinations.
- `bun run test:e2e` covers the About email-copy flow in Chromium, including clipboard text and staying on `/about`.
