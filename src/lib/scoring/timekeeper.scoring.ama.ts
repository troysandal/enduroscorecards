/**
 * AMA Specific Scoring
 * 
 * Contains the scoring rules for AMA Time Keeping Enduros. Does not mix in other
 * format scoring to avoid cross contamination.
 * 
 * NOTE - Though the rules might say "not penalized for being early to a Start" we go
 * by what is written on the score card just like MotoTally.  Its up to the club
 * to write what they want on your score card.  If they write a minute earlier
 * than your own at a Start control, this scoring library will penalize you.
 * 
 * Rules: AMA 2027 §2.5 A-E
 * [AMA National Format](https://americanmotorcyclist.com/wp-content/uploads/2026/12/2027-AMA-Racing-Rulebook-compressed.pdf)
 * [ECEA Rules](https://ecea.org/ecea/enduro-time-keeping/)
 */

import type { Checkpoint } from "../../models/timekeeper"
import { CheckScoring, type ScoreContext, type Score } from "./timekeeper.scoring.base"

abstract class CheckScoringAMA extends CheckScoring {
    constructor(check: Checkpoint) {
        super(check)
    }

    disqualified(context: ScoreContext): boolean {
        const tooEarly = (context.startingMinute - this.check.minute) > 15
        const tooLate = (this.check.minute - context.startingMinute) > 60
        return tooEarly || tooLate
    }
}

/**
 * Timed Control 
 * 
 * Base class for all timed controls that penalizes for early and late.
 */
abstract class TimedScoring extends CheckScoringAMA {
    constructor(check: Checkpoint) {
        super(check)
    }

    scoreImpl(context: ScoreContext): Score {
        return { 
            points: this.points(context.startingMinute),
            emergencyPoints: this.emergencyPoints(context.startingMinute),
            dropped: this.check.drop,
            disqualified: this.disqualified(context),
            invalid: false
        }
    }

    points(riderMinute: number): number {
        let score = 0

        if (this.check.minute >= riderMinute) {
            score = this.check.minute - riderMinute
        } else {
            score = 5 * (riderMinute - this.check.minute) - 3
        }
        return score
    }

    emergencyPoints(riderMinute: number) : number {
        return 0
    }
}


/**
 * Start Control 
 * 
 * A known starting checkpoint for an enduro or a section of an enduro. 
 * Marked by a yellow flag with letters ST in black.  Riders’ times are 
 * recorded.  No penalty points are accrued for arriving early, but points are 
 * awarded for crossing the line early and arriving late.  Riders leave a start 
 * control on the minute corresponding to their number.
*/
export class StartScoring extends TimedScoring {
    constructor(check: Checkpoint) {
        super(check)
    }
}

/**
 * Secret Check
 * 
 * An unknown checkpoint location on the course.  Marked by a half red, half
 * white flag with the letters S in black.  Riders are penalized for being 
 * early (2pts 1st minute, 5pts/min after) or late (1pt/min).
*/
export class SecretScoring extends TimedScoring {
    constructor(check: Checkpoint) {
        super(check)
    }
}

/**
 * Known Control
 *
 * A known checkpoint on the enduro course, usually at a gas stop, or at the 
 * finish.  Marked by a yellow flag with the letter K in black.
 * 
 * AMA 2027 2.5 / E.4
 * At a known control, a rider will be penalized one point for every minute 
 * they are late in arriving. A rider leaving a known control before their 
 * scheduled departure time will be penalized two points for each minute they 
 * are early. There is no penalty for arriving early at a known control, 
 * unless a rider is more than 15 minutes early.
 * 
 * MotoTally Rules
 * Leaving early, it uses the 2pt/5pt rule like Secrets vs what the AMA rule
 * above says - 2pt/min.  We assume MotoTally is correct.
 */
export class KnownScoring extends TimedScoring {
    constructor(check: Checkpoint) {
        super(check)
    }
}

/**
 * Finish Control
 *
 * A Known at the end of an AMA Enduro. Arriving up to 15 minutes early is free;
 * more than 15 minutes early still ends the card.
 * This is an optional checkpoint and should only appear as the last one
 * if used.
 * 
 * AMA 2027 2.5 / D.16
 * The finish point must be a known control, and if the scheduled rest stop or
 * gas stop is also a checkpoint, it too must be a known control. Final scoring
 * may be a secret check prior to the finish. Under this option, an organizer
 * may also have an observed check at the finish point. However, these 
 * conditions must be explained on the route sheet.
 * 
 * AMA 2027 2.5 / E.4
 * At a known control, a rider will be penalized one point for every minute 
 * they are late in arriving. A rider leaving a known control before their 
 * scheduled departure time will be penalized two points for each minute they 
 * are early. There is no penalty for arriving early at a known control, 
 * unless a rider is more than 15 minutes early.
 * 
 * MotoTally Rules
 * Has a dedicated Finish Control checkpoint to handle this Known.
 */
export class FinishScoring extends CheckScoringAMA {
    constructor(check: Checkpoint) {
        super(check)
    }

    scoreImpl(context: ScoreContext): Score {
        return { 
            points: this.points(context.startingMinute),
            emergencyPoints: 0,
            dropped: this.check.drop,
            disqualified: this.disqualified(context),
            invalid: false
        }
    }

    points(riderMinute: number): number {
        let score = 0

        if (this.check.minute >= riderMinute) {
            // Only late points is 1pt/min
            score = this.check.minute - riderMinute
        } 
        return score
    }
}

/**
 * Emergency Check
 * 
 * An unknown checkpoint location on the course. Riders’ times are recorded to
 * the second.  Optimum time to arrive is 30 seconds into the riders’ minute.  
 * For example, if you are riding on minute 5, you want to arrive at the 
 * checkpoint at 5 minutes 30 seconds.  Penalty seconds are calculated from 
 * the 30-second mark of your assigned minute.  If you are on minute 5 and 
 * arrive at 7:09 you receive 99 penalty seconds.  If you arrive at 5:25, you 
 * receive 5 penalty seconds.  Early and late minutes are also accumulated.  
 * The seconds are used to break ties between riders with the same number of 
 * accumulated points at the end of the day.  Emergency checks are marked by 
 * a half green, half white flag with a black letter E.  All AMA enduros have 
 * at least 2 emergency checks.
*/
export class EmergencyScoring extends TimedScoring {
    constructor(check: Checkpoint) {
        super(check)
    }

    emergencyPoints(riderMinute: number): number {
        if (this.check.minute === riderMinute) {
            return Math.abs(this.check.seconds - 30)
        } else if (this.check.minute > riderMinute) {
            return 30 + this.check.seconds + 60 * (this.check.minute - riderMinute - 1)
        } else {
            return 30 + (60 - this.check.seconds) + 60 * (riderMinute - this.check.minute - 1)
        }
    }
}
