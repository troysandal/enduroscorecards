#!/usr/bin/env bash
# Every check a store release has to pass, on the commit that is checked out.
#
#   check.sh                       # everything
#   check.sh e2e smoke-android     # only these steps, to look into a failure
#
# A failed step doesn't stop the others, so one run shows everything that is wrong. Exits 1 if any failed.
# The smoke steps ERASE the app's data on their simulator and emulator (see .maestro/README.md).
set -uo pipefail

ROOT=$(git rev-parse --show-toplevel) || exit 1
cd "$ROOT" || exit 1

ALL=(lint format types types-cypress unit e2e build-web smoke-ios release-ios smoke-android release-android)
if [[ $# -gt 0 ]]; then STEPS=("$@"); else STEPS=("${ALL[@]}"); fi
for step in "${STEPS[@]}"; do
  known=no
  for name in "${ALL[@]}"; do [[ $step != "$name" ]] || known=yes; done
  [[ $known == yes ]] || { echo "check: no step '$step'. Steps: ${ALL[*]}" >&2; exit 2; }
done

if [[ -n $(git status --porcelain) ]]; then
  echo "check: commit or remove your changes first. The result has to describe a commit." >&2
  git status --short >&2
  exit 2
fi
SHA=$(git rev-parse --short HEAD)
LOGS=$PWD/.build/release-check/$SHA
mkdir -p "$LOGS"

export ANDROID_HOME=${ANDROID_HOME:-$HOME/Library/Android/sdk}
# What the stores get: no live-reload server and no scanner, whatever .env or the shell says.
export CAP_DEV=false VITE_ENABLE_CARD_SCANNER=false
# These would override this checkout's own .env, or build and test in another mode.
unset NODE_ENV CERT_KEY_PATH CERT_CRT_PATH

SERVER=""
stop_server() {
  if [[ -n $SERVER ]]; then
    kill "$SERVER" 2>/dev/null
    wait "$SERVER" 2>/dev/null
  fi
  SERVER=""
}
trap stop_server EXIT
trap 'exit 130' INT TERM HUP

# Cypress needs a server for this checkout. One that is already running may serve another worktree, so
# this starts its own on a free port.
e2e() {
  local port=5180 i result
  while lsof -nP -iTCP:$port -sTCP:LISTEN >/dev/null 2>&1; do port=$((port + 1)); done
  node node_modules/vite/bin/vite.js --port $port --strictPort >"$LOGS/vite.log" 2>&1 &
  SERVER=$!
  for ((i = 0; i < 60; i++)); do
    curl -skf "https://localhost:$port" >/dev/null && break
    kill -0 "$SERVER" 2>/dev/null || break
    sleep 1
  done
  # If our server stopped, whatever answers on this port isn't this checkout.
  if ! kill -0 "$SERVER" 2>/dev/null || ! curl -skf "https://localhost:$port" >/dev/null; then
    stop_server
    echo "The dev server didn't answer on https://localhost:$port. Without cert.key and cert.crt (or a .env"
    echo "that points at them) it serves plain http. Its log:"
    cat "$LOGS/vite.log"
    return 1
  fi
  # Cypress can't start under Electron's node mode, which some terminals pass on.
  env -u ELECTRON_RUN_AS_NODE npm run test:e2e -- --config "baseUrl=https://localhost:$port"
  result=$?
  stop_server
  return $result
}

native_web() { npx vite build --mode capacitor && npx cap sync "$1"; }

# The smoke tests run debug builds. Release builds differ (R8 shrinks the Android code, Swift is optimized),
# so they are compiled too, unsigned: signing and uploading are done by hand.
release_ios() {
  native_web ios && xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release \
    -destination 'generic/platform=iOS' -derivedDataPath .build/ios-release CODE_SIGNING_ALLOWED=NO build -quiet
}
release_android() { native_web android && (cd android && ./gradlew --quiet bundleRelease); }

run() {
  case $1 in
    lint) npm run lint ;;
    format) npm run format:check ;;
    types) npm run compile ;;
    types-cypress) npx tsc --noEmit -p cypress/tsconfig.json ;;
    unit) npx vitest run ;;
    e2e) e2e ;;
    build-web) npm run build ;;
    smoke-ios) npm run test:smoke:ios ;;
    release-ios) release_ios ;;
    smoke-android) npm run test:smoke:android ;;
    release-android) release_android ;;
    *) echo "No command for step '$1'"; return 1 ;;
  esac
}

FAILED=()
echo "Checking $SHA. Logs: $LOGS"
for step in "${STEPS[@]}"; do
  start=$SECONDS
  if run "$step" >"$LOGS/$step.log" 2>&1; then result=ok; else result=FAILED; FAILED+=("$step"); fi
  printf '%-16s %-7s %4ds\n' "$step" "$result" $((SECONDS - start))
done

# cap sync can rewrite native project files. A change means the commit isn't what was built.
changed=$(git status --porcelain)
if [[ -n $changed ]]; then
  printf 'The checks left changed or new files:\n%s\n' "$changed"
  FAILED+=(clean-tree)
fi
if [[ $(git rev-parse --short HEAD) != "$SHA" ]]; then
  echo "HEAD moved during the run, so the result doesn't describe one commit."
  FAILED+=(same-commit)
fi

if [[ ${#FAILED[@]} -gt 0 ]]; then
  echo "FAILED on $SHA: ${FAILED[*]}"
  exit 1
fi
if [[ $# -gt 0 ]]; then
  echo "PARTIAL: $SHA passed ${STEPS[*]}. A release needs a run with no arguments."
else
  echo "PASSED: $SHA passed every check."
fi
