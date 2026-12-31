---
name: release
description: Take a new version of Enduro Score Cards from main to ready-to-upload for the App Store and Google Play. Sets the version and build number, runs every check (lint, format, types, unit, Cypress, Maestro on iOS and Android, release builds), updates the release notes, opens the release PR, prepares the native projects, then saves a copy of the uploaded builds, tags what shipped and publishes the GitHub release. The user archives, uploads and submits. Use whenever the user wants to release, ship, cut or prepare a store build, get a version ready for TestFlight or Play Console, bump the build number, or asks whether the app is ready to release. For the "What's New" text alone, use release-notes.
---

# Release

The stores must get exactly the code that was tested. That is what the order below protects: fix the version first, test that commit, and check again after the merge that nothing else came in.

The user merges the PR, archives, uploads and submits. Never merge, sign or upload for them. Asking for a release does cover the commits, the push and the PR described here.

## 1. Agree on what ships

Look first:

```bash
git fetch origin --tags
git status --short --branch                  # in the main checkout
git tag -l 'v*-build*' --sort=-creatordate | head -3
grep -m2 '^## ' docs/release_notes.md
grep -E 'versionCode|versionName' android/app/build.gradle
git log --no-merges --oneline <last tag>..origin/main
gh run list --branch main --limit 3
gh pr list
```

A build counts as **released** once anyone received it, testers included: TestFlight, any Google Play testing track, or production. Released builds are tagged. **If the version in the project has no tag**, it was either uploaded and never tagged, or prepared and never uploaded. Git can't tell which, so ask.

| Answer | Build number | Release notes |
|---|---|---|
| Never uploaded | Keep it | Update its section |
| Uploaded, but nobody received it (rejected or withdrawn) | Raise it | Update its section |
| Released | Raise it. Offer to tag the old one | Add a new section |

Next, draft the "What's New" bullets, in your reply and not in the file yet. They decide the version. Use the `release-notes` skill's rules for writing and ranking them, but not its starting point: read every commit from the last **released** build's tag to `origin/main`. The top section of the file may be an unshipped release, and starting from it would drop that release's own changes.

**Version**: semver, counted from the last version that was released. The biggest change in the bullets decides:

| The bullets have | Bump | From 1.2 |
|---|---|---|
| Something users relied on is removed or works in an incompatible way | major | 2.0 |
| At least one new feature or new ability | minor | 1.3 |
| Only fixes and UI Nits | patch | 1.2.1 |

A last number of 0 is left off, as in earlier releases (`set-version` writes 1.3.0 to `package.json`). Commits that users can't see don't count.

**Build number**: one counter for both apps that only goes up. It never resets, not even for a new major version, and is never reused. Skipping numbers is fine. When it has to be raised, the next one is the highest of the project, App Store Connect and Play Console, plus 1. A number that is kept must still be higher than both stores' highest. If an unshipped release keeps its build but its version changes, raise the build too, because `set-version` refuses the same number twice.

Then ask, in one go:

- **The bullets and the version**: show both, and say which bullet decided the bump.
- **Where it is going** on each store: TestFlight or the App Store; Internal, Closed or Open testing, or Production. Ask which build is on that track now, because the tracks can be far apart.
- **The highest build number in App Store Connect and in Play Console**: only the user can see these. In Play Console it is in the App bundle explorer; a track's own page shows only the builds on that track. Xcode has silently raised a taken number at upload before, so the number in the project isn't proof.
- **Open PRs** that look like they belong in this release. If one is merged, go over the bullets and the version again.

Stop if there is nothing new for users since the last release, or if CI is red on main.

## 2. Set the version

Work in a worktree on a new branch, next to the main checkout and never inside it, so that main stays usable:

```bash
MAIN=$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")
git worktree add "$MAIN/../release-1.3" -b release-1.3 origin/main
cd "$MAIN/../release-1.3"
printf 'CERT_KEY_PATH=%s/cert.key\nCERT_CRT_PATH=%s/cert.crt\n' "$MAIN" "$MAIN" > .env
npm ci
npm run set-version 1.3 11
```

Commit the changed files as `Set the version to 1.3 (11)`. This is the **release commit**: the release notes and the tag both name it. When the version and build were both kept, skip `set-version`: the release commit is `origin/main` as it is.

## 3. Run every check

```bash
.claude/skills/release/scripts/check.sh
```

Run it in the background. It takes about 10 minutes, starts its own dev server, and erases the app's data on the iPhone 17 simulator and the Pixel_5 emulator. No other build may use this worktree meanwhile, because the steps share `dist/`. Write the release notes to the file (step 4) only after it ends: the script fails if any file or HEAD changes. It leaves the tested app build in `dist/`, which step 6 compares with, so don't build here afterwards.

Only `PASSED` counts, from a run with no arguments. A step that couldn't run (no simulator, Maestro missing) hasn't passed.

If something fails, read its log and find the cause. Rerun that step alone to tell a flaky test from a real failure, and mention a flaky one in the PR. Don't skip, loosen or quarantine a test to get a release out. Show the user a real failure and what would fix it. A fix changes what ships, so it normally goes to main in its own PR; then rebase the release branch on it, check that the bullets still lead to the same version, and run everything again.

Report the skipped tests as well as the passed ones. Some are skipped on purpose (screenshots, race cards with a `knownIssue`), so look for a count that has grown.

## 4. Write the release notes

Put the agreed bullets in `docs/release_notes.md` as the `release-notes` skill describes, with these differences:

- The heading is `## 1.3 (11) · <today> · <release commit>`.
- If the top section is for a release that never shipped, update that section, heading included, instead of adding one. Its starting point is then the section below it.
- The file covers what changed since the last release. If a track is further behind, also write "What's New" text for it in your reply, from the sections since the build it has now. For example, a track still on 1.0 also needs the main points of 1.1.
- Play Console allows 500 characters per language, so if the bullets are longer, also write a shorter version for it in your reply.

Commit as `Name 1.3 (11) in the release notes`.

## 5. Open the PR

Push the branch and open a PR titled `Release 1.3 (11)`, with the release notes and the check results in it. Then wait: the user merges it, with **Create a merge commit**. Say so in the PR and in your reply, because the repo also allows squash and rebase. Those make new commits, and the release commit that the notes and the tag name would not be in main.

## 6. Prepare the native projects

After the merge, in the main checkout (the one Xcode and Android Studio open):

```bash
git branch --show-current    # must be main
git status --porcelain       # must print nothing, new files included: they would be built into the app
git pull --ff-only
git merge-base --is-ancestor <release commit> HEAD && echo "in main"
git diff --stat <release commit> HEAD -- . ':!docs/release_notes.md'
```

If the branch is wrong or there are changes, ask the user. They may be someone's work.

If the release commit isn't in main, the PR was squashed or rebased. Tell the user, and use the commit on main that set the version in the notes and the tag instead.

The diff must be empty. If it isn't, something else was merged and what would ship isn't what was tested. Go back to step 1 for the new commits, because they can change the bullets, the version and so the build number. Then do steps 2 to 5 again in a new worktree, with a new PR.

Ask the user to close Xcode, and to keep it closed until step 7. `npm ci` puts back the plugins' own package files, and an open Xcode reacts by adding a Capacitor entry to `Package.resolved`.

```bash
npm ci        # if a dev server runs from this checkout, ask the user to stop it; don't skip this
find public -name .DS_Store -delete    # Finder's files, which would be copied into the app
CAP_DEV=false VITE_ENABLE_CARD_SCANNER=false npm run build:cap
git status --porcelain
diff -rq dist ../release-1.3/dist && echo "same as tested"
grep -c '"server"' ios/App/App/capacitor.config.json android/app/src/main/assets/capacitor.config.json
```

- `git status` must print nothing.
- `diff` must find nothing. This is the direct proof that the app's web code is what was tested. A difference usually comes from a setting in a `.env` file here or from different packages. If only the CSS differs, look at which class was added: Tailwind also reads the release notes, so a word such as `flex` in them can add a harmless one.
- `grep` must count 0 in both files, and both must exist. A `server` entry means the app would load from a dev machine and show a blank screen for everyone else.
- Don't run another build here until the user has archived. `npm run build` or `build:cap:dev` replaces what goes into the app.

## 7. Hand over

Give the user this list, filled in:

1. **On a phone**, try what the automated tests can't: take a photo and choose one, share a card and open Tip Me!. Add anything risky in this release.
2. **iOS**: `npx cap open ios`, choose Any iOS Device, then Product > Archive > Distribute App. Choose Custom > App Store Connect > Upload and turn off **Manage Version and Build Number**. With it on, Xcode raises a taken build number only in the copy it uploads, so iOS no longer matches Android and the tag. The upload summary must say 1.3 (11). If it shows a higher build, or the upload fails because the number is taken, stop: both apps need a new one.
3. **Android**: `npx cap open android`, then Build > Generate Signed App Bundle > release, into the default folder (`android/app/release`), where step 8 looks for it. Upload the `.aab` in Play Console and check that it says 11 (1.3). If signing fails with "Operation not permitted" on the `.jks` file, Android Studio has reused a Gradle daemon started from a terminal, such as by the checks, and macOS doesn't let that one read the Desktop. Find it with `./gradlew --status` in `android/`, stop it if it is idle (ask first if another session started it), and build again.
4. **What's New**: the text for each track it is going to, ready to paste, with the short version for Play Console.
5. **After the upload**, update a phone that has the previous build from TestFlight and Play, and check that its saved cards are still there. This needs the store's own build, because a phone can refuse a local build over it.
6. Don't build again in either program until I have saved the builds: a new one replaces the `.aab` that was uploaded.
7. Tell me when both are uploaded, so I can save the builds and tag it.

## 8. Save the builds, tag it and publish the GitHub release

Once the user confirms the uploads and that both show the agreed build number, save the builds first. Crash reports can't be read without the symbols and the mapping file in them, and a rebuild doesn't give the same ones.

```bash
.claude/skills/release/scripts/archive.sh 1.3 11
```

It checks the Xcode archive and the `.aab`, and copies them to `~/depot/timecard_releases`. Don't tag until it exits 0. If it says that Xcode uploaded the archive under another number, stop: both apps need a new build. For anything else, fix the cause and run it again. It never replaces a copy that is already there, so if one differs, show the user and let them decide.

The tag records what each build number contains, and the next release starts from it, so don't leave it out.

```bash
git tag -a v1.3-build11 <release commit> -m '1.3 (11): TestFlight and Google Play Internal testing'
git push origin v1.3-build11
```

Name the tracks it went to. Then make the GitHub release, with this version's section of the release notes, from the main checkout:

```bash
NOTES=$(mktemp)
awk '/^## /{on = /^## 1\.3 \(11\) /; next} on' docs/release_notes.md >| "$NOTES"
cat "$NOTES"    # must be this version's bullets, and not empty
gh release create v1.3-build11 --prerelease --verify-tag --title '1.3 (11)' --notes-file "$NOTES"
```

Leave out `--prerelease` if it went to production on either store. When a tagged build is promoted to production later, run `gh release edit <tag> --prerelease=false --latest`; it needs no new build or tag.

`docs/release_notes.md` stays the source: to correct the notes, change it there first, then run `gh release edit`. The repo is public, so don't attach the `.aab`, `.ipa` or `.xcarchive`.

Then remove the release worktree and its branch.
