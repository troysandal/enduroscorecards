# Maestro smoke tests

Short flows that check what Cypress can't: the real iOS and Android builds, their native plugins, the
keyboard and saved data. Run them before committing a change to native code, a Capacitor plugin or `src/db`.
UI details and scoring belong in Cypress and vitest, not here.

## Install

Needs Java 17 or 21 and Maestro 2.14.0 or later:

```
curl -fsSL https://get.maestro.mobile.dev | MAESTRO_VERSION=2.14.0 bash
```

## Run

```
npm run test:smoke:ios                              # build, install and run on the iPhone 17 simulator
npm run test:smoke:android                          # the same on the Pixel_5 emulator
npm run test:smoke:ios -- --no-build                # reuse the last build
npm run test:smoke:ios -- --flow 03-persistence     # one flow
npm run test:smoke:android -- --device Pixel_Play   # another AVD or simulator, by exact name
```

- **The app's data on that simulator or emulator is erased.** Phones are refused, and other running
  emulators are left alone.
- Don't build for both platforms at once: they share `dist/`. With `--no-build` they can run side by side.
- The build runs `cap sync`, which can change files in `android/` and `ios/`. The script lists any changes;
  check them before you commit.

## Flows

| Flow | Checks |
|---|---|
| `01-cold-launch` | First launch, example races, app version |
| `02-score-a-race` | Add, name, score and save a card |
| `03-persistence` | An unsaved edit survives the background; a saved card survives a kill |
| `04-discard-guard` | The system "Discard changes?" dialog; Android's Back button |
| `05-date-picker` | The native date picker |
| `06-unsaved-edits` | Unsaved edits come back after the phone closes the app in the background |
| `07-keyboard-layout` | The layout with the OS keyboard, then our keypad |

Known limits:

- Photos and the share sheet aren't covered: check those by hand.
- "Saved" appears before `races.json` is written. `03` goes Home first to give the write time; if it ever
  fails at random, look there.
- Safe areas are only checked by eye, in the screenshots from `01` and `07`.

## When a flow fails

Results go to `screenshots/smoke/<platform>/<time>/<flow>/` (git-ignored): a screenshot, the screen's elements
as JSON, and logs. To see what Maestro sees on the current screen, run `maestro --device <id> hierarchy`.

**Keyboard:** `07` needs the full on-screen keyboard, which both platforms hide or shrink when a hardware
keyboard is connected. The script turns that off for the run and puts your settings back, so run the flow
through the script, not with `maestro test`. On Android, `07` can only check that the system keyboard goes
away when our keypad opens (issue #16) on an emulator with no hardware keyboard: `hw.keyboard=no` in the
AVD's `config.ini`. On others the script says it is skipping that check.

## Writing a flow

- Start from `subflows/fresh-home.yaml` or `subflows/new-time-keeper.yaml`, so flows don't depend on each other.
- Select by visible text or `aria-label`. Maestro can't see `data-cy`. A Home row is one element that reads
  "name date type score", so match it with a pattern.
- Never wait a fixed time. Use `extendedWaitUntil` after a launch or for a slow system screen, and assertions elsewhere.
- No screen coordinates. `point` is only used relative to a field, to put the cursor after its text.
- Break the feature once and check that the flow fails.
