---
name: release-notes
description: Write the App Store / Google Play release notes for a new Enduro Score Cards build. Adds a dated section with the commit SHA and a bulleted "What's New" list, ranked most to least important, to docs/release_notes.md, built from git history since the previous release. Use whenever the user asks for release notes, a changelog, or "what's new" text, even if they don't name the file. To release, ship or prepare a whole build for the stores, use the release skill, which calls this one.
---

# Release notes

Each store release gets one section in `docs/release_notes.md`. The user will read the bullets back when filling in the store's "What's New" field, so they are written for app users, not developers.

## File format

Newest release first, directly under the `# Release Notes` title. Create the file with that title if it doesn't exist.

```markdown
## 1.1 (9) · 2026-12-27 · 9cac78d

What's New
- Pinch to zoom in on your Score Card photo.
- Added a race date to Score Cards
- UI Nits
  - Sprints are now green
  - Button colors: orange for actions, red only for destructive buttons
```

Group the small visual tweaks (colors, fonts, spacing, wording) as sub-bullets under a single last "UI Nits" bullet. Real features and fixes stay as their own top-level bullets above it. Omit "UI Nits" if there are none.

- **Heading**: `## <version> (<build>) · <YYYY-MM-DD> · <short SHA>`. The version and build are `versionName` and `versionCode` in `android/app/build.gradle`; iOS has the same ones. Sections from before 1.1 have only a date.
- **SHA**: `git rev-parse --short HEAD`. This SHA is also the anchor for the next release, so it must be the commit that was actually built.

## Steps

When the release skill calls this one, it decides the starting commit, when to write the file and who commits. Only steps 4 and 5 and the file format apply then.

1. **Check the tree.** Run `git status --short`. If there are uncommitted changes outside `docs/release_notes.md`, tell the user the SHA won't describe what they build, and ask whether to continue. Don't commit for them.
2. **Find the last release.** Take the SHA from the topmost heading in `docs/release_notes.md` and confirm it with `git cat-file -e <sha>^{commit}`. If the file is missing or empty (the first release), or the SHA no longer exists (rebase or squash), ask the user which commit to start from. Don't guess, because a wrong baseline either drops changes or repeats old ones.
3. **Read the history.** `git log --no-merges --format='%h %s%n%b' <last-sha>..HEAD`. When a subject is too terse to judge ("Grammar", "fix dirty tests"), look at `git show --stat <sha>` or the diff before deciding whether it matters to users.
4. **Turn commits into bullets.**
   - Merge related commits into one bullet. Five commits building photo support are one line, "Attach a photo to a score card".
   - Write from the user's point of view in plain language, with no commit prefixes like `[tk]` and no file or function names. Start with a verb or the feature name, and keep each bullet to one line.
   - Leave out what users can't see: dependency updates, test fixes, refactors, build config, docs. If nothing user-visible remains, say so rather than padding.
   - Say which race type a change affects only when it isn't obvious ("Delete a check on Time Keeper cards").
5. **Rank.** Most important first: new capabilities, then fixes for things that were broken or lost data, then polish and visual tweaks last (grouped under "UI Nits"). Within a tier, put what most users will notice first. A restyle of button colors belongs at the bottom, and a new feature at the top.
6. **Write it.** If the top section already has the current version and build, ask whether that build was released. If not, update that section. If it was, the next release needs a new version and build first, so point the user to the release skill. Otherwise insert the new section at the top of the file with the Edit tool, and show the user the final section in your reply. Leave committing to the user.

If `<last-sha>..HEAD` is empty (nothing new since the last release), don't add a section. Tell the user there is nothing to release.

## Keep in mind

- Never rewrite or reorder the sections of released builds. They are the record of what shipped.
- Bullets are paste-ready for the store listing, so don't include SHAs or issue numbers inside them.
