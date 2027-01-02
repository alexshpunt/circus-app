#!/usr/bin/env bash
# Builds the files of a release: the app with .NET in it, Circus Core, the manifest and the installer. It publishes nothing.
# .NET and Circus Core are files of their own, because they change less often than the app. See Updates.cs.
# Usage: release.sh <checkout> <commit> <address of the release files> <empty folder for the files>
set -euo pipefail
export LC_ALL=C

readonly CORE_RELEASES=https://github.com/alexshpunt/circus-core/releases/download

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
  local core
  core=$(core_version "$work/source")
  local package
  package=$(download_core "$core" "$out")
  jq --arg url "$address/$app" --arg sha256 "$(hash_of "$out/$app")" \
    --arg runtimeUrl "$address/$runtime" --arg runtimeSha256 "$(hash_of "$out/$runtime")" --arg list "$(hash_of "$work/runtime/runtime.json")" \
    --arg core "$core" --arg coreUrl "$address/$package" --arg coreSha256 "$(hash_of "$out/$package")" \
    '. + {targets: {"windows-x86_64": {url: $url, sha256: $sha256, runtime: {url: $runtimeUrl, sha256: $runtimeSha256, list: $list},
      core: {version: $core, url: $coreUrl, sha256: $coreSha256}}}}' \
    "$work/app/version.json" >"$out/manifest.json"
  cp "$work/source/windows/get.ps1" "$out/install.ps1"
}

# The version that this commit asks for.
core_version() {
  (cd "$1" && node --input-type=module -e "console.log((await import('./src/real/core.mjs')).VERSION)")
}

# The files stay as Circus Core published them. Its own installer, which get.ps1 runs, downloads the other two.
# Prints the name of the package. fork-install.ps1 of the same release expects it.
download_core() {
  local version=$1 out=$2 tag file package=circus-core-windows-x86_64.zip
  tag="fork-$(tr . - <<<"${version#*-fork.}")"
  # A release of Circus Core from before this name has only the former one.
  curl -fsIL --retry 3 -o /dev/null "$CORE_RELEASES/$tag/$package" || package=herdr-core-windows-x86_64.zip
  for file in "$package" "$package.sha256" fork-install.ps1; do
    curl -fsSL --retry 3 -o "$out/$file" "$CORE_RELEASES/$tag/$file"
  done
  [[ "$(hash_of "$out/$package")" == "$(cut -d' ' -f1 "$out/$package.sha256")" ]] || { echo "The download of Circus Core $version is damaged." >&2; exit 1; }
  echo "$package"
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
