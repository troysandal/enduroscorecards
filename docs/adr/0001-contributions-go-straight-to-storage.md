# Contributions go straight to Cloud Storage, create-only

Status: accepted 2026-12-29, not built. Nothing in the app uploads photos yet. The plan is on hold in [#42](https://github.com/troysandal/enduroscorecards/issues/42).

The app writes each contribution directly to Cloud Storage for Firebase, in a Firebase project of its own, instead of sending it through a server function. App Check is enforced, and the security rules allow only creating new files, with size and type limits: no app can read, list, overwrite or delete anything. We chose this because there is no server code to build or maintain, and nobody can get riders' photos out through the app's access.

## Considered options

- **A Cloud Function in front of Storage.** It could rate limit and inspect each file, but it is code to run and maintain for a small, occasional flow. Released apps would keep using the direct route, so moving to this later means supporting both for a while.
- **The website's existing Firebase project.** Rejected so that billing, app registrations and riders' photos stay apart from the website.

## Consequences

- App Check shows that a request comes from our app, not that its sender is well-behaved. Someone with a genuine app can send junk. A budget alert reports that but does not stop it; the off switch is denying creates in the rules.
- The app can't check whether a contribution arrived. If the confirmation is lost, a retry may send the card twice, so both copies carry the same contribution ID and duplicates are dropped after download.
- The app can't tell a shutdown from any other refusal, so its message is general.
