#!/usr/bin/env bash
# Builds a folder with the app and the watcher from the source of one commit.
# Usage: CIRCUS_COMMIT=… CIRCUS_VERSION=… build-package.sh <source> <package folder> [option of dotnet publish]…
set -euo pipefail
source=$1 package=$2
shift 2

rm -rf "$package"
mkdir -p "$package/wsl"
(cd "$source" && node src/build.mjs)
dotnet publish "$source/windows/Circus.csproj" -c Release --tl:off -o "$package" \
  -p:Version="$CIRCUS_VERSION" -p:SourceRevisionId="$CIRCUS_COMMIT" "$@"

(cd "$source" && xargs -a windows/watcher-files.txt cp --parents -t "$package/wsl")

jq -n --arg version "$CIRCUS_VERSION" --arg commit "$CIRCUS_COMMIT" '{version: $version, commit: $commit}' \
  >"$package/version.json"
