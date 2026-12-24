# AMA Time Keeper and Sprint Scoring Rules (2027 excerpt)

Verbatim excerpt from the 2027 AMA Racing Rules, Chapter 2 Off-Road (printed pages 112-118 and 130-131). The 2026 rulebook (rev 03/17/26) has identical text in §2.5 A-E, so these rules are unchanged from 2026.

Left out: Restart Enduro format, National Enduro championship points, Reliability, Closed Course and Family Enduros, classes, equipment and general administration. The full text of the converted rulebooks is in `docs/rules/full/` (read it only for a rule that isn't here, and only the section you need).

Used by `src/lib/scoring/timekeeper.scoring.ama.ts`.

## §2.5 Enduro Meets

### A.2 Definitions when referring to Enduros

- a. **Emergency check:** The same as a secret check, except that minutes and seconds are recorded and used for breaking ties.
- b. **Gas available:** A gas station, or a location where a rider's own fuel is provided.
- c. **Gas stop:** A place designated on the route sheet by mileage and the words "gas stop."
- d. **Known control:** A timed checkpoint whose location is known to all participants.
- e. **Observation check:** An unknown checkpoint where no time penalty is recorded.
- f. **Secret check:** An unknown, timed checkpoint.
- g. **Timed check:** Any secret check, emergency check or known control.
- h. **Start control:** A timed checkpoint designating a starting or a release point. A point whose mileage and key time are listed on the route sheet. A timed check immediately preceding a start control may be located without regard to the 3-mile check separation rule, but the timed check immediately following a start control must meet the 3-mile check separation rule.
- i. Restart Enduros must use at least two emergency checks. The combined total seconds at these checks are to be added to the final score.

### D. Race Program (check stations and timing, items 13-24)

13. Check stations must display the key time and the accumulated mileage to the check. All timed check points must use a flip card.
    - a. Check stations shall use the following markers, measuring at least 18-by-18 inches with a 10-inch-high black letter:
        1. Known control: Yellow marker with a K.
        2. Observation check: White marker with an O.
        3. Secret check: Red and white diagonal marker with a S.
        4. Emergency check: Green and white diagonal marker with an E.
        5. Start control: Yellow and white diagonal marker with black marking "ST."
14. These markers designate the exact checking point. Timed emergency and secret checks are combined and display only the emergency marker. Scores are computed as though the check stations were operated separately. Emergency checks may not be combined with known controls.
15. Checking time is taken the instant a motorcycle's front wheel arrives opposite the marker, or when a rider stops moving forward and is identifiable within sight of a timed check. Checkers may not leave a check station to try to identify a rider. Putting down one's foot doesn't signify the point of timing, but time is taken if a rider zigzags or paddles to stall for time.
16. The finish point must be a known control, and if the scheduled rest stop or gas stop is also a checkpoint, it too must be a known control. Final scoring may be a secret check prior to the finish. Under this option, an organizer may also have an observed check at the finish point. However, these conditions must be explained on the route sheet.
17. Check stations may not be more than 40 miles apart. Timed checks must be at least 3 miles apart. Timed secret or emergency checks must not be less than 2 miles before or less than 3 miles beyond a gas stop. When check stations and controls are within a town or city, they must be placed at the entrance to the municipality and located where contestants will not be needlessly delayed by traffic lights, speed limits or congestion. An observation check may be located on any part of the course.
18. At all checking stations, except observation checks, there will be at least three officials. One shall act as timer and call the time of arrival or departure. One shall insert the rider's time and number on the backup sheet, and one shall mark the rider's scorecards. It is the rider's responsibility to ensure that their scorecard is properly marked and that they are listed on the backup sheet. A register of riders and times (backup sheet) must be kept at all timed checking stations, and a register of riders must be kept at all observation checks. These registers are to be used in case a question on scoring arises at the end of the meet. Any rider changing entered time or entering their own time on either the scorecard or backup sheet will be immediately disqualified.
19. If a timing device is discovered to be inaccurate by five or more seconds, or if any timing device fails, that check station will be considered an observation check only. If an error in mileage, time or placement of a checkpoint, scoring irregularities or course irregularities occurs, the check must not be adjusted and will be used only as an observation check. Missing an observation check is the same as leaving the course.
20. Mileage resets (added mileage to give riders time) are considered official route sheet mileage and this mileage may be used to place subsequent timed checks. If a reset is used at a gas stop, it must be placed at least 1/10th of a mile after the gas stop. Resets aren't used to increase the official length of the Enduro. Reverse resets (mileage subtracted to make a rider late) are prohibited. The accepted standard variation for Enduro mileage accuracy is no more than 0.02 mile as measured from the last known mileage. If a protest is filed on the mileage at that point, the average of three motorcycle's odometers will be used to determine the mileage in question. Preferably, the three motorcycles will include the protester's machine, the layout mileage bike and one other.
21. Check stations must open 30 minutes before the first rider is due and remain in operation until one hour and 59 seconds after the last rider is due to arrive and depart. When the check station closes, the backup sheet is signed and delivered to a point designated by the referee. If the validity of a check is questioned because course markers are missing or altered, that check may be declared official if more than half the riders in contention at the preceding check reached the check in question. If because of difficult conditions an Enduro has no finishers, the riders who reach the farthest time checkpoint within their time limit will be scored. If circumstances force a run to end before the finish, the last timed check station used prior to the intended end of the meet will be considered the end, and scoring will be completed at that check.
22. The mileage at any timed check is computed in whole tenths of a mile, and the time to that point is computed to a whole minute. A rider arriving at a timed check within the 59 seconds after the whole minute is recorded as arriving on the whole minute. Check mileage verification shall be measured from the last known mileage.
23. Emergency checks are used to break tie scores, and an Enduro must have at least two such checkpoints. Time is taken at an emergency check in minutes and seconds, and combined total emergency points lost are used to break tie scores. When a tie continues, the emergency check closest to the end of the meet is used to break the tie. If the tie still exists, each preceding emergency check is compared until the tie is broken. If this fails to break the tie, or if the run ended prematurely before any emergency checks were reached, then the tie scores are compared to the last legal timed check station, going from latest to earliest checks, and the first rider to score better at any check (including the last) is declared winner of the tie. If a tie still exists, duplicate points will be awarded. If duplicate points are awarded because of ties, points awarded to riders placing beneath the tied riders are based on the number of riders in that class. For example, if two riders receive second place points because of a tie, the next placing rider receives fourth place points.
24. Emergency points are calculated from the 30-second mark of a rider's due minute. (See illustration of emergency check timing.)

    | Rider's due minute | Arrived | Regular points lost | Emergency points lost |
    |---|---|---|---|
    | 10:31 | 10:31.28 | 0 | 2 |
    | 10:31 | 10:31.35 | 0 | 5 |
    | 10:31 | 10:32.45 | 1 | 75 |
    | 10:31 | 10:30.05 | 2 | 85 |
    | 10:31 | 10:35.12 | 4 | 222 |

### E. Scoring

1. Riders are scored on a points-lost system, with zero as the best score.
2. When a rider carries their own scorecard and loses it, 10 percent of the total points lost will be assessed with a minimum of one point, and any fractional points will be rounded off to the next highest whole number. The affected rider must be scored upon their request to the referee. If a rider doesn't have a score on their card and requests that the backup sheet be consulted, the rider may be assessed a penalty on the same basis as a lost score card.
3. A rider will be penalized one point for every minute they are late leaving the starting control. Because of traffic or other conditions, final scoring may be completed at a secret check prior to the finish control.
4. At a known control, a rider will be penalized one point for every minute they are late in arriving. A rider leaving a known control before their scheduled departure time will be penalized two points for each minute they are early. There is no penalty for arriving early at a known control, unless a rider is more than 15 minutes early.
5. A rider will be penalized two points for the first minute they are early, five points for each additional minute early and one point for each minute late arriving at a secret or emergency check, or leaving a start or start control before the riders scheduled departure time.
6. When a tie must be broken, a rider will be penalized one emergency point for each second early or late at an emergency check.

    ILLUSTRATION OF EMERGENCY CHECKING TIMING

    | 15 seconds early | Perfect time | 15 seconds late |
    |---|---|---|
    | 15 points lost | 0 points lost | 15 points lost |

    In scoring at an emergency check, the rider's score is always calculated from the 30-second mark of their due minute.
7. No penalty is recorded at an observation check. However, at any timed checking station, if a rider is more than 15 minutes ahead of their schedule, more than one hour and 59 seconds late or has cut the course, they will be disqualified at that point. In such a case, the rider will be credited with the mileage to the last timed check station before being disqualified and will be eligible for awards on that basis. For purpose of clarification, more than one hour shall mean 60 minutes and 59 seconds.

## §2.8 Sprint Enduro Meets

### C. Scoring

1. A rider's time for each timed section will start when they cross a designated start area typically defined by electronic scoring read area. A rider's time will finish when they reach the designated finish area typically defined by electronic scoring read area.
2. The total accumulated time of all timed sections will determine the winner with the lowest total time winning. All timed sections will count with no throwaways unless stated by the organizer.
3. A rider must finish the event to be eligible for awards and points. To finish, a rider needs to complete at least 50 percent of the timed sections as the winner of their class. If there is an odd number of timed sections, the total will be rounded down to determine finishers. Example if the winner does nine timed sections, all riders completing four or more timed sections will be scored.
4. Once the final timed section starts, riders are given a reasonable amount of time to complete their final timed section. The amount of time varies, depending on the length of the course, but that time must be: A) displayed in full view at the rider registration, or B) on display or announced at the riders meeting, or C) announced at the start of the final timed section.
5. Overall scoring is based on total time accumulated for riders competing at the same time on the same course. A rider's finishing time is recorded to the nearest second.
