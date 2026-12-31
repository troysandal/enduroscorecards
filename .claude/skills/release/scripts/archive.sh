#!/usr/bin/env bash
# Keeps a copy of the builds that were uploaded to the stores. Crash reports can't be read without them, and
# the next build or a clean-up removes the originals.
#
#   archive.sh 1.3 11     # version and build, after both uploads
#
# Saves ios/1.3-11.xcarchive.zip and "android/v1.3 (11) app-release.aab" in ~/depot/timecard_releases. A copy
# that is already there is checked and never replaced. One platform failing doesn't stop the other. Exits 1 if
# either failed.
#
# For tests: TIMECARD_RELEASES, TIMECARD_XCODE_ARCHIVES and TIMECARD_AAB replace the folders and the bundle.
set -uo pipefail
shopt -s nullglob

APP_ID=com.troysandal.enduroscorecards
VERSION=${1:-}
BUILD=${2:-}
# The same rules as scripts/set-version.mjs.
if [[ $# -ne 2 || ! $VERSION =~ ^[0-9]+\.[0-9]+(\.[0-9]+)?$ || ! $BUILD =~ ^[1-9][0-9]*$ ]]; then
  echo "Usage: archive.sh <version> <build>, for example: archive.sh 1.3 11" >&2
  exit 2
fi

# The builds are in the main checkout, also when this runs from a worktree.
GIT_DIR_MAIN=$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --path-format=absolute --git-common-dir) || exit 1
MAIN=$(dirname "$GIT_DIR_MAIN")
RELEASES=${TIMECARD_RELEASES:-$HOME/depot/timecard_releases}
ARCHIVES=${TIMECARD_XCODE_ARCHIVES:-$HOME/Library/Developer/Xcode/Archives}
AAB=${TIMECARD_AAB:-$MAIN/android/app/release/app-release.aab}

SCRATCH=$(mktemp -d) || exit 1
PARTIAL=""
cleanup() {
  rm -rf "$SCRATCH"
  if [[ -n $PARTIAL ]]; then rm -f "$PARTIAL"; fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP

fail() {
  echo "archive: $PLATFORM: $*" >&2
  return 1
}

plist() { plutil -extract "$2" raw -o - "$1/Info.plist" 2>/dev/null; }

# Prints "app-id version build" of an archive.
identity() {
  echo "$(plist "$1" ApplicationProperties.CFBundleIdentifier)" \
    "$(plist "$1" ApplicationProperties.CFBundleShortVersionString)" \
    "$(plist "$1" ApplicationProperties.CFBundleVersion)"
}

# Prints the build number of every successful upload of an archive, one per line.
uploads() {
  local count i
  count=$(plist "$1" Distributions) || return 0
  [[ $count =~ ^[0-9]+$ ]] || return 0
  for ((i = 0; i < count; i++)); do
    if [[ $(plist "$1" "Distributions.$i.destination") == upload &&
      $(plist "$1" "Distributions.$i.uploadEvent.state") == success ]]; then
      plist "$1" "Distributions.$i.uploadedBuildNumber"
    fi
  done
}

uuids() { dwarfdump --uuid "$1" 2>/dev/null | awk '{print $2, $3}' | sort; }

# Whether a zip holds the same archive. Xcode can add to an archive's own Info.plist later, so there only the
# app, version and build have to match.
zip_matches() {
  local zip=$1 archive=$2 out differences saved
  out=$(mktemp -d "$SCRATCH/zip.XXXXXX") || return 1
  ditto -x -k "$zip" "$out" 2>/dev/null || return 1
  saved=("$out"/*.xcarchive)
  [[ ${#saved[@]} -eq 1 ]] || return 1
  [[ $(identity "${saved[0]}") == "$APP_ID $VERSION $BUILD" ]] || return 1
  # Both copies of the file must exist. They are set aside so that diff sees only the rest.
  mkdir "$out/rest" || return 1
  ditto "$archive" "$out/rest/original" || return 1
  rm "$out/rest/original/Info.plist" "${saved[0]}/Info.plist" || return 1
  differences=$(diff -rq "$out/rest/original" "${saved[0]}" 2>&1) || return 1
  [[ -z $differences ]]
}

save_ios() {
  local PLATFORM=iOS archive found uploaded app dest near=""
  local matches=()
  for archive in "$ARCHIVES"/*/*.xcarchive; do
    found=$(identity "$archive")
    [[ $found == "$APP_ID "* ]] || continue
    uploaded=$(uploads "$archive" | sort -u | tr '\n' ' ')
    uploaded=${uploaded% }
    if [[ $found == "$APP_ID $VERSION $BUILD" && $uploaded == "$BUILD" ]]; then
      matches+=("$archive")
    elif [[ $found == "$APP_ID $VERSION $BUILD" || " $uploaded " == *" $BUILD "* ]]; then
      near+="  ${archive##*/}: built as ${found#"$APP_ID "}, uploaded as ${uploaded:-nothing}"$'\n'
    fi
  done
  if [[ ${#matches[@]} -ne 1 ]]; then
    fail "${#matches[@]} archives of $VERSION ($BUILD) were uploaded under that number; there must be one"
    if [[ ${#matches[@]} -gt 0 ]]; then printf '  %s\n' "${matches[@]##*/}" >&2; fi
    if [[ -n $near ]]; then printf 'Close, but not it:\n%s' "$near" >&2; fi
    return 1
  fi

  archive=${matches[0]}
  app=$(uuids "$archive/Products/Applications/App.app/App")
  if [[ -z $app || $app != "$(uuids "$archive/dSYMs/App.app.dSYM")" ]]; then
    fail "${archive##*/} doesn't have the symbols (App.app.dSYM) of its app"
    return 1
  fi

  dest="$RELEASES/ios/$VERSION-$BUILD.xcarchive.zip"
  if [[ -e $dest ]]; then
    zip_matches "$dest" "$archive" || { fail "$dest is damaged or another build. Not replaced"; return 1; }
    echo "iOS: already saved, and the same: $dest"
    return 0
  fi
  mkdir -p "$RELEASES/ios" || return 1
  PARTIAL="$dest.partial"
  ditto -c -k --keepParent "$archive" "$PARTIAL" || { fail "couldn't write the zip"; return 1; }
  zip_matches "$PARTIAL" "$archive" || { fail "the new zip isn't the same as the archive"; return 1; }
  mv "$PARTIAL" "$dest" || return 1
  PARTIAL=""
  echo "iOS: saved $dest"
}

# Prints "app-id version build" of a bundle. Its manifest is a protobuf: a name and a value, each after a byte
# with its length. Matching the whole name leaves out platformBuildVersionCode.
bundle_identity() {
  unzip -p "$1" base/manifest/AndroidManifest.xml 2>/dev/null | perl -0777 -ne '
    for my $name (qw(package versionName versionCode)) {
      my $length = chr(length $name);
      push @found, substr($_, $+[0], ord $1) if /\x12\Q$length$name\E\x1a(.)/s;
    }
    print "@found";'
}

save_android() {
  local PLATFORM=Android found names mapping dest
  [[ -f $AAB ]] || { fail "no bundle at $AAB"; return 1; }
  found=$(bundle_identity "$AAB")
  if [[ $found != "$APP_ID $VERSION $BUILD" ]]; then
    fail "$AAB is ${found:-unreadable}, not $APP_ID $VERSION $BUILD"
    return 1
  fi
  unzip -tq "$AAB" >/dev/null 2>&1 || { fail "$AAB is damaged"; return 1; }
  names=$(unzip -Z1 "$AAB")
  if ! grep -qE '^META-INF/[^/]+\.SF$' <<<"$names" || ! grep -qE '^META-INF/[^/]+\.(RSA|EC|DSA)$' <<<"$names"; then
    fail "$AAB isn't signed, so it can't be what was uploaded"
    return 1
  fi
  mapping=$(unzip -p "$AAB" BUNDLE-METADATA/com.android.tools.build.obfuscation/proguard.map 2>/dev/null | wc -c)
  [[ $mapping -gt 0 ]] || { fail "$AAB has no mapping file"; return 1; }

  dest="$RELEASES/android/v$VERSION ($BUILD) app-release.aab"
  if [[ -e $dest ]]; then
    cmp -s "$AAB" "$dest" || { fail "$dest is damaged or another build. Not replaced"; return 1; }
    echo "Android: already saved, and the same: $dest"
    return 0
  fi
  mkdir -p "$RELEASES/android" || return 1
  PARTIAL="$dest.partial"
  cp -p "$AAB" "$PARTIAL" || { fail "couldn't copy the bundle"; return 1; }
  cmp -s "$AAB" "$PARTIAL" || { fail "the copy isn't the same as the bundle"; return 1; }
  mv "$PARTIAL" "$dest" || return 1
  PARTIAL=""
  echo "Android: saved $dest"
}

STATUS=0
save_ios || STATUS=1
if [[ -n $PARTIAL ]]; then rm -f "$PARTIAL"; PARTIAL=""; fi
save_android || STATUS=1
exit $STATUS
