/**
 * Time Keeper Scoring - Common
 * 
 * All common types, interfaces and classes for scoring time keepers.
 */

import type { Checkpoint } from "../../models/timekeeper"

export type Score = {
    points: number
    emergencyPoints: number
    dropped: boolean
    disqualified: boolean
    invalid: boolean
}

export type ScoreCard = {
    points: number
    emergencyPoints: number
    disqualified: boolean
    // Index of the first non-dropped check that DQs the card (-1 => no DQ)
    dqIndex: number
    checkScores: Score[]
    scoredChecks: number
}

export interface ScoreContext {
    // Rider start row - stays fixed when scoring
    startingMinute: number

    // Initiallized to rider start row at first check, then changes to the
    // minute of the last check with a valid time (dropped checks included,
    // they score 0 but still fix the rider's arrival minute). This
    // allows for Brand X scoring where the minute changes when you are 
    // early or late.
    currentMinute: number
}

// Shared by all formats - do not mix in format-specific scoring
export abstract class CheckScoring {
    check: Checkpoint

    constructor(check: Checkpoint) {
        this.check = check
    }

    // Handles invalid minute/time which must still return a score
    readonly score = (context: ScoreContext): Score => {
        let score: Score = { 
            points: 0, 
            emergencyPoints: 0, 
            dropped: this.check.drop, 
            disqualified: false, 
            invalid: false
        }

        if (isNaN(this.check.minute) || isNaN(this.check.seconds) ||
            isNaN(context.currentMinute) || isNaN(context.startingMinute)) {
            score.invalid = true
            // A check with no time entered can't be verified, so it DQs.
            // A missing rider minute is just an unfinished card, not a DQ.
            score.disqualified = isNaN(this.check.minute) || isNaN(this.check.seconds)
        }
        else {
            score = this.scoreImpl(context)
        }
        return score
    }

    abstract scoreImpl(context: ScoreContext): Score
}
