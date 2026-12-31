# AGENTS.md

This file provides guidance to AI Agents when working with code in this repository.

## Overview

Enduro Score Cards: a Svelte 5 + TypeScript + Vite + Tailwind 4 app that scores Time Keeping (AMA National, NETRA Brand X) and Sprint enduros. It ships as a GitHub Pages web app, a PWA, and Capacitor iOS/Android apps from one codebase. Targets Node 26.

## Commands

```
npm run dev              # vite dev server (https://localhost:5173 if cert.key/cert.crt exist, see `npm run cert`)
npm run dev:cap          # vite dev server http://localhost:5174 for iOS and Android live HMR
npm run lint             # oxlint; `npm run lint:fix` applies the safe fixes
npm run format           # oxfmt, rewrites the files; `npm run format:check` only checks, as CI does
npm run compile          # type check (tsc -b); for cypress/ run `npx tsc --noEmit -p cypress/tsconfig.json`
npm run check:commit     # lint, format check and both type checks; the pre-commit hook runs it
npm run check:push       # unit tests and a build outside `dist`; the pre-push hook runs it
npm test                 # vitest (watch mode); specs live in test/specs
npx vitest run test/specs/test.db.ts   # single spec file
npx vitest run -t "name"               # single test by name
npm run test:coverage
npm run build            # GitHub Pages build (--base=/enduroscorecards/)
npm run build:cap        # Capacitor build + `cap sync`
npm run build:cap:dev    # Capacitor build + `cap sync` + HMR (see npm run dev:cap)
npm run set-version 1.1 9  # version and build number of both apps; the build goes up for every store upload
npm run test:e2e         # all e2e specs (cypress/e2e) in 6 parallel groups; needs the dev server already running
npm run test:e2e -- --groups 3 --config baseUrl=https://localhost:5175  # 3 groups, on a worktree's server; other arguments go to Cypress
npx cypress run --spec cypress/e2e/home.cy.ts
npm run test:smoke:ios     # Maestro smoke tests on a simulator (erases the app's data there)
npm run test:smoke:android # the same on an emulator; phones are refused
scripts/android-memory.py record NAME   # memory use of the app on a connected Android phone; leaves its data alone. See --help
```

- Cypress `baseUrl` is `https://localhost:5173`. Run it against the dev server that's already running; don't start a second one.
- `svelte-check` isn't available; verify UI changes with Cypress.
- Create git worktrees next to the main checkout (`../<name>`), never inside it, such as in `.claude/worktrees`.
- Lint rules are in `.oxlintrc.json`. In `.svelte` files Oxlint checks only the `<script>` block, without the rules that need types (such as unawaited promises) and without `no-unused-vars`. `.svelte.ts` files get every rule, and so do `scripts/` and the root config files, which no type check covers in full. Mark a promise that is deliberately not awaited with `void`.
- Oxfmt decides the layout (`.oxfmtrc.json`): run `npm run format` before committing. The body of an `if`, `else` or loop always has braces and its own lines, never `if (x) { return }`. Oxlint doesn't see a missing brace in Svelte markup, such as in an `onclick`. For a table that reads better by hand, put `// oxfmt-ignore` alone on the line above it. Markdown, YAML and `test/fixtures` are not formatted.
- `scripts/e2e.mjs` groups the specs by the times in `cypress/timings.json`; a spec without a time still runs. After adding or growing specs, refresh the times with `npm run test:e2e -- --update-timings`. A spec file over 60 seconds gets a warning, locally and in CI: split it by topic.
- Git hooks (`.githooks`) run `check:commit` before a commit and `check:push` before a push, except one of only tags or deletions. `npm install` and `npm ci` turn them on (`prepare`). They check the files on disk, not the staged files or the pushed commits, and fail in a worktree without `node_modules`. `--no-verify` skips them; CI still runs every check.
- CI (`.github/workflows`) runs the lint, the format check, both type checks, the unit tests, Cypress (6 groups, one machine each) and `npm run build`. A push to main then deploys `dist` to GitHub Pages.

## Architecture

- **App shell (`src/App.svelte`)**: no router library. It holds the race list and picks between `HomePage` and `EditPage` using `window.history` and `#/edit/<id>` hashes. Leaving the edit page goes through a `popstate` handler with an unsaved-changes (`editDirty`) guard. `src/lib/backButton.ts` routes the Android hardware Back button through `history.back()` so it hits the same guard.
- **Models (`src/models`)**: `race.ts` defines the `Race` discriminated union, keyed on `raceType` (`'sprint' | 'time_keeper'`). Use the `never` exhaustiveness checks when adding a race type.
- **View models (`src/viewModels`)**: Svelte 5 rune classes (`*.svelte.ts`) wrap a race for editing. `createViewModel` in `viewModels.svelte.ts` is the single race-to-view-model mapping. Components in `src/components` are per-type (`TimeKeeper*`, `Sprint*`).
- **Scoring (`src/lib/scoring`)**: `timekeeper.scoring.ts` has `ScoreKeeper`, which dispatches per checkpoint to format modules (`.ama`, `.brandx`) built on `timekeeper.scoring.base`. Invalid minutes/seconds yield score 0 with `invalid=true` rather than throwing. A check with a blank minute or seconds is invalid and also DQs (unless dropped); a blank rider minute is invalid but doesn't DQ. Totals skip invalid checks and stop before the first non-dropped DQ check, invalid ones included. Dropped checks are scored and counted in `scoredChecks`, but their points are left out of the totals. A dropped DQ doesn't disqualify. Rows show 0 when dropped; from the DQ row on, their points are struck through, so the unstruck rows add up to the totals. Sprint logic is in `SprintUtil.ts`. Format rules are in excerpts under `docs/rules` (full books in `docs/rules/full`, hidden from search via `.ignore`); `src/lib/scoring/AGENTS.md` says which to read.
- **Persistence (`src/db`)**: `store.ts` is the raw load/save interface, with a Capacitor `Filesystem` store (`races.json`) on native and `localStorage` on web. `database.ts` owns the schema. The file is wrapped as `{schemaVersion, data: {races, hasTipped, helpShown}}`, with `CURRENT_SCHEMA_VERSION` and a `migrations` map (v→v+1). On load, `unwrapDB` runs the migrations and revives `Date`s. `loadDB` never throws: it returns `ok`, `unreadable` (damaged, or one race in it is) or `newer` (saved by a later version), and for the last two `App.svelte` shows `RecoveryPage` and saves nothing, because a save would replace the file. `startFresh` renames the file (`races.unreadable-<time>.json`) before saving an empty one. JSON can't store `NaN`, so it is saved as `null`, and the `revive*` functions turn `null` back into `NaN` for blank number inputs. Saves run one at a time and always write everything in `Database`. When you change the stored shape, bump the version and add a migration.
- **Unsaved edits (`src/db/draft.ts`)**: the phone can close the app without a warning while another app is in front, so `App.svelte`'s `keepDraft()` writes the open card's unsaved edits to `draft.json` whenever the app leaves the front, and before the camera opens. At launch `takeDraft` reopens the card with them, still unsaved. The draft holds the card as edited and as saved, in the database's format; it is dropped if the saved card has changed since. Save and leaving the card delete it.
- **Tips (`src/lib/tips.svelte.ts`)**: iOS and Android only, and the only file that uses the purchase plugin. A tip is saved (`hasTipped`) before it is closed with the store.
- **Platform (`src/platform.ts`)**: `getRunMode()` returns `native`, `pwa` or `browser`. `isLowMemoryAndroid()` is true on Android phones with 3 GB of memory or less; only there, the camera is asked for a small thumbnail (issue #49).

## Tests

- `test/specs`: vitest unit tests for scoring, db migrations, sprint and view models. `test.timekeeper.races.ts` checks the scorer against real club results in `test/fixtures/races/*.json` (`format`: `"AMA"` or `"BrandX"`). To add a race, add a fixture in the compact one-card-per-line format described at the top of `test/specs/raceFixture.ts`. A card with a `knownIssue` is quarantined (skipped with that reason), and races in `races/broken/` are not run. See `docs/race-fixture-triage.md`.
- `cypress/e2e`: UI flows. `app_util.ts` and `timekeeper_util.ts` hold shared helpers.
- `.maestro`: a few smoke flows on the real iOS and Android builds, for native plugins, saved data and the keyboard. Not for UI details or scoring. Read `.maestro/README.md` before adding one.

## UI design

Read `DESIGN.md` before changing styles or components: it holds the mobile UI rules (theme, fonts, tokens in `src/app.css`). To see UI changes on devices, run `scripts/screenshots.sh ios|android`, or `npm run test:screenshots` for Cypress phone viewports (light/dark). If Cypress fails with "bad option: --no-sandbox", run it with `env -u ELECTRON_RUN_AS_NODE`.

## Agent skills

### Issue tracker

Issues live in GitHub Issues (`troysandal/enduroscorecards`) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Plans

A plan file in `docs/` is temporary. Delete it in the PR that finishes the work, and move anything unfinished to a GitHub issue. Keep decisions that still matter in an ADR.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
