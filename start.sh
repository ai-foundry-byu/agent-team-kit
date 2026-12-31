#!/bin/bash
# One line takes a student from any Mac (or Linux) to their project, open in Claude Code on the Foundry's account:
#
#   bash -c "$(curl -fsSL https://raw.githubusercontent.com/ai-foundry-byu/builder-consultant-harness/main/start.sh)" -- <owner/repo>
#
# Installs only what is missing, in the home folder, from each tool's own site. Safe to run again.
set -euo pipefail
RAW="${HARNESS_RAW:-https://raw.githubusercontent.com/ai-foundry-byu/builder-consultant-harness/main}"
REPO="${1:-}"; BIN="$HOME/.local/bin"; NODE="$HOME/.local/share/foundry-node"
stop() { printf '\nSTOP  %s\n      Then paste the same line again. It picks up where it left off.\n' "$1" >&2; exit 1; }
trap 'printf "\nThat step did not finish. Check the internet connection, then paste the same line again.\n" >&2' ERR
[ "$(id -u)" != 0 ] || stop "Run this as yourself, without sudo."
if [ -n "$REPO" ] && ! [[ "$REPO" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]]; then stop "\"$REPO\" is not a project name. It looks like owner/repo."; fi
mkdir -p "$BIN" "$HOME/.local/share"
export FOUNDRY_PATH_WAS="$PATH"
export PATH="$PATH:$BIN:$NODE/bin"
OS="$(uname -s)"; ARM=0; case "$(uname -m)" in arm64|aarch64) ARM=1;; esac
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
sum() { if command -v shasum >/dev/null; then shasum -a 256 "$1"; else sha256sum "$1"; fi | cut -d' ' -f1; }
fetch() { curl -fsSL --retry 3 "$1" -o "$2"; }
# fetch_checked <address of the folder> <list of checksums> <file>
fetch_checked() {
  fetch "$1/$2" "$TMP/sums"; fetch "$1/$3" "$TMP/$3"
  [ "$(sum "$TMP/$3")" = "$(awk -v f="$3" '$2==f{print $1}' "$TMP/sums")" ] || stop "$3 did not download correctly."
}
echo "Checking this computer."

# Git. A new Mac has only a stand-in for it, which opens Apple's installer.
if [ "$OS" = Darwin ] && [ "$(command -v git)" = /usr/bin/git ] && ! xcode-select -p >/dev/null 2>&1; then
  echo "      Git comes from Apple. A window is opening: click Install, then Agree. It can take ten minutes. Leave this open."
  xcode-select --install >/dev/null 2>&1 || true
  for _ in $(seq 360); do xcode-select -p >/dev/null 2>&1 && break; sleep 5; done
  xcode-select -p >/dev/null 2>&1 || stop "Finish Apple's install (System Settings, General, Software Update shows it)."
fi
command -v git >/dev/null || stop "Install Git: https://git-scm.com/downloads"
echo "ok    Git"

have="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
if [ "$have" -lt 22 ]; then
  [ "$have" = 0 ] || echo "      Node $have is too old. Adding a newer one beside it."
  if [ "$OS" = Darwin ]; then k=darwin; else k=linux; fi; if [ $ARM = 1 ]; then a=arm64; else a=x64; fi
  D=https://nodejs.org/dist/latest-v24.x; f="$(curl -fsSL $D/SHASUMS256.txt | awk '{print $2}' | grep -E "^node-v[0-9.]+-$k-$a\.tar\.gz$")"
  fetch_checked "$D" SHASUMS256.txt "$f"
  rm -rf "$NODE.new"; mkdir -p "$NODE.new"; tar -xzf "$TMP/$f" -C "$NODE.new" --strip-components 1
  rm -rf "$NODE"; mv "$NODE.new" "$NODE"
  export PATH="$NODE/bin:$PATH"
fi
echo "ok    Node $(node -p process.versions.node)"

if ! command -v gh >/dev/null; then
  if [ "$OS" != Darwin ]; then stop "Install the GitHub command line tool: https://github.com/cli/cli/blob/trunk/docs/install_linux.md"; fi
  v="$(curl -fsSLI -o /dev/null -w '%{url_effective}' https://github.com/cli/cli/releases/latest)"; v="${v##*/v}"
  if [ $ARM = 1 ]; then a=arm64; else a=amd64; fi
  f="gh_${v}_macOS_$a.zip"; fetch_checked "https://github.com/cli/cli/releases/download/v$v" "gh_${v}_checksums.txt" "$f"
  unzip -q "$TMP/$f" -d "$TMP"; cp "$TMP/gh_${v}_macOS_$a/bin/gh" "$BIN/gh"; chmod +x "$BIN/gh"
fi
echo "ok    GitHub command line tool"

if ! command -v claude >/dev/null; then fetch https://claude.ai/install.sh "$TMP/claude.sh"; bash "$TMP/claude.sh"; fi
command -v claude >/dev/null || stop "Claude Code did not install. See https://code.claude.com/docs/en/setup"
echo "ok    Claude Code"

if [ "$OS" = Darwin ] && [ ! -d "/Applications/Google Chrome.app" ] && [ ! -d "$HOME/Applications/Google Chrome.app" ]; then
  open "https://www.google.com/chrome/" || true; stop "Install Google Chrome from the page that just opened."
fi
fetch "$RAW/student-build/files/scripts/foundry.mjs" "$TMP/foundry.mjs"
if [ "${HARNESS_STOP:-}" = tools ]; then node "$TMP/foundry.mjs" setup; exit; fi
trap - ERR
node "$TMP/foundry.mjs" start $REPO
