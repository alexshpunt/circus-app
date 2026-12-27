#!/usr/bin/env bash
# Builds one commit into a package of the app and the watcher, and offers it to the installed app.
# The watcher of the app runs this after a commit: see src/publisher.mjs.
# Usage: publish.sh <checkout> <commit> <feed folder>
set -euo pipefail

# The user works on this computer.
readonly BUILD_JOBS=4
readonly KEPT_PACKAGES=3
readonly CACHE="${XDG_CACHE_HOME:-$HOME/.cache}/circus"

main() {
  local checkout=$1 commit=$2 feed=$3
  mkdir -p "$CACHE" "$feed"
  # Several windows and agents can ask for a build. One runs, and the others use its result.
  exec 9>"$CACHE/publish.lock"
  flock 9
  if [[ "$(jq -r .commit "$feed/manifest.json" 2>/dev/null)" == "$commit" ]]; then
    echo "$commit is already published"
    return
  fi

  CIRCUS_COMMIT=$commit
  # 0.1 counted the commits of an earlier repository, so 0.2 keeps the new numbers above the old ones.
  CIRCUS_VERSION="0.2.$(git -C "$checkout" rev-list --count "$commit")"
  export CIRCUS_COMMIT CIRCUS_VERSION
  renice -n 19 $$ >/dev/null

  copy_sources "$checkout" "$commit" "$CACHE/source"
  # Without the lock: the compiler server of .NET goes on after the build and would keep it.
  build "$CACHE/source" "$CACHE/package" 9>&-
  publish "$CACHE/package" "$feed"
  echo "Published Circus $CIRCUS_VERSION ($(git -C "$checkout" log -1 --format='%h %s' "$commit"))"
}

# Uncommitted work of other agents stays out of the build.
copy_sources() {
  rm -rf "$3"
  mkdir "$3"
  git -C "$1" archive "$2" | tar -x -C "$3"
}

build() {
  local source=$1 package=$2
  rm -rf "$package"
  mkdir -p "$package/wsl"
  (cd "$source" && node src/build.mjs)
  dotnet publish "$source/windows/Circus.csproj" -c Release --tl:off -maxcpucount:$BUILD_JOBS -o "$package" \
    -p:Version="$CIRCUS_VERSION" -p:SourceRevisionId="$CIRCUS_COMMIT"

  (cd "$source" && xargs -a windows/watcher-files.txt cp --parents -t "$package/wsl")

  jq -n --arg version "$CIRCUS_VERSION" --arg commit "$CIRCUS_COMMIT" '{version: $version, commit: $commit}' \
    >"$package/version.json"
}

# The app reads the manifest at any time, so it comes last and in one step.
publish() {
  local package=$1 feed=$2 name part hash
  name="Circus-$CIRCUS_VERSION-${CIRCUS_COMMIT:0:12}.tar.gz"
  part="$feed/$name.part"
  tar -C "$package" -czf "$part" .
  hash=$(sha256sum "$part" | cut -d' ' -f1)
  mv "$part" "$feed/$name"
  jq --arg url "$name" --arg sha256 "$hash" '. + {targets: {"windows-x86_64": {url: $url, sha256: $sha256}}}' \
    "$package/version.json" >"$feed/manifest.json.part"
  mv "$feed/manifest.json.part" "$feed/manifest.json"
  find "$feed" -maxdepth 1 -name 'Circus-*.tar.gz' -printf '%T@ %p\n' | sort -rn | tail -n +$((KEPT_PACKAGES + 1)) \
    | cut -d' ' -f2- | xargs -r -d '\n' rm
}

main "$@"
