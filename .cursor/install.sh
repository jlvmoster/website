#!/usr/bin/env bash
# Checksum-pinned Bun for Cloud Agent VMs, then deps, browsers, and skills.
# Checksums are the bun-v1.4.5 release SHASUMS256.txt entries for these zips.
set -euo pipefail

BUN_VERSION=1.4.5
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

log() { printf '[install] %s\n' "$*"; }

case "$(uname -ms)" in
  "Linux x86_64" | "Linux amd64") target="linux-x64" ;;
  *)
    echo "pinned Bun install supports Linux x64 only (got $(uname -ms))" >&2
    exit 1
    ;;
esac

if ! grep -q -m 1 avx2 /proc/cpuinfo 2>/dev/null; then
  target="${target}-baseline"
fi

case "$target" in
  linux-x64)
    sha256="94559b3b528995a49452f9f2404cec74f2efd7d06e0a000a8cd214b02c3666eb"
    ;;
  linux-x64-baseline)
    sha256="dcb23a18a1c2fff12d57bcef696dbbb42eb67fde29f43816ecb595459a24c463"
    ;;
esac

export PATH="$HOME/.bun/bin:${PATH:-}"

if ! command -v bun >/dev/null 2>&1 || [[ "$(bun --version)" != "$BUN_VERSION" ]]; then
  tmp="$(mktemp -d)"
  zip="$tmp/bun.zip"
  url="https://github.com/oven-sh/bun/releases/download/bun-v${BUN_VERSION}/bun-${target}.zip"
  curl -fsSL "$url" -o "$zip"
  echo "${sha256}  ${zip}" | sha256sum -c -
  unzip -q "$zip" -d "$tmp"
  mkdir -p "$HOME/.bun/bin"
  mv "$tmp/bun-${target}/bun" "$HOME/.bun/bin/bun"
  chmod +x "$HOME/.bun/bin/bun"
  rm -rf "$tmp"
  log "installed bun ${BUN_VERSION} (${target})"
else
  log "bun ${BUN_VERSION} already on PATH"
fi

cd "$ROOT"
bun install
bun run setup:browsers
bash "$ROOT/.cursor/install-ui-skills.sh"
log "bun $(bun --version) ready"
