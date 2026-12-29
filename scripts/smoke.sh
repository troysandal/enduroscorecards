#!/usr/bin/env bash
# Maestro smoke tests (.maestro/) on an iOS simulator or an Android emulator. See .maestro/README.md.
# Builds the app with its files bundled (no dev server), installs it and runs the flows.
#
# Usage:
#   scripts/smoke.sh ios     [--device "iPhone 17" | --device <udid>]             [--no-build] [--flow NAME]
#   scripts/smoke.sh android [--device Pixel_5 (AVD name) | --device emulator-5554] [--no-build] [--flow NAME]
#
# The flows ERASE the app's data on that device. Only simulators and emulators are accepted, and every
# command names the device, so a connected phone or another running emulator is never touched.
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT=$PWD

die() { echo "smoke: $*" >&2; exit 1; }

PLATFORM=${1:-}
shift || true
DEVICE=""
FLOW=""
BUILD=1
while [[ $# -gt 0 ]]; do
  case $1 in
    --device) DEVICE=${2:?--device needs a value}; shift 2 ;;
    --flow) FLOW=${2:?--flow needs a value}; shift 2 ;;
    --no-build) BUILD=0; shift ;;
    *) die "unknown argument: $1" ;;
  esac
done

# Not read from the environment: the flows clear this app's data, so it must be the app built here.
APP_ID=com.troysandal.enduroscorecards
export ANDROID_HOME=${ANDROID_HOME:-$HOME/Library/Android/sdk}
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$HOME/.maestro/bin:$PATH"
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DISABLE_UPDATE_CHECK=true

TARGET=.maestro
if [[ -n $FLOW ]]; then
  TARGET=.maestro/${FLOW%.yaml}.yaml
  [[ -f $TARGET ]] || die "no such flow: $TARGET"
fi

need_maestro() {
  command -v maestro >/dev/null || die "Maestro is not installed. See .maestro/README.md."
}

build_web() {
  # Explicit values, so a dev server or scanner setting in .env or the shell can't leak in.
  export CAP_DEV=false VITE_ENABLE_CARD_SCANNER=false
  npx vite build --mode capacitor
  npx cap sync "$1"
  local changed
  changed=$(git status --porcelain -- android ios)
  [[ -z $changed ]] || printf 'smoke: android/ or ios/ has changes (cap sync can cause them); check before committing:\n%s\n' "$changed" >&2
}

HARDWARE_KEYBOARD=yes
run_flows() {
  local out=screenshots/smoke/$PLATFORM
  mkdir -p "$out"
  echo "==> maestro: $TARGET on $1"
  maestro --device "$1" test -e APP_ID="$APP_ID" -e HARDWARE_KEYBOARD="$HARDWARE_KEYBOARD" --test-output-dir "$out" "$TARGET"
}

# Being killed can skip the EXIT trap, which puts the device's settings back. Exiting runs it.
exit_on_signals() {
  trap 'exit 129' HUP
  trap 'exit 130' INT
  trap 'exit 143' TERM
}

# With a hardware keyboard connected, which is the default, iOS shrinks its on-screen keyboard to a small
# toolbar. The keyboard flow needs the full one, so this setting changes for the run and is put back on exit.
UDID=""
MINIMIZE_BEFORE=""
minimize_pref() { # read | write VALUE | delete
  local verb=$1; shift
  xcrun simctl spawn "$UDID" defaults "$verb" com.apple.keyboard.preferences AutomaticMinimizationEnabled "$@"
}
restore_ios_keyboard() {
  if [[ -z $MINIMIZE_BEFORE ]]; then
    minimize_pref delete || true
  else
    minimize_pref write -int "$MINIMIZE_BEFORE" || true
  fi
}
show_full_ios_keyboard() {
  MINIMIZE_BEFORE=$(minimize_pref read 2>/dev/null || true) # empty: not set
  trap restore_ios_keyboard EXIT
  exit_on_signals
  minimize_pref write -int 0
}

ios() {
  local device=${DEVICE:-"iPhone 17"} udid
  # The exact name, or a UDID. Newest runtime wins: simctl lists runtimes oldest to newest.
  # simctl only lists simulators, so a connected iPhone can't match.
  udid=$(xcrun simctl list devices available | DEVICE=$device awk '
    /^-- / {ios = /^-- iOS /; next}
    ios && match($0, /\([0-9A-F-]{36}\)/) {
      id = substr($0, RSTART+1, RLENGTH-2)
      if (substr($0, 5, RSTART-6) == ENVIRON["DEVICE"] || id == ENVIRON["DEVICE"]) found = id
    }
    END {print found}')
  [[ -n $udid ]] || die "no simulator called '$device'"
  need_maestro
  echo "==> iOS simulator: $device ($udid)"

  local app=$ROOT/.build/ios/Build/Products/Debug-iphonesimulator/App.app
  if [[ $BUILD -eq 1 ]]; then
    build_web ios
    xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug \
      -destination "id=$udid" -derivedDataPath "$ROOT/.build/ios" build -quiet
  fi
  [[ -d $app ]] || die "App.app not found; run without --no-build"

  xcrun simctl bootstatus "$udid" -b >/dev/null
  xcrun simctl install "$udid" "$app"
  UDID=$udid
  show_full_ios_keyboard
  run_flows "$udid"
}

# The serial of the running emulator with this AVD name, or nothing.
serial_for_avd() {
  local s serials
  serials=$(adb devices | awk '$1 ~ /^emulator-[0-9]+$/ && $2 == "device" {print $1}')
  for s in $serials; do
    if [[ $(adb -s "$s" emu avd name 2>/dev/null | head -1 | tr -d '\r') == "$1" ]]; then
      echo "$s"
      return
    fi
  done
}

SERIAL=""

# AVDs with a hardware keyboard hide the on-screen one, or shrink it to a small stylus toolbar. The
# keyboard flow needs the full one, so these two settings change for the run and are put back on exit.
IME_BEFORE=""
STYLUS_BEFORE=""
get_secure() { adb -s "$SERIAL" shell settings get secure "$1" | tr -d '\r'; }
put_secure() { # NAME VALUE, where "null" means it was not set
  if [[ -z $2 || $2 == null ]]; then
    adb -s "$SERIAL" shell settings delete secure "$1" >/dev/null
  else
    adb -s "$SERIAL" shell settings put secure "$1" "$2"
  fi
}
# The keyboard app only reads the settings when it starts.
restart_keyboard_app() {
  local ime
  ime=$(get_secure default_input_method)
  [[ -z $ime || $ime == null ]] || adb -s "$SERIAL" shell am force-stop "${ime%%/*}"
}
restore_android_keyboard() {
  put_secure show_ime_with_hard_keyboard "$IME_BEFORE" || true
  put_secure stylus_handwriting_enabled "$STYLUS_BEFORE" || true
  restart_keyboard_app || true
}
show_full_android_keyboard() {
  IME_BEFORE=$(get_secure show_ime_with_hard_keyboard)
  STYLUS_BEFORE=$(get_secure stylus_handwriting_enabled)
  trap restore_android_keyboard EXIT
  exit_on_signals
  put_secure show_ime_with_hard_keyboard 1
  put_secure stylus_handwriting_enabled 0
  restart_keyboard_app
}

android() {
  local device=${DEVICE:-Pixel_5} i log=$ROOT/.build/emulator.log pid
  command -v adb >/dev/null && command -v emulator >/dev/null || die "adb and emulator not found in $ANDROID_HOME"
  if [[ $device =~ ^emulator-[0-9]+$ ]]; then
    # No grep -q here or below: it can close the pipe early, which pipefail reports as a failure.
    adb devices | awk '$2 == "device" {print $1}' | grep -x "$device" >/dev/null || die "$device is not running"
    SERIAL=$device
  else
    # Anything else must be an AVD, so a phone's serial stops here.
    emulator -list-avds | grep -xF -- "$device" >/dev/null || die "'$device' is not an emulator. Phones are refused: the flows erase the app's data."
    SERIAL=$(serial_for_avd "$device")
  fi
  need_maestro

  if [[ -z $SERIAL ]]; then
    echo "==> starting $device"
    mkdir -p "$ROOT/.build"
    nohup emulator -avd "$device" -no-snapshot-save -no-audio >"$log" 2>&1 &
    pid=$!
    for ((i = 0; i < 90; i++)); do
      SERIAL=$(serial_for_avd "$device")
      [[ -n $SERIAL ]] && break
      kill -0 "$pid" 2>/dev/null || die "$device stopped while starting: $(tail -3 "$log")"
      sleep 2
    done
    [[ -n $SERIAL ]] || die "$device did not start"
  fi
  for ((i = 0; i < 90; i++)); do
    [[ $(adb -s "$SERIAL" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r') == 1 ]] && break
    sleep 2
  done
  [[ $i -lt 90 ]] || die "$SERIAL did not finish booting"
  echo "==> Android emulator: $device ($SERIAL)"

  local apk=$ROOT/android/app/build/outputs/apk/debug/app-debug.apk
  if [[ $BUILD -eq 1 ]]; then
    build_web android
    (cd android && ./gradlew --quiet assembleDebug)
  fi
  [[ -f $apk ]] || die "debug APK not found; run without --no-build"
  adb -s "$SERIAL" install -r "$apk" >/dev/null

  # Configuration shows -keyb when there is no hardware keyboard.
  if adb -s "$SERIAL" shell dumpsys window | grep -- '-keyb/' >/dev/null; then
    HARDWARE_KEYBOARD=no
  else
    echo "smoke: $device has a hardware keyboard, so 07 can't check that the OS keyboard goes away (see .maestro/README.md)" >&2
  fi
  show_full_android_keyboard
  run_flows "$SERIAL"
}

case $PLATFORM in
  ios) ios ;;
  android) android ;;
  *) die "usage: $0 ios|android [--device NAME] [--no-build] [--flow NAME]" ;;
esac
