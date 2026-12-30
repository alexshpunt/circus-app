#!/usr/bin/env bash
# Builds the files of a release: the app with .NET in it, its manifest and the installer. It publishes nothing.
# .NET is a file of its own, because it changes once a month and the app each night. See Updates.cs.
# Usage: release.sh <checkout> <commit> <address of the release files> <empty folder for the files>
set -euo pipefail
export LC_ALL=C

main() {
  local checkout=$1 commit=$2 address=$3 out=$4
  # Not local: the trap runs outside of this function.
  work=$(mktemp -d)
  trap 'rm -rf "$work"' EXIT
  CIRCUS_COMMIT=$commit
  CIRCUS_VERSION="0.2.$(git -C "$checkout" rev-list --count "$commit")"
  export CIRCUS_COMMIT CIRCUS_VERSION

  mkdir -p "$work/source" "$out"
  git -C "$checkout" archive "$commit" | tar -x -C "$work/source"
  # ContinuousIntegrationBuild takes the folder of the build out of the program and its symbols.
  bash "$work/source/windows/build-package.sh" "$work/source" "$work/app" \
    -p:SelfContained=true -p:SatelliteResourceLanguages=en -p:ContinuousIntegrationBuild=true
  cp "$work/source/LICENSE" "$work/source/THIRD-PARTY-NOTICES.md" "$work/app"

  copy_licenses "$work/app"
  split_runtime "$work/app" "$work/runtime"
  local app="Circus-$CIRCUS_VERSION-windows-x86_64.tar.gz" runtime
  runtime="Circus-dotnet-$(hash_of "$work/runtime/runtime.json" | cut -c1-12)-windows-x86_64.tar.gz"
  pack "$work/app" "$out/$app"
  pack "$work/runtime" "$out/$runtime"
  jq --arg url "$address/$app" --arg sha256 "$(hash_of "$out/$app")" \
    --arg runtimeUrl "$address/$runtime" --arg runtimeSha256 "$(hash_of "$out/$runtime")" --arg list "$(hash_of "$work/runtime/runtime.json")" \
    '. + {targets: {"windows-x86_64": {url: $url, sha256: $sha256, runtime: {url: $runtimeUrl, sha256: $runtimeSha256, list: $list}}}}' \
    "$work/app/version.json" >"$out/manifest.json"
  cp "$work/source/windows/get.ps1" "$out/install.ps1"
}

# Microsoft wants its texts next to its files. Those of .NET go with the runtime, because they change together.
copy_licenses() {
  local app=$1 packages="${NUGET_PACKAGES:-$HOME/.nuget/packages}" library name
  jq -r '.libraries | keys[] | ascii_downcase | select(startswith("runtimepack.") or startswith("microsoft.web.webview2/"))' \
    "$app/Circus.deps.json" | while IFS= read -r library; do
      name=${library#runtimepack.}
      for text in "$packages/$name"/{LICENSE,NOTICE,THIRD-PARTY-NOTICES}{,.*}; do
        [[ -f "$text" ]] || continue
        cp "$text" "$app/license-${name%%/*}-$(basename "$text" | tr '[:upper:]' '[:lower:]' | sed 's/\.txt$//').txt"
      done
  done
}

# Moves the files of .NET into a folder of their own, with a list of their hashes. An installed app that has the same
# list takes the files from its own folder.
split_runtime() {
  local app=$1 runtime=$2 file
  mkdir "$runtime"
  jq -r '.targets[] | to_entries[] | select(.key | startswith("runtimepack.")) | .value | (.runtime, .native) // {} | keys[]' \
    "$app/Circus.deps.json" | sort -u | while IFS= read -r file; do mv "$app/$file" "$runtime/"; done
  mv "$app"/license-microsoft.*.runtime.* "$runtime/"
  (cd "$runtime" && sha256sum -- * | jq -Rn '{files: [inputs | split("  ") | {key: .[1], value: .[0]}] | from_entries}') >"$app/runtime.json"
  mv "$app/runtime.json" "$runtime/"
}

# The same files give the same archive.
pack() {
  tar -C "$1" --sort=name --mtime=@0 --owner=0 --group=0 --numeric-owner -cf - . | gzip -9n >"$2"
}

hash_of() { sha256sum "$1" | cut -d' ' -f1; }

main "$@"
