#!/usr/bin/env bash
# Install UI/UX agent skills into the Cloud Agent home — not into the website repo.
# Invoked from .cursor/install.sh. Failures here should not fail the site build.
set -u
export PATH="$HOME/.bun/bin:$PATH:${PATH:-}"

log() { printf '[install-ui-skills] %s\n' "$*"; }

# Prefer a real Node for skill CLIs; fall back to bunx where possible.
if ! command -v npm >/dev/null 2>&1; then
  if [ -s "$HOME/.nvm/nvm.sh" ]; then
    # shellcheck disable=SC1090
    . "$HOME/.nvm/nvm.sh"
  fi
fi

if ! command -v npm >/dev/null 2>&1 && command -v bun >/dev/null 2>&1; then
  log "npm missing; attempting bun-based installs where possible"
fi

if command -v npm >/dev/null 2>&1; then
  # uipro init copies templates bundled in this exact package.
  npm install -g ui-ux-pro-max-cli@2.15.0 >/dev/null 2>&1 &&
    uipro init -a cursor -g -f >/dev/null 2>&1 &&
    log "ui-ux-pro-max 2.15.0 installed" || log "ui-ux-pro-max install failed (non-fatal)"

  npx --yes skills@1.9.1 add Leonxlnx/taste-skill@952435f63acece7d2fcb4b4d3c1786c1c43603e0 --skill design-taste-frontend -g -a cursor -y --copy >/dev/null 2>&1 &&
    log "taste-skill@952435f63acece7d2fcb4b4d3c1786c1c43603e0 installed" || log "taste-skill install failed (non-fatal)"

  npx --yes skills@1.9.1 add emilkowalski/skills@cdc447ac47ade70daa931b5134a56f9ba0b26e95 -g -a cursor -y --copy >/dev/null 2>&1 &&
    log "emilkowalski/skills@cdc447ac47ade70daa931b5134a56f9ba0b26e95 installed" || log "emilkowalski/skills install failed (non-fatal)"

  # `impeccable install` follows impeccable.style to the current release.
  # Install skill-v4.12.1 from its release zip after the checksum matches.
  impeccable_zip=$(mktemp)
  impeccable_sha256=3434d7a3c38d656c31bc8d2656c87e07ca27ead74c313f672cc85399a28cf02e
  if curl -fsSL "https://github.com/pbakaus/impeccable/releases/download/skill-v4.12.1/universal.zip" -o "$impeccable_zip" &&
    echo "${impeccable_sha256}  ${impeccable_zip}" | sha256sum -c - &&
    IMPECCABLE_BUNDLE_PATH="$impeccable_zip" npx --yes impeccable@4.12.1 install --providers=cursor --scope=global -y --no-hooks --force >/dev/null 2>&1; then
    log "impeccable skill-v4.12.1 installed"
  else
    log "impeccable install failed (non-fatal)"
  fi
  rm -f "$impeccable_zip"
else
  log "skipping skill CLIs — npm unavailable"
fi

mkdir -p "$HOME/.cursor/skills"
if [ -d "$HOME/.agents/skills" ]; then
  for d in "$HOME"/.agents/skills/*/; do
    [ -d "$d" ] || continue
    ln -sfn "$d" "$HOME/.cursor/skills/$(basename "$d")"
  done
  log "mirrored ~/.agents/skills → ~/.cursor/skills"
fi

# Always exit 0 so a skill CDN blip does not fail bun install / browser setup.
exit 0
