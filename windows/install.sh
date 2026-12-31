#!/usr/bin/env bash
# Run from WSL for the first installation, or to repair one. An installed Circus finds and installs its updates by itself.
# Builds the last commit and puts it in place with install.ps1.
# Usage: install.sh          Circus Dev, which shows each commit of this checkout.
#        install.sh stable   Circus, which follows the branch main in a checkout of its own.
#        install.sh prototype   Circus Prototype, which follows the branch develop in a checkout of its own.
set -euo pipefail
readonly POWERSHELL=/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe
readonly POWERSHELL_LIMIT=5m
readonly OWN_CHECKOUTS="${XDG_DATA_HOME:-$HOME/.local/share}/circus"

main() {
  local folder=Circus windows_path distribution app_data feed next
  cd "$(dirname "$0")/.."
  case "${1:-}" in
    '') ;;
    stable)
      folder=CircusStable
      get_own_checkout "$OWN_CHECKOUTS/stable" main
      cd "$OWN_CHECKOUTS/stable"
      ;;
    prototype)
      folder=CircusPrototype
      get_own_checkout "$OWN_CHECKOUTS/prototype" develop
      cd "$OWN_CHECKOUTS/prototype"
      ;;
    *)
      echo "Usage: $0 [stable|prototype]" >&2
      exit 1
      ;;
  esac
  windows_path=$(wslpath -w "$PWD")
  distribution=$(printf '%s' "$windows_path" | cut -d'\' -f4)
  if [[ "$windows_path" != \\\\wsl* || -z "$distribution" ]]; then
    echo 'Install from a checkout in the WSL filesystem.' >&2
    exit 1
  fi
  app_data=$(wslpath -u "$(run_powershell -Command '$env:LOCALAPPDATA' | tr -d '\r\n')")
  feed="$app_data/$folder.feed"
  # The prototype takes the builds of Circus Dev, see InstallFolder.cs.
  [[ $folder != CircusPrototype ]] || feed="$app_data/Circus.feed"
  next="$app_data/$folder.next"

  # Several agents share the checkout. Their installs go one after another.
  exec 8>"${XDG_RUNTIME_DIR:-/tmp}/circus-install.lock"
  flock 8

  # Without the lock, for the same reason as in publish.sh. A build only for the prototype would be an update of Circus Dev.
  [[ $folder == CircusPrototype && -f "$feed/manifest.json" ]] \
    || bash windows/publish.sh "$PWD" "$(git rev-parse HEAD)" "$feed" 8>&-
  rm -rf "$next"
  mkdir "$next"
  tar -xzf "$feed/$(jq -r '.targets["windows-x86_64"].url' "$feed/manifest.json")" -C "$next"
  run_powershell -ExecutionPolicy Bypass -File "$(wslpath -w windows/install.ps1)" \
    -Distribution "$distribution" -Checkout "$PWD" -Folder "$folder"
}

# Nobody works in this checkout. The app itself moves it on with its branch later, see src/follow.mjs.
get_own_checkout() {
  local checkout=$1 branch=$2
  if [[ -d "$checkout/.git" ]]; then
    git -C "$checkout" fetch --quiet origin "$branch"
    git -C "$checkout" merge --quiet --ff-only FETCH_HEAD
  else
    git clone --quiet --single-branch --branch "$branch" "$(git remote get-url origin)" "$checkout"
  fi
}

# In the background terminal of an agent, PowerShell can stop for ever while it starts. Without a terminal it does not.
run_powershell() {
  timeout "$POWERSHELL_LIMIT" "$POWERSHELL" -NoProfile "$@" </dev/null 2>&1 | cat
}

main "$@"
