# Plan: contributing score cards

Status: Release 1 started 2026-12-30. Release 2 is agreed and on hold.

Riders can give us their score card photos, with the times they typed in, so we can build and test a card reader that
handles carbon copies. Words are defined in [`GLOSSARY.md`](../GLOSSARY.md). Why uploads have no server in between:
[ADR 0001](adr/0001-contributions-go-straight-to-storage.md).

## Why

- On-device reading is not good enough for carbon copies: about 50-64% of cells right, per the `timecard-scanner-bench`
  README. We have too few photos of them to do better.
- The typed-in times are the labels. A photo alone would have to be transcribed by hand.

## What we found (check again before starting)

Read from source on 2026-12-29: `@capacitor/camera` 9 with `ioncamera-android` 1.0.5, `ion-ios-camera`, and
`timecard-scanner` 9.0.2.

- **Android threw resolution away until Release 1.** Tapping Done on the camera library's crop screen (`editable: 'in-app'`)
  scales the photo to its size on screen, then crops that. The full-size photo is not kept.
- **iOS keeps the resolution** when the camera library crops, but saves at JPEG quality 90.
- **`cropCard` in `timecard-scanner`** crops the photo itself. Before 9.1.0 it saved at quality 90 and shrank large
  photos first: halved on Android until the long side was at most 4096 pixels (`ImageScanner.MAX_SIDE`), and to 6000 on
  iOS (`ImageLoading.maxPixelSize`). Card reading still does.
- **The privacy policy rules uploads out today.** It says photos stay on the device and no cloud API receives data. It is
  `src/enduroscorecards/privacy.html` in the `planettroy` repo.
- **Card photos are not anonymous.** Riders' names and numbers are written on them.
- **App Check covers Cloud Storage**, but we found no per-user rate limit in its docs. Storage needs the Blaze plan. The
  free allowance (5 GB stored, 5,000 uploads a month) applies only in us-central1, us-west1 and us-east1.
- **`@capacitor-firebase/app-check` and `/storage` 9.x** support Capacitor 9 and SPM. They are not made by Google.

## Release 1: keep full resolution

Ship this first and on its own: every Android card cropped before it is low resolution for good. It needs no Firebase,
privacy policy or store form changes.

Both changes ship together. Without the second, even a 12 MP photo can be halved: a Nokia C300 takes 4160 x 3120, just
over the old Android limit.

- [x] **1. App: crop with `cropCard`.** Use it for the camera and the photo library, with the camera library's editor off
      and quality at 100. Cancelling the crop screen behaves like cancelling the camera. The temporary full-size photo is
      deleted, but never the rider's original, whose path the library picker can return.
      *Test:* unit tests for each outcome; on real phones, the saved photo has the camera's resolution inside the crop.
- [x] **2. `timecard-scanner` 9.1.0: better `cropCard`.** Stop shrinking large photos on both platforms, save at quality
      95, and decode only the cropped area on Android to save memory. Card reading keeps its limits.
      *Test:* crop a photo over 4096 pixels on Android and over 6000 on iOS, and compare pixel sizes. Watch memory on an
      older Android phone.
- [ ] **3. Release.** Photos take more space on the phone; check that the viewer and sharing still feel quick.

**Rotate and Flip are gone.** The camera library's crop screens had Rotate (Android also Flip); `cropCard` has neither.
Troy decided on 2026-12-30 to ship without them. A sideways photo must be retaken or fixed in the phone's photo app.

**Known limit: Android can close the app while the phone's camera is open.** Seen on 2026-12-30 on a Nokia C300 (under
3 GB of memory). The new photo and any unsaved edits are lost; saved races are not. The camera library cannot return the
photo afterwards. Troy decided not to add recovery to this release.

## Release 2: contributing

iOS and Android only. The web shows nothing.

### Behavior

**Waiting cards.** Any card type with a photo and entered times, including photos from before Release 1. Never the
built-in examples, which need a reliable mark: today only their names and photo file name identify them.

**Menu.** "Help Improve Scanning" is always there.

**Nag.** A banner on Home at 3 or more waiting cards. Never on the scoring screen. "Not Now" hides it until 3 more cards
are waiting. "Don't Ask Again" hides it for good; the menu item stays.

**Contribute sheet.** Thumbnails of the waiting cards, all ticked, the total size, and a button such as
"Contribute 4 Cards". A short note says what is sent and that names written on a card are visible to us. An unticked card
stays waiting but does not count toward the nag again.

**Sending.** One card at a time while the app is open. A card is marked contributed only when Firebase confirms it.
Failures stay waiting for the rider to retry. When uploads are refused, say "We can't accept cards right now".

**Once only.** A contributed card is never sent again, even after a new photo or a corrected time.

**What is sent**

| Sent | Not sent |
|---|---|
| Photo | Race name and race date |
| Race type and scoring format | The app's card ID |
| Rider minute, checks or tests | Phone model |
| Platform, app version, data format version | Account, email, location |
| Contribution ID (random) | The photo's hidden metadata |

The photo is not resized or recompressed. Its hidden metadata (EXIF, GPS) is removed from the file, keeping only the
rotation. The limit is 25 MB. Say "not linked to you" to riders, never "anonymous".

**Privacy promise.** Photos are used only to build and test the card reader, never published or sold, and deleted on
request by email. A Feedback email from a contributed card includes its contribution ID, so the file can be found.

### Steps

- [ ] **1. Prove App Check (throwaway).** Upload one file from real phones through TestFlight and Play testing, with App
      Check enforced and create-only rules. Confirm reading, listing, overwriting and deleting are refused, and that a
      request without App Check is too. Simulators need a registered debug token. If this fails, revisit ADR 0001.
- [ ] **2. Firebase setup.** Keep the rules in a repo: create only, 25 MB, image types, and a separate folder for test
      cards. Add rules tests.
- [ ] **3. Saved data.** Bump the schema version and add a migration for the contribution ID, the contributed mark, the
      example mark and the nag choices. The ID is saved before sending, so a retry reuses it.
      *Test:* migration specs. Nothing visible changes.
- [ ] **4. Waiting cards and nag rules.** Plain functions with unit tests, no UI.
- [ ] **5. Sending.** Metadata removal and the upload, behind an interface tests can fake. Photo and times should arrive
      together, so half a contribution can't exist. Development builds write to the test folder.
- [ ] **6. Contribute sheet and menu item**, behind a feature flag. *Test:* Cypress with the fake sender; real phones.
- [ ] **7. Home banner**, behind the same flag.
- [ ] **8. Feedback email** includes the contribution ID.
- [ ] **9. Download script** in the private `timecard-scanner-bench` repo: fetches new contributions, drops duplicates by
      contribution ID, skips test cards. Rider photos never go in this public repo.
- [ ] **10. Policy and store forms, then release** with the flag on. The new policy must be live first.

### Only Troy can do

- Create the Firebase project (separate from the website's), turn on Blaze and a budget alert, register both apps with
  App Check.
- Publish the privacy policy, and update App Store privacy details and Play Data safety. These must also declare whatever
  the Firebase SDKs collect themselves, which is not looked up yet.

## Accepted risks

- Someone with a genuine app can send junk. The budget alert reports it but does not stop it; blocking uploads in the
  rules does.
- After uploads are blocked, the nag still shows until the rider dismisses it.
- A retry after a lost confirmation can send a card twice.
- Some typed times are wrong, so check them before training.
- Low-resolution Android photos from before Release 1 can't be recovered.
