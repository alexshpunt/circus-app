#!/usr/bin/env bash
# Run from WSL for the first installation, or to repair one. An installed Circus finds and installs its updates by itself.
# Builds the last commit and puts it in place with install.ps1.
set -euo pipefail
readonly POWERSHELL=/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe
readonly POWERSHELL_LIMIT=5m

main() {
  cd "$(dirname "$0")/.."
  local windows_path distribution app_data feed next
  windows_path=$(wslpath -w "$PWD")
  distribution=$(printf '%s' "$windows_path" | cut -d'\' -f4)
  if [[ "$windows_path" != \\\\wsl* || -z "$distribution" ]]; then
    echo 'Install from a checkout in the WSL filesystem.' >&2
    exit 1
  fi
  app_data=$(wslpath -u "$(run_powershell -Command '$env:LOCALAPPDATA' | tr -d '\r\n')")
  feed="$app_data/Circus.feed"
  next="$app_data/Circus.next"

  # Several agents share the checkout. Their installs go one after another.
  exec 8>"${XDG_RUNTIME_DIR:-/tmp}/circus-install.lock"
  flock 8

  # Without the lock, for the same reason as in publish.sh.
  bash windows/publish.sh "$PWD" "$(git rev-parse HEAD)" "$feed" 8>&-
  rm -rf "$next"
  mkdir "$next"
  tar -xzf "$feed/$(jq -r '.targets["windows-x86_64"].url' "$feed/manifest.json")" -C "$next"
  run_powershell -ExecutionPolicy Bypass -File "$(wslpath -w windows/install.ps1)" \
    -Distribution "$distribution" -Checkout "$PWD"
}

# In the background terminal of an agent, PowerShell can stop for ever while it starts. Without a terminal it does not.
run_powershell() {
  timeout "$POWERSHELL_LIMIT" "$POWERSHELL" -NoProfile "$@" </dev/null 2>&1 | cat
}

main
