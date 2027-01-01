/**
 * Brand X Specific Scoring
 *
 * Contains the scoring rules for NETRA Brand X Time Keeping Enduros. Does not
 * mix in other format scoring to avoid cross contamination.
 *
 * NOTE - Though the rules might say "not penalized for being early to a Start" we go
 * by what is written on the score card.  Its up to the club
 * to write what they want on your score card.  If they write a minute earlier
 * than your due minute at a Start control, this scoring library will penalize you.
 *
 * Rules excerpt: docs/rules/netra-2023-timekeeper.md (Articles VI and VII)
 * [NETRA Brand X](https://www.netra.org/wp-content/uploads/2023/03/2023-NETRA-Enduro-Rules.pdf)
 */

import type { Checkpoint } from '../../models/timekeeper';
import { type ScoreContext, type Score, CheckScoring } from './timekeeper.scoring.base';

abstract class CheckScoringBrandX extends CheckScoring {
  constructor(check: Checkpoint) {
    super(check);
  }

  disqualified(context: ScoreContext): boolean {
    return (
      context.currentMinute - this.check.minute > 5 ||
      this.check.minute - context.startingMinute > 60
    );
  }
}

/**
 * Timed Control
 *
 * Base class for Start, Secret and Emergency that penalizes for early and late.
 */
abstract class TimedScoring extends CheckScoringBrandX {
  constructor(check: Checkpoint) {
    super(check);
  }

  scoreImpl(context: ScoreContext): Score {
    return {
      points: this.points(context.currentMinute),
      emergencyPoints: this.emergencyPoints(context.currentMinute),
      dropped: this.check.drop,
      disqualified: this.disqualified(context),
      invalid: false,
    };
  }

  points(riderMinute: number): number {
    let score = 0;

    if (this.check.minute >= riderMinute) {
      score = this.check.minute - riderMinute;
    } else {
      score = 5 * (riderMinute - this.check.minute) - 3;
    }
    return score;
  }

  emergencyPoints(riderMinute: number): number {
    return 0;
  }
}

/**
 * Start Control
 *
 * A known starting checkpoint for an enduro or a section of an enduro.
 * Marked by a yellow and white flag with letters ST in black.  Riders’ times are
 * recorded.  No penalty points are accrued for arriving early, but points are
 * awarded for crossing the line early and arriving late.  Riders leave a start
 * control on their due minute: the minute recorded at the previous check, or
 * their row at the first check.
 *
 * ScoringSpec
 * Scored like a Secret, against the due minute: 1pt/min late, 2pt/5pt early.
 *
 * NETRA Rule VI.A.5
 * Start Control – Start Controls will not be used
 *
 * NETRA Rule A.2
 * Scoring at the Start. A rider shall be penalized one point for every minute
 * late in departing from Starting Control (Known Control).
 */
export class StartScoring extends TimedScoring {
  constructor(check: Checkpoint) {
    super(check);
  }
}

/**
 * Secret Check
 *
 * An unknown checkpoint location on the course.  Marked by a half red, half
 * white flag with the letter S in black.
 *
 * NETRA Rule A.1
 * Scoring at Timed Checks. A rider shall be penalized two points for the first
 * minute early, five points for each additional minute early, or one point for
 * each minute late upon arrival at a Secret or Emergency
 *
 * NETRA Rule A.5
 * Emergency Checks and Secret Checks shall be combined and, in such cases,
 * only emergency markers will be displayed. For scoring purposes, scores will
 * be computed as though the checks were operated separately. A rider shall be
 * penalized one emergency point for each second early or late at an Emergency
 * Check when a tie must be broken. Emergency points shall be figured from the
 * 30 second mark of his due minute.
 *
 * NETRA Rule B.2 - Early Arrival Suspension
 * A rider is suspended for being more than five minutes early at a Secret or
 * Emergency Check, based on his Riding Number at the previous check. (See also
 * item 4 below, Scoring at Checks with Resets). Riders removed from competition
 * under this rule shall be credited with the mileage to the last timed check
 * prior to the check that he/she arrived at more than 5 minutes early, and shall
 * be eligible for awards on that basis.
 */
export class SecretScoring extends TimedScoring {
  constructor(check: Checkpoint) {
    super(check);
  }
}

/**
 * Known Control
 *
 * A known checkpoint on the enduro course, usually at a gas stop, or at the
 * finish.  Marked by a yellow flag with the letter K in black.
 *
 * NETRA Rule A.4
 * Scoring at Known Controls - Each event can have no more than four (4) Known
 * Control check points. A rider may arrive at a Known Control early without
 * penalty. A rider may check through a Known Control any time between his/her
 * original minute and the last checkpoint minute marked on his/he score card
 * without penalty. Any time recorded before the rider’s original minute or later
 * than the last minute written on said rider’s score card will result in penalty
 * points assessed. At Known Controls used at the “start” of a section and at
 * gas stop restarts, the rider’s card is marked before crossing the check flag
 * “line”. At Known Controls used as a check “out” of a section, the rider’s card
 * is marked with the time taken the moment the rider’s front wheel crosses the
 * line of scoring.
 */
export class KnownScoring extends CheckScoring {
  /** Minutes before the start minute that still count. Any earlier disqualifies. */
  protected readonly maxEarly: number = 5;

  constructor(check: Checkpoint) {
    super(check);
  }

  scoreImpl(context: ScoreContext): Score {
    return {
      points: this.points(context.currentMinute, context.startingMinute),
      emergencyPoints: 0,
      dropped: this.check.drop,
      disqualified: this.disqualified(context),
      invalid: false,
    };
  }

  points(riderMinute: number, startMinute: number): number {
    // Any time recorded before the rider’s original minute will
    // result in (early) penalty points assessed.
    if (this.check.minute < startMinute) {
      return 5 * (startMinute - this.check.minute) - 3;
    }

    // A rider may check through a Known Control any time between his/her
    // original minute and the last checkpoint minute marked on his/he score card
    // without penalty. If the riding minute is below the start minute the
    // window still begins at the start minute.
    const windowEnd = Math.max(startMinute, riderMinute);
    if (this.check.minute <= windowEnd) {
      return 0;
    }

    // Any time recorded later than the free window above.
    return this.check.minute - windowEnd;
  }

  /**
   * Two disqualifications:
   *  - more than 60 minutes after the start minute (Rule VII.A.7)
   *  - more than maxEarly minutes BEFORE the start minute. NOT in the NETRA rules:
   *    since 2013 the early-arrival suspension (VII.B.2) applies only to
   *    Secret and Emergency checks. The ScoringSpec ends the card at a Known
   *    too, measured from the start minute.
   *    See docs/rules/timekeeper-scoring.md.
   */
  disqualified(context: ScoreContext): boolean {
    return (
      this.check.minute - context.startingMinute > 60 ||
      context.startingMinute - this.check.minute > this.maxEarly
    );
  }
}

/**
 * Finish Control
 *
 * A Known at the end of the enduro. Scored like a Known, except that arriving up
 * to 15 minutes before the start minute is free.
 *
 * ScoringSpec
 * Defines the Finish Control and its 15 minutes. Neither is in the NETRA rules:
 * Rule VII.A.4 penalizes any time recorded before the rider's original minute.
 * Older posted results scored it as a Known: enter those as a Known.
 * See docs/rules/timekeeper-scoring.md.
 */
export class FinishScoring extends KnownScoring {
  protected readonly maxEarly = 15;

  constructor(check: Checkpoint) {
    super(check);
  }

  points(riderMinute: number, startMinute: number): number {
    if (this.check.minute < startMinute) {
      return 0;
    }
    return super.points(riderMinute, startMinute);
  }
}

/**
 * Emergency Check
 *
 * An unknown checkpoint location on the course. Riders’ times are recorded to
 * the second.  Optimum time to arrive is 30 seconds into the riders’ minute.  
 * For example, if you are riding on minute 5, you want to arrive at the
 * checkpoint at 5 minutes 30 seconds.  Penalty seconds are calculated from
 * the 30-second mark of your due minute.  If you are on minute 5 and
 * arrive at 7:09 you receive 99 penalty seconds.  If you arrive at 5:25, you
 * receive 5 penalty seconds.  Early and late minutes are also accumulated.  
 * The seconds are used to break ties between riders with the same number of
 * accumulated points at the end of the day.  Emergency checks are marked by
 * a half green, half white flag with a black letter E.  
 *
 * NETRA Rule A.1
 * Scoring at Timed Checks. A rider shall be penalized two points for the first
 * minute early, five points for each additional minute early, or one point for
 * each minute late upon arrival at a Secret or Emergency
 *
 * NETRA Rule A.5
 * Emergency Checks and Secret Checks shall be combined and, in such cases,
 * only emergency markers will be displayed. For scoring purposes, scores will
 * be computed as though the checks were operated separately. A rider shall be
 * penalized one emergency point for each second early or late at an Emergency
 * Check when a tie must be broken. Emergency points shall be figured from the
 * 30 second mark of his due minute.
 *
 * NETRA Rule B.2 - Early Arrival Suspension
 * A rider is suspended for being more than five minutes early at a Secret or
 * Emergency Check, based on his Riding Number at the previous check. (See also
 * item 4 below, Scoring at Checks with Resets). Riders removed from competition
 * under this rule shall be credited with the mileage to the last timed check
 * prior to the check that he/she arrived at more than 5 minutes early, and shall
 * be eligible for awards on that basis.
 */
export class EmergencyScoring extends TimedScoring {
  constructor(check: Checkpoint) {
    super(check);
  }

  emergencyPoints(riderMinute: number): number {
    if (this.check.minute === riderMinute) {
      return Math.abs(this.check.seconds - 30);
    } else if (this.check.minute > riderMinute) {
      return 30 + this.check.seconds + 60 * (this.check.minute - riderMinute - 1);
    } else {
      return 30 + (60 - this.check.seconds) + 60 * (riderMinute - this.check.minute - 1);
    }
  }
}
