# NETRA Brand X Time Keeper and Sprint Scoring Rules (2023 excerpt)

Verbatim excerpt from the 2023 NETRA Adult Enduro Rules: Definitions, Article VI (Checkpoints), Article VII (Scoring and Protests) and the Sprint Format addendum (definitions, checkpoints, scoring). The introduction to the timekeeping systems is in the full book.

Left out: rider requirements, vehicles, classification, organizer rules, trophies, promotions, championship points and the rider-representative roster. The full text is in `docs/rules/full/2023-NETRA-Enduro-Rules.md` (read it only for a rule that isn't here, and only the section you need).

Used by `src/lib/scoring/timekeeper.scoring.brandx.ts`.

## Definitions

**Route Sheet** – The official description of the course, passed out to riders before the start of the event. This description consists of a list of “turns”, showing direction, type of terrain, cumulative mileage from the start, and Key Time (see below) at each point.

**Speed Average** – The pace that riders are expected to adhere to at various points along the course. Some Enduros may have only one speed average, and some may change speed averages for different sections of the course. Starting at the proper time with perfect adherence to required speed average would result in a perfect score (zero).

**Ground Mileage** – The actual measured mileage from the start to another point on the course. Reset added route sheet mileage (without any actual mileage), allows riders to rest or get back on schedule. At a reset the rider is instructed to adjust (reset) his odometer forward. The printed times on the route sheet are figured assuming he maintained the required speed average for this distance; so, in effect, he is given time without having to go anywhere (miles/MPH =time).

**Course Mileage** – Mileage based upon the route sheet, which includes both Ground Mileage and reset mileage.

**Key Time** – The calculated time, based on the route sheet, to a given point on the course, using course mileage and assuming exact adherence to the Speed Average(s). Key Time is referenced from the start (mile 0.0) and based upon the starter’s watch. **Scorecard** – A Card carried by each rider, which is marked with scoring information as he passes through each check.

**Starting Number** – A number assigned to the rider by the organizer, representing the rider’s starting minute after Key Time at the start. Each rider is given stickers with his Starting Number on them. **Flip card Numbers** – Numbers displayed at timed checks representing the number of minutes before or after Key Time for that point.  The flip cards indicate 00 at Key Time for that check. When a rider enters a check, the current flip card number is written on his scorecard. His score is calculated from these numbers.

**Riding Number** – (As per New England Interval NEI Brand X Schedule) this number varies, it is the flip card number (representing minutes) that was written on a rider’s scorecard at the previous check. At the start (no previous checks) it is his Starting Number. (Thus, a rider’s Riding Number changes whenever he is not on schedule at a check).

**Due Time** – (As per New England Interval NEI Brand X Schedule) A rider’s Due Time at any point on the course is the sum of his Riding Number (written on his scorecard at the previous check), plus the Key Time at that point.

**Disqualification** – A rider who is disqualified is ineligible to participate or continue in that event, is not scored, and cannot receive event awards.

**Suspension** – A rider who receives a Suspension from an event is ineligible to continue in that event. He is scored to the previous check and is eligible for awards on that basis.

**Free Territory –** No timed check shall be placed in any part of the route which is identified on the Route Sheet as being “Free Territory”.  This applies to both AMA and Brand X timekeeping systems.

## Article VI. Checkpoints

- **A. Types.** There are five types of checkpoints, as follows:

   1. **Known Control** – a checkpoint whose location is known to all participants. These are identified on the route sheet; mileage and Key Time must be included on the route sheet.

   2. **Observation check** – an unknown checkpoint where no penalty for time is recorded. Used to confirm that the rider followed the course correctly.

   3. **Secret Check** – an unknown timed checkpoint, where the rider’s arrival minute is recorded.

4. **Emergency check** – the same as a secret check, except that minutes and seconds are recorded, and used for breaking ties.

5. **Start Control** – Start Controls will not be used

**B. Markings.** Checks shall display the check number, the check’s Key Time, and the accumulated course mileage to the check.  Each check shall use two markers. Placement of the markers will designate the exact checking point (see “Timing Point” below). Checks shall use the following markers that shall measure not less than 18” by 18” with a 10” black letter:

Check marker appearance (each marker at least 18" x 18" with a 10" black letter):

| Marker | Letter | Background | Check type |
|---|---|---|---|
| Known | **K** | Yellow | Known Control |
| Emergency | **E** | Green and white (diagonal) | Emergency Check |
| Secret | **S** | Red and white (diagonal) | Secret Check |
| Observation | **O** | White | Observation Check |
| Start | **ST** | Yellow and white (diagonal) | Start Control |

### **Check Markers**

- (a) Known Control Yellow Marker with “K”

- (b) Observation Check White Marker with “O”

- (c) Secret Check Red & White Diagonal Marker with “S”

- (d) Emergency Check Green & White Diagonal Marker with “E”

- (e) Start Control Yellow and White Diagonal marker with “ST”

#### **C. Checkpoint Location.**

1. **All Timed Checks** (Known Controls, Secret, and Emergency Checks)

   - a. The mileage at any timed check must be computed from the last known mileage in whole tenths, and the time thereto must be computed to a whole minute. Any rider arriving at a timed check within the 59 seconds after the whole minute shall be recorded as arriving on the whole minute.

      - i. Checks shall not be more than 40 ground miles apart.

      - ii. In the case of checks being held in towns or cities, they must be conducted at the entrance of the town or city, or placed so that contestants will not be needlessly delayed by traffic lights, speed limits, or congestion.

2. **Gas Stops/Rest stops Combined with Checks.** If the scheduled Rest Stop or Gas Stop is also a check, it must be Known Control.

3. **Final Scoring.** The final timed checkpoint of the event may be of any type described in this article.  The event may end with a checkpoint as long as its location complies with this section.

4. **Observation Checks.** May be established anywhere on the course.

5. **Checks Under New England Interval (Brand X) Rules.** Under these rules no “free territory” exists. EXCEPTION:  Free Territory allowed if identified on Route Sheet.  Checks may be located anywhere along the route provided they meet the requirements of items 1, 2, and 3 above.

**D. Opening /Closing a Check.** All checks shall be opened sixteen minutes before the due time of the first rider, and shall remain open until one hour and 59 seconds after the last rider shall have been due to arrive. At the close of each check, the backup sheet shall be signed and delivered to the place designated by the Referee.

**E. Flip cards.** Flip cards displaying rider number due will be used at each timed check. The rider’s arrival time will be recorded by writing the flip card number on his scorecard. The head checker at each check must have a crossreference sheet giving time (as indicated by the check watch) versus rider number for that check to ensure that the number displayed is correct. The flip cards will be advanced exactly on the whole minute.

Tally sheets may be used if weather conditions make continued use of scorecards impossible. Flip card numerals will be set at 85 when the check is opened (15minutes before the first rider is due), then advanced minute by minute to 99 and then to 00 at Key Time for that check. After this they are again advanced upwards by one, on the whole minute. (The first riders are due when the flip cards say 01, at one minute after Key Time for that check.)

**F. Timing Point.** The two check markers shall be placed on opposite sides of the trail, perpendicular to the direction of travel. Checking time shall be taken the instant the rider’s front wheel arrives between the markers, or when the rider stops forward motion and is identifiable within sight of a timed check. Checkers are not permitted to leave a check for the purpose of identifying rider. Putting a foot down shall not indicate the point of timing, but time will be taken if the rider zigzags or paddles to stall for time.  If a mileage is posted or listed on the route sheet and is not a mileage that meets the criteria for a check point, a rider’s time cannot be taken at the point of the mileage location even if said rider is identifiable within sight of the check crew at a timed check location.

**G. Checkpoint workers.** At all checks except observation checks, there shall be at least three officials. Each check point will have one “Head Checker”, or person in charge at the check location.   One shall act as timer who calls the time of arrival or departure. One shall insert the time on the riders’ scorecards, and one shall record the riders’ numbers and arrival times on the backup sheet. Head Checkers have full authority to enforce all rider and vehicle requirement rules.

**H. Rider Requirements at a Check.** The rider must see that his scorecard is marked by the check workers. Any rider changing entered time or entering his own time will be immediately disqualified.

**I. Backups.** A register (backup sheet) of riders and times must be kept at all timed checks, and a register of riders must be kept at all observation checks. Backup sheets at emergency checks must record riders’ times in minutes and seconds. These are to be used in case a question on scoring arises.

**J. Time Errors / Location Errors / Protested Checks.** If any timing device is found to be inaccurate by +/- 5 seconds or more, or if any timing device fails, such check shall be considered an observation check only. The watches must be numbered to correspond to the number of the check at which each was used. All watches must be available for inspection by protesting riders following the event.

If an error in placement of a check beyond the accepted variation of accuracy occurs, that check will be used as an observation check only.

The accepted standard variation for Enduro mileage accuracy will be no more than .05 miles as measured from the last known mileage. If a protest is filed on the mileage at that point, the average of three bikes, chosen by the Referee, will be used to determine the mileage in question. Those three bikes ideally will be the protester’s bike, the layout mileage bike, and one other.

A check will be thrown out if more than 50% of the riders in contention at the previous check do not check through or are affected in the same manner as the protesting rider.

## Article VII. Scoring and Protests

Two scoring systems are recognized for use in sanctioned Enduros: AMA schedule and New England Interval (Brand X) schedule. In each case, “no points lost” is a perfect score. All speed schedules should normally be multiples of 3 (e.g., 12, 18, or 24 mph). The organizer must include Key Times for all route directions on the entire route sheet.

**A.  General Scoring.** Each rider shall be scored on a points lost system, the best score being zero.

1. **Scoring at Timed Checks.** A rider shall be penalized two points for the first minute early, five points for each additional minute early, or one point for each minute late upon arrival at a secret or Emergency Check.

2. **Scoring at the Start.** A rider shall be penalized one point for every minute late in departing from Starting Control (Known Control).

3. **Scoring at Observation Checks.** No penalty points shall be recorded at an Observation Check. A rider whose scorecard is not marked as having passed through an Observation Check, and who is not listed on the backup sheet for that check, will be presumed to have cut the course, and shall be suspended and ineligible to continue. Such rider shall be credited with the mileage to the last timed check before the observation check and shall be eligible for awards on that basis.

4. **Scoring at Known Controls.** Each event can have no more than four (4) Known Control check points.  A rider may arrive at a Known Control early without penalty.  A rider may check through a Known Control any time between his/her original minute and the last checkpoint minute marked on his/he score card without penalty.  Any time recorded before the rider’s original minute or later than the last minute written on said rider’s score card will result in penalty points assessed.  At Known Controls used at the “start” of a section and at gas stop restarts, the rider’s card is marked before crossing the check flag “line”.  At Known Controls used as a check “out” of a section, the rider’s card is marked with the time taken the moment the rider’s front wheel crosses the line of scoring.

5. **Emergency Check Scoring.** Emergency Checks and Secret Checks shall be combined and, in such cases, only emergency markers will be displayed. For scoring purposes, scores will be computed as though the checks were operated separately. A rider shall be penalized one emergency point for each second early or late at an Emergency Check when a tie must be broken. Emergency points shall be figured from the 30 second mark of his due minute.

#### **EMERGENCY CHECK TIMING**

```
 Minutes |          | Seconds
         ▼          ▼
        XX:15      XX:30      XX:45
  15 seconds early  perfect time  15 seconds late
  15 emergency      0 emergency   15 emergency
  points lost       points lost   points lost
```

If Emergency Check scoring, ALWAYS develop the score from the 30 second mark of the rider’s DUE MINUTE.

|Rider’s<br>Due<br>Minute|Arrived|Regular<br>Points<br>Lost|Emergency<br>Points<br>Lost|
|---|---|---|---|
|10:31|10:31:28|0|2|
|10:31|10:31:35|0|5|
|10:31|10:32:45|1|75|
|10:31|10:30:05|2|85|
|10:31|10:35:12|4|222|

6. **Tie Breaking.** Emergency Checks must be used for the purpose of breaking tied scores. The time to an Emergency Check must be computed to a whole minute. A minimum of two Emergency checks must be operated for the purpose of breaking tied scores. The time taken at an Emergency Check shall be taken in minutes and seconds, and in case of tied scores, the combined total emergency points lost shall be used to determine the winner of the tied score. In case a tie still exists, the Emergency Check closest to the end of the meet shall be used to break the tie. If a tie still exists or the run has ended prematurely before any Emergency Check has been reached, then the affected scores will be compared to the last legal timed check in a reverse method, and the first rider to score better at any timed check, including the last one, will be declared the winner. In the event of a complete even tie, the rider starting later will be declared the winner.

7. **Late Suspension.** For all Enduros, any rider in excess of one hour and 59 seconds late at a timed check, based on his starting number, is suspended. Riders removed from competition under this rule shall be credited with the mileage to the last timed check and shall be eligible for awards on that basis. The organizer may extend the “hour out” time defined above, due to adverse trail/weather conditions, to any time he may deem adequate to allow riders to finish the course, provided it is announced at the riders’ meeting prior to the start.

8. **Scoring DNF’s (Did Not Finish).** In determining the required trophy, Championship, and Promotion points, it may be necessary to score riders who have not finished the run. To be scored, a rider must complete 50% of the event checks that the rider’s championship class winner completed.  In such a case, the rider’s finishing position is based on the number of checkpoints actually reached, and his/her score to that point.

9. **Incomplete Enduros.** If the Enduro, because of adverse terrain conditions, has no finishers, the rider or riders that reach the farthest official checkpoint within his time limit will be scored. If, because of unforeseen circumstances, a run is ended prior to a finish, then the last timed checking station used prior to the intended end of the run will be considered the end of the run, and scoring will be completed at that check.

10. **Backup Scoring and Discrepancies.** Discrepancies between the score card and the backup sheet must be ruled on by the Referee or, if the rider prefers, the Protest Committee. If a rider is to be penalized for a discrepancy, the organizer should attempt to notify the rider immediately so that the rider has time to protest at the event. All attempts should be made to resolve the scoring at the event. If a rider does not have a score on his card and requests that the backup sheet be consulted, then he may be assessed a penalty on the same basis as a lost score card (i.e., 10% of points lost).

11. **Lost Scorecard.** When a rider loses his score card, an additional 10% of points lost, according to his backup sheet scoring, will be assessed with a minimum of one point, and fractional points will be rounded off to the next highest whole number.

12. **Final Scoring “On Course”.** Because of traffic or other conditions, the final scoring may be completed at a secret check prior to the finish.

13. **The event score keeper may assume that all score cards have been turned in and finalize the event scores thirty minutes after the last checkpoint of the event has houred-** out.

**B. New England Interval (NEI-Brand X) Rules.** For events scored under NEI schedule, all of the rules stated in Section A General Scoring, apply, plus the following:

1. **NEI (Brand X) Schedule.** A rider receives a new Riding Number whenever he is not on time at a check. Thus, the previous check determines the rider’s Due Time at a check (as opposed to AMA schedule, where a rider’s Due Time is a fixed function of his original Starting Number).

2. **Early Arrival Suspension.** A rider is suspended for being more than five minutes early at a Secret or Emergency Check, based on his Riding Number at the previous check. (See also item 4 below, Scoring at Checks with Resets). Riders removed from competition under this rule shall be credited with the mileage to the last timed check prior to the check that he/she arrived at more than 5 minutes early, and shall be eligible for awards on that basis.

3. **Thrown Out Checks.** In scoring the event, if a check must be thrown out, the rider’s Arrival Number is fixed. The Referee will decide whether or not the next check can be properly scored, or must also be thrown out.

4. **Scoring at Checks with Resets.** Known Controls are the only type of check that may be combined with resets. At such checks the usual scoring rules for Known Controls apply (see Section A, item 4, Scoring at Known Controls), except that a rider may check through at any flip card number (time) between his original Starting Number and his last Riding Number, without early arrival penalty whether a Known Control is accompanied by a reset or not. This rule is intended to finish more riders with their late limit.

**D. Scoring and Validation.** Scoring must be done at the conclusion of the event. Scorers must be prepared to accept cards from riders, calculate scores immediately in the rider’s presence Scores should then be posted as soon as possible.

**E** . **Protests.** A rider who feels that the conduct of some portion of the event was not according to the rules contained herein may protest that event, according to the rules below:

1. **Protest Period.** Results become official one-half hour after they are posted. Protests must be made before the end of this period. Protests are made to the Referee, who may settle the protest or convene the Protest Committee. Following the protest period, corrections to results may be made, but are subject to later approval by the Competition Committee. The Trail Boss will make a generalized statement prior to trophy presentation that all awards are contingent upon the results of any protests heard or unheard being presented to the Competition Committee.

2. **Protest Committee.** If requested by the protesting or protested rider, (before or after the Referee’s decision) the Referee must utilize a Protest Committee. This committee shall be made up of four or more Rider Representatives and the Referee, or if four Rider Representatives are not present, the balance of needed Committee members will be made up of Competition Committee members. Committee votes shall be conducted by secret ballot. If the Protest Committee is convened, the Referee must abide by their decision. (However, he/she may also appeal, as defined below).

3. **Appeals to the Competition Committee.** A rider or referee who is aggrieved by the Protest Committee’s decision may appeal to the Competition Committee. He must submit his protest in writing to the Competition Committee Chairman within two weeks after the event, who will then call a meeting of the Committee to consider the protest. A majority vote of the Committee members present is required to sustain the protest. All parties involved in a protest shall receive written notice of the time and place of the meeting at which the protest will be heard. Votes with regard to protests may be conducted by secret ballot upon request.

4. **Event Records.** The organizing club must keep all score cards and score sheets until the final championship standings for the season are approved.

## Sprint Format Addendum (definitions, checkpoints and scoring)

**Special Test (aka “test”)** – A section of trail, grass track or motocross track* with a known start and finish point.

### **Course Length, Allotted Time, Course Laps, Checkpoints, and Trail Quality**

- Events may be either cross-country (requiring street plate) or closed course (no plate required) but this must be advertised on the event flyer.

- Brand-X timekeeping is not required

- Each heat will last 2.5 hours.  The organizer is responsible for ensuring that riders can reasonably complete each test three times during the available 2.5 hours.

- The event should have 3 separate loops (“tests”) recommended to range from 1-7 miles

   - Ideally each test will have a distinct ‘flavor’ within the available land: single track, extreme, grass track, etc.  If motocross elements are used in a test, all jumps must be “rollable”.

   - All riders are expected to complete each test three times within the allotted 2.5 hours.

- Each test will be timed and scored at the start with a Known Control and at the end with an Emergency Check.  These checkpoints will be run in the same way as a Brand-X enduro

   - The Known Control check crew will release up to four riders at the top of each minute, marking the keytime minute on the fender score card (or other scoring system to be determined).

   - The Known Control will need at least three workers - one for fender cards and one for backup sheet

   - The Emergency Check crew will record the keytime minute and seconds on the fender score card.

   - Each Emergency Check will need at least four workers (five is recommended)

   - Regardless of the primary scoring method (fender cards or MotoTally, a hard-copy backup sheet must be maintained at all checkpoints

- All starts are live-engine.

### **Test Completion Sequence**

A rider may start Special Tests in any sequence they desire, there is no requirement to start at a specific Special Test or to complete them in any sequence.

At the discretion of the trail boss and solely for the reason of rider safety based on available trails and terrain a requirement to complete checks in a specific order may be imposed but it must be posted in advance. This should not be considered ‘normal’ event format and is allowed only under specific circumstances.  The intent of the event format is to allow riders to develop individual strategies to complete tests as they desire.

### **Scoring and Protests**

**A.  Scoring.**

1. **General.** The rider’s score will be based on the sum of the total time for the rider to complete the total number of designated Special Tests.  There are no ‘dropped tests’ and it is not the ‘fastest test’ only that counts.

2. **Scoring DNF’s (Did Not Finish).** In determining the required trophy, Championship, and Promotion points, it may be necessary to score riders who did not complete the total number of designated tests.  As tests are of varied lengths/times it cannot be calculated simply on the total number of tests completed. Therefore, a rider’s score will be calculated based on the Special Test in which he completed the fewest number of tests.

Example:

||**Test 1**|**Test 2**|**Test 3**|
|---|---|---|---|
|**Time 1**|Complete|Complete|Complete|
|**Time 2**|Complete|Complete|Complete|
|**Time 3**|Complete|Complete|DNF|
|**Time 4**|Complete|DNF|DNF|

In the above example the rider would be scored for (6) tests and give a cumulative time for the (6) highlighted tests.

3. **Rider numbers:** To maintain consistency, rider numbers should be assigned in the same way as for a Brand-X enduro (1A, 13C, etc.) but riders may start in any order they wish at any Known Control.

4. A rider must complete each Special Test once regardless of the total number of required Special Tests or he will be recorded as a DNF

