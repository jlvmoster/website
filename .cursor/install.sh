#!/usr/bin/env bash
# Checksum-pinned Bun for Cloud Agent VMs, then deps, browsers, skills, and Semble.
# Checksums are the bun-v1.5.0 release SHASUMS256.txt entries for these zips.
# uv checksum is the GitHub release uv-x86_64-unknown-linux-gnu.tar.gz.sha256.
set -euo pipefail

BUN_VERSION=1.5.0
SEMBLE_VERSION=0.9.2
UV_VERSION=0.14.0
UV_SHA256=5ef099434875a9c9178db4c6d058b829f9b0619aaf9258ee38dec848acc216b9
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
    sha256="a88270d43012c3dd0bf41f1977af753851c383b179c889ae1dba822c43533b8e"
    ;;
  linux-x64-baseline)
    sha256="95e57eecbe15d4570b0353bad0e9eee33656c8a4e533aee867781adbe2da701d"
    ;;
esac

export PATH="$HOME/.local/bin:$HOME/.bun/bin:${PATH:-}"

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
bun install --frozen-lockfile
bun run setup:browsers
bash "$ROOT/.cursor/install-ui-skills.sh"
log "bun $(bun --version) ready"

ensure_on_default_path() {
  local name="$1"
  local src="$HOME/.local/bin/${name}"
  [[ -x "$src" ]] || return 0
  if [[ -w /usr/local/bin ]]; then
    ln -sfn "$src" "/usr/local/bin/${name}"
  elif command -v sudo >/dev/null 2>&1 && sudo -n ln -sfn "$src" "/usr/local/bin/${name}"; then
    :
  else
    echo "cannot put ${name} on PATH for later shells (need /usr/local/bin)" >&2
    exit 1
  fi
}

if ! command -v uv >/dev/null 2>&1; then
  tmp="$(mktemp -d)"
  tarball="$tmp/uv.tar.gz"
  url="https://github.com/astral-sh/uv/releases/download/${UV_VERSION}/uv-x86_64-unknown-linux-gnu.tar.gz"
  curl -fsSL "$url" -o "$tarball"
  echo "${UV_SHA256}  ${tarball}" | sha256sum -c -
  tar -xzf "$tarball" -C "$tmp"
  mkdir -p "$HOME/.local/bin"
  mv "$tmp/uv-x86_64-unknown-linux-gnu/uv" "$HOME/.local/bin/uv"
  mv "$tmp/uv-x86_64-unknown-linux-gnu/uvx" "$HOME/.local/bin/uvx"
  chmod +x "$HOME/.local/bin/uv" "$HOME/.local/bin/uvx"
  rm -rf "$tmp"
  log "installed uv ${UV_VERSION}"
else
  log "uv already on PATH"
fi

if ! command -v uv >/dev/null 2>&1; then
  echo "uv is required to install semble ${SEMBLE_VERSION}" >&2
  exit 1
fi

ensure_on_default_path uv
ensure_on_default_path uvx

if command -v semble >/dev/null 2>&1 && [[ "$(semble --version)" == *"${SEMBLE_VERSION}"* ]]; then
  log "semble ${SEMBLE_VERSION} already installed"
else
  uv tool install "semble==${SEMBLE_VERSION}"
  log "installed semble ${SEMBLE_VERSION}"
fi

ensure_on_default_path semble

if ! command -v semble >/dev/null 2>&1 || [[ "$(semble --version)" != *"${SEMBLE_VERSION}"* ]]; then
  echo "semble ${SEMBLE_VERSION} is not available on PATH" >&2
  exit 1
fi
log "semble $(semble --version) ready"
