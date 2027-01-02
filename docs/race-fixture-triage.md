# Race fixture triage (Phase 2 baseline, Phase 3 complete, updated for the ScoringSpec)

The **ScoringCorpus** is the posted results of NETRA, ECEA and D36 time-keeping enduros, scraped into
`test/fixtures/races/*.json` and checked by `test/specs/test.timekeeper.races.ts`
(per-check points, total points, emergency points, `disqualified`, and `scoredChecks` = the
posted "Max Chk"). The posted results are treated as the source of truth.
The **ScoringSpec** is `docs/rules/timekeeper-scoring.md`, the rules we score by. "The spec" below is something else: the races test file.

Two repos: the scraper (`src/`, `out/report.json`; it builds the fixtures, holds the
overrides, quarantine list and `triage.ts`) and this one (the scorer, the spec, the fixtures and this document).
Fixtures are in a compact one-card-per-line format (see "Fixture format" at the end).

## Current status (after Step 11, December 2026)

| era | race files | files passing | cards | cards passing | quarantined | failing |
|---|---|---|---|---|---|---|
| >= 2023 | 102 | 102 (100%) | 11,635 | 11,619 (99.9%) | 16 (0.1%) | 0 |
| < 2023 | 165 | 163 (98.8%) | 15,332 | 15,235 (99.4%) | 97 (0.6%) | 0 |
| all | 267 | 265 (99.3%) | 26,967 | 26,854 (99.6%) | 113 (0.4%) | 0 |

- 2 files stay in `broken/` only because of the 5% rule (more than 5% of the cards quarantined): Shotgun 2010 and Barnes 2022. `tbd/` is empty.
- Quarantined cards are skipped by the spec with the reason in the test title (`knownIssue` in the fixture, set by the scraper's `src/quarantine.ts`).
- What changed in the scorer, and why: see the Phase 3 steps below and the final summary.

### Fixture-side fixes (scraper, not scorer)
- A blank check between scored checks (e.g. 2013 Michaux Short #7-8) is a check the posted results count at
  0 points, not a DQ. The fixture records it as a dropped check at the rider's own minute.
  A rider with no time at a dropped check while a later check is not dropped is DQ'd there (Step 7).
- Known columns forced dropped by evidence (`src/overrides.ts`): NETRA 2026 Rocktoberfast #3,
  NETRA 2026 Noble Woods #7 (every rider scored 0 although every time was 10–46 minutes past their own minute) and
  ECEA 2020 Beehive #12 (Step 10).
- Known columns that are really the Finish Control are typed `F` (`FINISH` in `src/overrides.ts`, Step 11). In BrandX, keep the
  final control `K` when the posted results are older ones, which scored it like a Known. Type it `F` only when they gave riders
  the free 15 minutes early. No BrandX race here has an `F`.
- A column with no check icon and blank for every rider (NETRA 2022 Black & Blue #8) is a dropped
  Secret; the posted results still count it in Max Chk.
- An E posted without seconds, or with seconds outside 0–59, is typed `S` for that card only (Steps 2 and 4).
- Cards that cannot be explained are quarantined with a reason (Steps 2, 6, 8, 9, 10).

### Phase 2 baseline (before any scoring change)

The baseline and step figures include a one-card duplicate fixture (D36 2026 49er) that has since been removed.

| | Race files | Pass | Failing → `broken/` |
|---|---|---|---|
| NETRA BrandX | 115 | 74 | 41 |
| ECEA AMA | 134 | 85 | 49 |
| D36 AMA | 19 | 6 | 13 |
| **Total** | **268** | **165** | **102** (+1 in `tbd/`) |

26,968 time cards were checked; 599 failed (2.2%). Failures were concentrated: a handful of whole
races failed on nearly every card (systematic), the rest were 1–4 odd cards each.
`tbd/` held `20230617_D36_AMA_49erFamilyEnduro.json`, whose only failing card was a `[gap]` card (card 87; fixed in Step 7).

## Phase 3 progress

| Step | Change | Failing cards | Failing files |
|---|---|---|---|
| baseline | (with BrandX Known grace-window fix b751c2e) | 598 | 103 |
| 1 | BrandX dropped check moves the rider minute; dropped check without a time stored as the previous check's time | 257 | 79 |
| 2 | E posted without seconds → that card's check typed `S` (per-card `checkTypes`) | 239 | 75 |
| 2b | quarantine cards whose total hides seconds (`knownIssue`, skipped by the spec) | 169 (+70 skipped) | 75 |
| 4 | E with seconds outside 0–59: validated at the edges (model throws, fixture types the card's check `S`) | 131 (+70 skipped) | 55 |
| 5 | BrandX Known before the start minute: penalty counted from the start minute; DQ when more than 5 minutes early (seen in the ScoringCorpus, not rule text) | 117 (+70 skipped) | 45 |
| 6 | 2025 Greenbrier check 6: 2 cards quarantined with evidence (scraper `src/quarantine.ts`) | 115 (+72 skipped) | 44 |
| 7 | Rider with no time at a dropped check, later check not dropped: that check is the DQ | 114 (+72 skipped) | 43 |
| 8 | 6 AMA cards with points added before check 1 quarantined with evidence (scraper `src/quarantine.ts`) | 108 (+78 skipped) | 41 |
| 9 | last 2023+ cards quarantined with evidence: BrandX late Known, Known charged at the start minute, mistyped time (+3 older late Known) | 95 (+91 skipped) | 32 |
| 10 | older races: Beehive 2020 check 12 forced dropped, 7 Known columns retyped as Secret, 42 older cards quarantined with evidence, 5% quarantine rule in triage | **0** (+133 skipped) | **2** (kept out by the 5% rule) |
| 11 | ScoringSpec: AMA Knowns charge early riders, Finish Control added; 20 cards restored | 0 (+113 skipped) | 2 (kept out by the 5% rule) |

### Status by era, end of Step 10 (the target is 100% of 2023+; older races are best effort)
| era | race files | files passing | files failing | cards | cards passing | cards failing | quarantined |
|---|---|---|---|---|---|---|---|
| >= 2023 | 103 | 103 (100.0%) | 0 (0.0%) | 11,636 | 11,618 (99.8%) | 0 (0.0%) | 18 (0.2%) |
| < 2023 | 165 | 163 (98.8%) | 2 (1.2%) | 15,332 | 15,217 (99.2%) | 0 (0.0%) | 115 (0.8%) |

All 2023+ races pass. 18 2023+ cards are quarantined (skipped with a reason): Greenbrier K6 (2), points before check 1 (6),
BrandX late Known (7), Known charged at the start minute (2), mistyped time (1). See Steps 6, 8 and 9.

### Step 1 – dropped checks (BrandX)
- Scorer: `scoreEnduro` now sets `currentMinute` after every check with a valid time, dropped or
  not (NETRA VII.B.3 "Thrown Out Checks"). AMA never reads `currentMinute`, so it is unaffected.
- A dropped check with **no recorded time** is stored in the fixture with the **previous check's
  time** (start minute for check 1). It counts, scores 0 and leaves the rider minute unchanged,
  so no scorer special case or NaN is needed. Only blanks followed by a later scored check get
  this; a blank after the last scored check stays missing (that is where the card ends).
- The earlier start-minute placeholder was wrong for BrandX (688 failing vs 320 for previous-time
  in the experiment): it moved the rider minute back to the start.
- Existing test `can drop a checkpoint` (BrandX) changed from 0 to 1 point: the dropped `Secret(16)`
  now sets the minute to 16, so the following `Secret(17)` is 1 late.
- Side effect (not in the plan): blank cells in dropped columns that are followed by a scored check
  now carry a time, so they count in `scoredChecks` like the posted Max Chk. `scoredChecks`
  failures fell from 52 cards to 9.

### Step 2 – E posted without seconds
- Scraper: an E time cell with no `:ss` makes that card's check an `S` (optional per-card
  `checkTypes`, only written when it differs; the races spec uses `card.checkTypes ?? race.checkTypes`).
  348 cells in 218 cards across 25 files were converted. No scorer change.
- Of those 218 cards, 141 pass. Per-check emergency failures dropped from 124 to 38 cards.
- Smaller gain than planned (257 → 239, not ~171) because most of the 86 cards are **2010 Shotgun**
  (69 cards), where the posted *total* includes points/emergency points that its per-check cells and
  posted times do not show (e.g. card 1: posted 46/429, visible per-check sum 41/0). The seconds
  needed to reproduce those totals are not published, so these cards cannot be verified from the
  posted data. **Decision: quarantine.**
- Quarantine: the builder writes `"knownIssue": "<reason>"` on a card that has a bare-minute E and
  whose posted total differs from the sum of its posted per-check cells (no hard-coded card
  numbers). The races spec runs those cards with `it.skip`, so they show as skipped with the reason
  in the title. 70 cards: 69 in 2010 Shotgun, 1 in 2021 49er (#169). The plan's per-race
  `knownIssues` list became a per-card field so card numbers can't drift.
- 2010 Shotgun still has 1 failing card (#70, DQ'd after 2 checks, posted as 0/30 with nothing
  visible behind the 30); left for the one-off step.

### Step 3 – skipped as planned (no fixture bug left)
Step 1 already cleared the dropped-column Max Chk cases. The 9 remaining `scoredChecks` cards
(plus 1 DQ-flag card, 10 BrandX cards) are a different, scorer-side difference: a BrandX Known
**more than 60 minutes after the rider's start** is counted in the posted results with 0 points, later checks
are not scored, and when it is the last check the posted result shows no DQ. We DQ at the Known (it is
sliced off the totals, so totals still match, but the DQ flag, `scoredChecks` and that check's
displayed points differ). AMA behaves the other way (61 of 61 cards: the posted result excludes that
Known, same as ours). Decision: leave the scorer alone and quarantine these 10 cards in the
one-off step. Cards: Tom Noble Short 2017 #43; King Philip Short 2018 #33; Rocktoberfast 2018 #33; Black & Blue Short 2024 #49; Noble Woods Short 2025
#45–47; Noble Woods Short 2026 #76, #78; Rocktoberfast Short 2026 #34.

### Step 4 – E seconds outside 0–59 (reworked: validate at the edges)
Posted results contain Emergency checks with seconds outside 0–59 (`94:84`, `25:98`, `73:70`; 43 cells,
42 AMA + 1 BrandX). In every one the posted result has 0 emergency points and scores the points from the minute.
- **Scorer:** unchanged. It assumes valid values.
- **Model edge:** the `Emergency` constructor throws `RangeError` for seconds that are not NaN and outside 0–59
  (NaN = not entered yet). Tests in `test.timekeeper.ts`.
- **UI edge:** already limits seconds to 0–59 (`TimeKeeperRow.svelte` `validSeconds`); `scanCard.ts` already
  rejects seconds > 59.
- **Fixture edge:** the scraper types such an E as `S` for that card only (per-card `checkTypes`, same
  mechanism as step 2); 43 cards in 31 files. A Secret gives exactly what the posted result shows (points only). The
  races spec therefore never builds an invalid Emergency, and would fail loudly if a fixture contained one.
- Cleared all 38 per-check emergency failures (169 → 131 cards, 75 → 55 files).
- **Follow-up (not done, your call):** `database.ts` `reviveTimeKeeperEnduroData` revives NaN but does not
  range-check saved Emergency seconds; it should validate like the UI does.

### Step 5 – BrandX Known before the start minute
A Known reached before the rider's start minute (d = minutes before the start). Two separate things, one rule-backed
and one not:

**5a. Penalty counted from the start minute (rule-backed).** NETRA VII.A.4: "Any time recorded before the rider's
original minute … will result in penalty points"; VII.A.1 gives 2 points for the first minute early and 5 for each
additional (5d − 3). Our code measured d from the rider's *riding* minute, so a rider whose riding minute had moved
forward was charged far too much (e.g. 197 where the posted result is 0 or a few points). Now:
- before the start minute: `5 * (start - minute) - 3`
- free window: `start … max(start, riding)` (the window starts at the start minute even if the riding minute is lower)
- after the window: 1 point per minute past `max(start, riding)`

Evidence (BrandX, d = 1, 2, 4 in the ScoringCorpus: 2, 7, 17 points, always from the start minute): Rocktoberfast Short 2023
#41, King Philip Short 2024 #9, Noble Woods 2025 #55, and 5 older cards (2017–2021). Tom Noble 2017 #50 (riding minute 9 below
start 11) shows the window anchored at the start minute.

**5b. DQ more than 5 minutes before the start minute (NOT in the rule book; seen in the ScoringCorpus, later confirmed by the ScoringSpec).** The 2013 rule changes
(item 24) narrowed NEI VII.C.2 "Early Arrival Suspension" from "more than five minutes early at **any timed check**" to
"… at a **Secret or Emergency Check**". The 2014–2023 rule text therefore does not suspend a rider at a Known.
In the ScoringCorpus the card nevertheless ends at such a Known, measured from the **start** minute (not the riding number):

| Card | start | Known at | d | posted |
|---|---|---|---|---|
| King Philip 2023 #68 | 37 | 22 | 15 | stops at the Known (Max Chk 6) |
| King Philip Short 2023 #64 | 33 | 4 | 29 | stops (Max Chk 10) |
| King Philip Short 2023 #87 | 45 | 5 | 40 | stops (Max Chk 2) |
| King Philip Short 2024 #65 | 20 | 12 | 8 | stops (Max Chk 8) |
| Noble Woods 2025 #68 | 32 | 25 | 7 | stops (Max Chk 6) |

5 of 5, 0 counter-examples (all 2023–2025). The one older d > 5 card, 2019 King Philip Short #28 (K11 at 15, start
26), says nothing: the posted result had already ended that card at check 8. Knowns far ahead of the *riding* number but only 1–4 minutes before the start minute are scored
normally, which is how we know the reference is the start minute.
- **Decision (yours):** match the ScoringCorpus. `KnownScoring.disqualified` also returns true when
  `startingMinute − minute > 5`. The code comment cites the ScoringSpec, not rule text.
- **Weak spots:** d = 5 and 6 have no real card, so "more than 5" was a fit to the data (confirmed in Step 11). No card from
  before 2023 shows how long cards have been scored this way.
- **Follow-up (research later):** is the rule intended, and
  does it also apply to the AMA format? (Settled in Step 11: yes on BrandX; the AMA limit is 15 minutes.) Our AMA scoring is unchanged.

**Tests** (`test.timekeeper.brandx.ts`): added a block for the DQ threshold (5 early: no DQ, 6 early: DQ, five real
cards) and a block for the 5d − 3 formula (three real cards, free window, late points, riding minute below the start).
Three existing tests encoded the old behaviour and were changed (pending your review): "Computes Early Points" (4 → 2 + 7),
"Penalize if before start minute" (1 + 7 → 1 + 2), "Does NOT disqualify when early by more than 5 minutes" (now
asserts the DQ).

**Result:** 14 cards fixed (8 from 2023 or later, 6 older: Clarkie's 2017 #37, Tom Noble 2017 #50, King Philip Short
2018 #38, 2019 King Philip Short #28, Snow Run 2020 #26, Black & Blue Short 2021 #14), none broken. 131 → 117 failing cards, 55 → 45 failing files, 2023+ failing cards 27 → 19.

### Step 6 – 2025 Greenbrier check 6 (2 cards quarantined)

Race `20250309_ECEA_AMA_GreenbrierEnduro` (ECEA 2025 event 1, course O1, 431 cards). Check 6 is typed Known, but two cards
that arrived **1 minute early** were charged 2 points (AMA Known is free when early): #248 (100C Richard Good, posted 82 / 1846,
ours 80) and #262 (100A Michael Ciupinski, posted 85 / 1920, ours 83). Both start at minute 100 and have K6 at 99.

**Evidence:** with check 6 typed `S`, all 431 cards pass; typed `K`, 429. Of the 396 cards with a K6 time, the Known reading
matches 394 and the Secret reading 396, but only these two cards arrived early, so the data cannot separate "mislabelled column"
from "per-card override". In the rest of the 2023+ AMA data the only early Known is the 2023 Greenbrier K13 (2 cards, 3+ min early),
which was posted as 0, as a Known should. Similar whole-column patterns in older races (STER 2016 K1/3/5/7/11, Pine Barons 2018
K10) are left to Step 10.

**Superseded by Step 11:** both cards were scored correctly and now pass. The two Greenbrier 2023 cards mentioned above scored 0 at K13
because they had already ended at an earlier check, not because a Known is free.

**Decision (yours):** quarantine rather than retype the column. Reason recorded in the fixture and the test title:
*there may be a card/column-specific override we do not know about, or the club mislabelled the check.*
Retyping check 6 as `S` would make the fixture pass but would hide that the fixture exercises our Secret scorer, on two cards of evidence.

**Change (scraper repo only, no scorer/app change):** new `src/quarantine.ts` (entries keyed by race date + series, start minute and
posted totals, so they survive regeneration), `buildFixture` takes `quarantine` and writes `knownIssue` on matching cards,
`scrape.ts` passes it in; scraper test added (16 pass). This is the mechanism Step 9 reuses.

**Result:** 0 cards fixed, 2 cards skipped with a reason. 117 → 115 failing cards, 45 → 44 failing files, 2023+ failing cards 19 → 17 (+2 quarantined).

### Step 7 – no time at a dropped check is a DQ (1 card ≥ 2023)

49er Family Enduro 2023-06-17, card #87 (3A Vance Wilson): check 5 was dropped for the field, he has no time there and
struck times at 6–10. The posted result is Max Chk 4 and 18 / 713 (checks 1–4), disqualified. The scraper skipped dropped
columns when looking for the DQ and left check 5 as a drop, so our scorer (a dropped check can't DQ) scored 6–10: 40 / 1749.

**Evidence:** over all fixtures, 65 cards (27 ≥ 2023 in 14 files, 38 older in 19 files) have no time at a dropped column
after timing every earlier check and a later check that is not dropped. The posted result stops the card at that column in all 65
(Max Chk equals it); 0 cards continued past. Counter-case: LilHammer 2023 #31 has only dropped checks left (8–10) and the
posted result is not a DQ, so the rule needs "a later check is not dropped". Not checked against the rulebooks; it is what the ScoringCorpus shows.
Not observed: a blank at a dropped check followed by real (unstruck) times (Step 1's rider-drop rule still covers a blank
between scored checks).

**Change (scraper repo only):** `buildFixture` DQ search: a blank cell in a dropped column with a later non-dropped check
becomes the DQ and `drop` is false for that rider; otherwise dropped columns are skipped as before. Two synthetic scraper tests
(18 pass). 65 cards flip one `drop` flag; only #87 changes outcome (scratch run: 0 newly broken). The scorer and app are unchanged.

**Result:** 1 card fixed, 115 → 114 failing cards, 44 → 43 failing files, 2023+ failing cards 17 → 16. The 49er file left `tbd/`.

### Step 8 – posted total above the cells: points added before check 1 (6 cards ≥ 2023 quarantined)

Cards: LilHammer 2023 #21 (Joe Cioni 16A, +4), #30 (Enzo Cioni 16B, +4); 49er 2024 #101 (Tim Fix 30A, +1), #107 (Craig Laws
11B, +1), #116 (Ruby Zimmer 22B, +6), #117 (Josh Zimmer 22A, +6). Every per-check cell matches our scorer; only the posted
total is higher than the sum of the cells.

**Finding:** the posted running total is already above the cumulative
cells by the full gap **at check 1**, and stays that far above to the last check. So points that no column shows are entered
before check 1. In the three D36 races with such cards (LilHammer 2023, 49er 2024, 49er 2021) the check-1 offset equals the
posted-minus-cells gap for every rider (60 + 134 + 204 riders, 0 disagreements). Ruled out: the points a dropped check
would score, a row-wide amount, a DQ effect, any penalty/adjustment column or legend (none on the page).
The amounts (1, 2, 4, 6, 10, 25) look like a late-start penalty but no view shows a start time, so the cause is unconfirmed.

**Decision (yours):** quarantine the 6 cards ≥ 2023 with this reason (in the test titles and `knownIssue`). Not done: recording the
offset on the card (`preCheckPoints`, would also have fixed 49er 2021's 9 cards and RORR 2015 #105, all before 2023).
Those stay failing and are left to Step 10 along with:

**Separate older class (not in any 2023+ race):** 10 cards (Shotgun 2012 #54, Three Springs 2017 #4, Curly Fern 2018 #120,
Sandy Lane 2018 #171, Pine Barons 2018 #79, Pine Hill 2019 #1 and #64, Black & Blue 2019 #12, Barnes 2021 #5 and 2022 #15) whose
running totals match the cells at every check but whose posted total is higher than the last running total (points and
e-points), so something is added after the last check. Also unexplained: Shotgun 2009 #42 (running total unreadable).

**Open scoring question:** what are the points entered before check 1 (a late start?), and are they in the NETRA or AMA rules?

**Change (scraper repo only):** `src/quarantine.ts` entries for `20231022_D36` and `20240518_D36`. No scorer or app change.
For the investigation I read 14 running-total pages (3 D36 races, 11 older ones) through the scraper's fetcher (robots.txt checked, paced, cached).

**Result:** 0 cards fixed, 6 skipped with a reason. 114 → 108 failing cards, 43 → 41 failing files, 2023+ failing cards 16 → 10 (8 quarantined).

### Step 9 – last 2023+ cards quarantined (10 cards ≥ 2023, 3 older)

Ten 2023+ cards failed, in six files with no other failing card. Each group has its own evidence; all are quarantined
(`src/quarantine.ts` in the scraper, reason in the test title). No scorer, app or spec change.

**A. BrandX Known more than 60 minutes after the start (7 ≥ 2023 + 3 older).** Black & Blue Short 2024 #49; Noble Woods Short
2025 #45–47; Noble Woods Short 2026 #76, #78; Rocktoberfast Short 2026 #34; older: Tom Noble Short 2017 #43, King Philip Short
2018 #33, Rocktoberfast 2018 #33. The posted result counts the Known (0 points) and ends the card there; our scorer DQs at it, so
`scoredChecks` is one low (or the DQ flag differs when it is the last check). Re-checked over all fixtures for riders who
reached such a Known: BrandX 10 of 10 counted it (7 ≥ 2023), AMA 61 of 61 excluded it (46 ≥ 2023). Details in the follow-up
section below, which stays valid.

**B. Known at the start minute charged points (2 ≥ 2023).** Mike Deciantis Short 2023 #77 (start 20, charged 20) and #82 (start 17,
charged 17). Check 1 is a Known timed exactly at the start minute; 80 other cards in the race and 5,085 BrandX Knowns at the start
minute are free. 4 BrandX cases in the ScoringCorpus are charged and every charge equals the start minute (also Barnes 2022 #37 and
Mudslinger Short 2021 #23, both older and left for Step 10), as if compared with minute 0. All other checks on these cards match.
Cause unknown; an open scoring question.

**C. Mistyped time (1 ≥ 2023).** Bearfoot 2026 #48 (7B Keith Seder): check 1 is printed as `836`, the posted score is 29 points = 36 − 7,
as if timed at 36. Our scorer reads 836 and DQs at check 1. The fixture is not corrected (that would be inventing data).

**Result:** 0 cards fixed, 13 skipped with a reason. 108 → 95 failing cards, 41 → 32 failing files; **2023+ failing cards 10 → 0
(all 103 files pass), 18 quarantined (0.15% of 11,636 cards).**

### Step 10 – older races (< 2023), best effort (95 failing cards → 0)

No scorer, app or spec change. 53 cards are fixed by two scraper overrides (`src/overrides.ts`), 42 are quarantined with
evidence (`src/quarantine.ts`), and a new triage rule keeps over-quarantined races out. 2023+ is unchanged.

**A. Beehive 2020 check 12 forced dropped (17 cards).** 217 of 217 riders scored 0 at this Known although 209 were 5+ minutes
off their start minute, 15 riders more than 15 minutes early were not DQ'd, and 2 late riders were not charged. The check was never
scored. Same mechanism as the two 2026 forced drops. Scratch run: 17 fixed, 0 broken.

**B. Known columns scored like Secrets in the posted results: 7 columns retyped (36 cards).** *Superseded by Step 11: every AMA Known is scored this way.* Of 33 AMA Known columns that have an early
rider, 6 are free for every early rider and 27 charge every early rider the Secret formula (5d−3); none are mixed. Columns with two
or more early riders, all charged, are retyped `S` in the fixture (`RETYPED` in `overrides.ts`): STER 2016 checks 1, 3, 5, 7, 11
(18/11/6/8/6 early riders), Pine Barons 2018 check 10 (2), Sandy Lane 2019 check 8 (4). The fixture builder throws if a listed
column is not `K`. The other 18 columns have one early rider each; one rider cannot tell a Secret column from a card-specific
override, so those 18 cards are quarantined. Greenbrier 2025 K6 (Step 6) would meet the same test and stays quarantined as decided.

**C. Quarantined, older races (42 cards).**
| class | cards | evidence |
|---|---|---|
| early Known charged, single rider in column | 18 | see B (e.g. Barbed Wire 2019 #201 is charged at 3 Known checks) |
| points added after the last check | 11 | Running Total matches the cells to the last check, then the posted total adds 1–11 points (up to 430 emergency): Shotgun 2012 #54, Three Springs 2017 #4, Curly Fern 2018 #120, Sandy Lane 2018 #171, Pine Barons 2018 #79, Pine Hill 2019 #1 and #64, Black & Blue 2019 #12, Barnes 2021 #5, Barnes 2022 #15, Shotgun 2009 #42 (its Running Total page is unreadable) |
| points added before check 1 | 10 | 49er 2021 ×9, RORR 2015 #105, same as Step 8 |
| Known at the start minute charged | 2 | Mudslinger Short 2021 #23, Barnes 2022 #37, same as Step 9 B |
| hidden total | 1 | Shotgun 2010 #70, posted 0 / 30 with no cell showing it, same defect as the other 69 cards of that race |

**5% rule (`src/triage.ts`).** A race file with more than 5% of its cards quarantined goes to `broken/` and does not count as
passing, since that many unexplained cards means the race is not understood. Two files stay out: Shotgun 2010 (70 of 73, 95.9%) and
Barnes 2022 (2 of 37, 5.4%). 49er 2021 (10 of 204, 4.9%) stays in. The rule is a percentage only; a "5 cards or more" rule would
also move 49er 2021 out.

**Result:** 95 → 0 failing cards, 32 → 2 files kept out.

### Step 11 – the ScoringSpec (December 2026): 20 cards restored

The ScoringSpec (`docs/rules/timekeeper-scoring.md`) settled several open questions. What that changed here:

- **AMA Knowns charge early riders** 2 points, then 5 per minute, like a Secret. Steps 6 and 10 B had read that as an override or a
  mislabelled check. The scorer now does it, so the 7 retyped columns are `K` again, and the 20 cards quarantined for it
  (18 in Step 10, 2 at Greenbrier 2025 in Step 6) pass.
- **The Finish Control is a separate check type** that is free up to 15 minutes early. It is posted with the same K flag, so it only
  shows in the scores. Only columns proven by early riders who weren't charged are typed `F`: Stump Jumper 2009 check 15, CJCR 2015
  check 11 and Beehive 2021 check 12. A final Known is not always a Finish: Pine Barons 2018 and Barbed Wire 2018 and 2019 charged
  early riders there.
- **The 11 cards with points added after the last check fit the lost scorecard penalty.** On all 11, both posted totals are 1.1 times the
  sum of the cells, rounded half to even. The results pages don't say a card was lost. They stay quarantined, because the app leaves
  that penalty out on purpose.

**Result:** quarantined cards 133 → 113, 0 failing. No posted time or score changed in any fixture.

| still quarantined | cards |
|---|---|
| E posted without seconds (69 in Shotgun 2010, 1 in `20210522_D36_AMA_49erFamilyEnduro`) | 70 |
| points added before check 1 | 16 |
| fits the lost scorecard penalty | 11 |
| BrandX Known more than 60 minutes late | 10 |
| BrandX Known at the start minute charged | 4 |
| mistyped time (Bearfoot 2026 #48) | 1 |
| hidden total (Shotgun 2010 #70) | 1 |

## Final summary (end of Step 10; current numbers are at the top)

| | files passing | cards passing | cards quarantined | cards failing |
|---|---|---|---|---|
| >= 2023 | 102 of 102 (100%) | 11,617 (99.8%) | 18 (0.2%) | 0 |
| < 2023 | 163 of 165 (98.8%) | 15,217 (99.2%) | 115 (0.8%) | 0 |
| all | 265 of 267 (99.3%) | 26,834 (99.5%) | 133 (0.5%) | 0 |

Baseline was 598 failing cards in 103 files. What changed:
- **Scorer / model (Steps 1, 4, 5):** BrandX dropped checks move the rider minute; `Emergency` rejects seconds outside 0–59 (the fixture builder types such checks `S`); BrandX Known counts from the start
  minute and DQs when more than 5 minutes early (seen in the ScoringCorpus, not rule text). Step 2 (per-card check types when an
  E is scored as a Secret) changed only fixtures and the spec. Step 7 is a scraper change (DQ at a blank dropped column). Steps 6, 8, 9 and 10 changed only fixtures (overrides and quarantine).
- **Not modelled, quarantined with a reason in the test title:** 133 cards in 6 classes (Steps 6, 8, 9, 10).
- **Still to do before committing:** review the 3 BrandX tests edited in Step 5; `database.ts`
  does not validate Emergency seconds yet.

**Open scoring questions (cards stay quarantined until resolved):**
1. BrandX Known more than 60 minutes late: does the suspending check count? (10 of 10 BrandX count it; AMA 61 of 61 do not.)
   Still open: the ScoringSpec says such a check gets no credit, but the posted results count it.
2. Known timed exactly at the start minute charged the start minute (4 BrandX cards, always equal to the start minute).
3. Points added before check 1 (16 cards, constant to the end of the card; maybe a late-start penalty).
4. Points added after the last check (11 cards).
   **Very likely explained by the ScoringSpec (December 2026):** they fit the 10% lost scorecard penalty. See Step 11.
5. Known columns that act as Secrets in older AMA races: is that a per-column override, and what about Greenbrier 2025 K6?
   **Settled by the ScoringSpec (December 2026):** no override. Every AMA Known charges early riders; only a Finish Control is free. See Step 11.
6. Bearfoot 2026 #48: time printed `836` but scored as `36`.
7. BrandX Known early by more than 5 minutes ends the card: does it apply to AMA, and what happens at 5 and 6 minutes (unobserved)?
   **Settled by the ScoringSpec (December 2026):** on BrandX, 5 minutes early is still scored and 6 ends the card, measured from the row. On AMA the limit is
   15 minutes. See `docs/rules/timekeeper-scoring.md`.

## Scoring discrepancy classes (Phase 2 findings, historical; all resolved or quarantined in Steps 1–10)

Candidate changes were measured on a throwaway copy of the scorer (not committed) by re-scoring
every fixture; the harness is `experiments/harness.ts` in the scraper repo.

### 1. BrandX: a dropped check still resets the rider's minute — ~297 cards
In `scoreEnduro`, `currentMinute` only advances on checks that are not dropped. In the posted NETRA
results it advances on dropped checks too: the next check is scored from the dropped check's time.
Example: 2025 King Philip, start 14, check 2 (E, 19:00) dropped → check 3 (S, 19:00) is posted as
0, ours gives 5.
Measured: letting dropped BrandX checks update `currentMinute` takes failing cards from **599 → 302**
and clears whole races (King Philip 2025 long+short, Snow Run 2019 and 2026, Rocktoberfast 2022,
Black & Blue). The experiment skipped checks whose time equals the rider's start minute, because the
fixture's placeholder time for a time-less dropped check is the start minute; that carve-out
should not be needed once a real design for "dropped, no time" exists.
AMA was not shown to need it.

### 2. E check with seconds ≥ 60 — ~10+ cards (E seconds `84`, `98`, `70`, `94`)
Example: 2009 StumpJumper 94:84, 2017 CurlyFern 25:98, 2019 CurlyFern 41:94. The posted emergency
points are 0; ours compute `30 + (60 - seconds)...` which can even go negative (`-8`).
Probable rule: seconds outside 0–59 is a recording error → no emergency points for that check
(points still scored from the minute).

### 3. E check posted with no seconds — 2010 Shotgun (70 cards), 2025 King Philip dropped E
338 E cells in the data have a bare minute (`39`). 2010 Shotgun checks 5, 6, 12 are posted that way
for everyone and the posted results show 0 emergency points (ours: 30+ for a 0-second time). The fixture
format cannot express "seconds not recorded" (null seconds → NaN → DQ), so this stays in `broken/`.
Phase 3 decision: model "E without seconds" (e.g. seconds: null → emergency points 0, check not a
DQ) or leave out of scope.

### 4. Known checks penalised in the ScoringCorpus — ~40 cards, sporadic
Examples: 2019 Barbed Wire start 55, K at 48:00 → posted 32 (= `5*(55-48)-3`, the Secret early
formula) vs ours 0; STER 2016 K 18:00 on start 19 → posted 2; Beehive 2020 K at `-5:00` (negative
minute) → posted 0 and no DQ, ours DQ; 2017 Moonshine K 21:00 on start 23 → posted 7.
Mostly isolated riders in otherwise matching races, so these look like either a rule about Known
windows we don't model or organiser corrections. Needs a closer rules reading before changing
anything; **do not change the scorer on this evidence alone**.

### 5. Totals that differ while every compared check matches — ~25 cards
Posted total vs ours, e.g. 2018 Sandy Lane 63/1433 vs 57/1303, 2021 49er 21/710 vs 19/710, 2024 49er
169 vs 163. All per-check scores up to our DQ point agree, so the difference is a check we skip
(dropped, or after a DQ we declare but the posted result doesn't). Needs the full card; candidate for a
second look at the "Max Chk"/DQ interaction.

### 6. `scoredChecks` (Max Chk) — 52 cards, ours 1–2 higher
All DQ cards with a dropped check before the DQ, e.g. 2015 CJCR: check 5 dropped, check 6 blank →
posted Max Chk 4, ours 5; 2018 Snow Run Short posted 3 ours 4. (Larissa Daniel, 2026 49er, dropped #4
then DQ at #5 → posted 4, matches ours, so the rule is not simply "dropped checks don't count".)

### 7. Known columns all-zero in the ScoringCorpus that we score > 0 — 9K/11K at 2026 Noble Woods, etc.
Possibly more dropped Known columns (see class 4 / the BrandX K rule: "between original minute and
last checkpoint minute without penalty"). Not forced as dropped because the late-Known rule could
also explain them.

## Open questions from Phase 2 (historical)
Handled on the fixture side by Steps 1 and 7 (the app itself still cannot tell the two cases apart from a card alone). The open rule questions are the 7 in the Final summary.
- NaN mid-card: `ba1b402` makes any blank check a DQ. The posted result continues past a blank when later
  checks are scored (organiser dropped it for that rider) but DQs when nothing scored follows. The
  app cannot tell the two apart from a card alone; the fixtures encode the first as a dropped check.
- Whether to model "dropped" checks with no recorded time.

## Housekeeping
- `test/fixtures/races/` was 39.5 MB; it is now 4.9 MB in the compact format below (268 files, before the duplicate was removed).
- `tsconfig.test.json` now excludes `test/fixtures/races/**` (tsc would otherwise parse all of it).
- Re-run, in this order: `node src/triage.ts --restore <racesDir>` (moves `broken/` and `tbd/` back; do it first, it overwrites),
  `node src/scrape.ts --offline --out <racesDir>` (cache, 0 network requests), then
  `npx vitest run test/specs/test.timekeeper.races.ts --reporter=json --outputFile=v.json` and
  `node src/triage.ts v.json --move <racesDir>`.

## Follow-up: BrandX late Known (to research later)
Decision: quarantine these cards for now (they stay visible as skipped tests with the reason). A Known more than
60 minutes after the rider's start (`KnownScoring.disqualified`: `minute - startingMinute > 60`) behaves differently in
the ScoringCorpus for BrandX:
- The posted result counts the Known (Max Chk includes it), scores it 0 points, and does not score later checks (8 of the
  10 cards have later times recorded). When it is the last check the posted result shows no DQ.
- Our scorer DQs at the Known itself, so the DQ'd check is sliced off in `scoreEnduro`: totals still match, but the
  DQ flag, `scoredChecks` (one low) and that check's displayed points (e.g. 19 instead of 0) differ.
- AMA is the opposite: 61 of 61 cards exclude the Known, same as ours.
- Rule text: NETRA VII.A.7 "any rider in excess of one hour and 59 seconds late at a timed check, based on his
  starting number, is suspended ... credited with the mileage to the last timed check"; it doesn't say whether the
  suspending check itself counts.
- Cards: Tom Noble Short 2017 #43; King Philip Short 2018 #33 (rider 27D, no later checks, DQ differs); Rocktoberfast
  2018 #33; Black & Blue Short 2024 #49; Noble Woods Short 2025 #45–47; Noble Woods Short 2026 #76, #78;
  Rocktoberfast Short 2026 #34.
- Option when researched: score the late Known 0, count it, and apply the DQ from the next check.

## Fixture format (compact, one card per line)
Written by the scraper (`serialize` in `src/fixture.ts`), decoded by `test/specs/raceFixture.ts` (the spec) and `decodeFixture` in the
scraper. Same data as before, 8× smaller, and a card is a line so diffs stay readable:
```
"checkTypes": "SEKK"
{"startMinute": 17, "points": 18, "epoints": 1036, "scoredChecks": 4, "t": "17 22:08 x17 -", "s": "0 5/278 0 0"}
```
- `checkTypes`: one letter per check (race level, and per card when it differs from the race): `S` Secret, `E` Emergency,
  `K` Known, `F` Finish (posted as K; set by the scraper's `src/overrides.ts`), `B` start (decoded as `ST`; no
  scraped race has one).
- `t`: one token per check, `m` (seconds 0) or `m:ss`, `x` prefix = dropped, `-` = no time posted. An Emergency always keeps `:ss`.
- `s`: one token per check, `points` or `points/emergencyPoints`.
- `disqualified`, `scoredChecks`, `knownIssue` are unchanged. The old object-per-check format is rejected by the decoder.
- Verified at conversion, with `broken/` restored: the same 26,968 cards with the same result and the same skip reasons before and
  after (26,835 pass, 133 skipped);
  scraper tests re-encode every fixture to identical bytes.
