/**
 * Time Keeping Enduro Scoring
 * 
 * Score Keeping logic for both time keeping enduro types.  Scoring is kept
 * generic for each enduro, specific format rules are in separate TS modules.
 * 
 * NOTE - Though the rules might say "not penalized for being early to a Start" we go
 * by what is written on the score card just like MotoTally.  Its up to the club
 * to write what they want on your score card.  If they write a minute earlier
 * than your due minute at a Start control (your row in AMA, the minute at the
 * previous check in Brand X), this scoring library will penalize you.
 * 
 * Spec for both formats: docs/rules/mototally-scoring.md
 * 
 * Scoring Formats Supported
 * - [AMA National Format](https://americanmotorcyclist.com/wp-content/uploads/2026/12/2027-AMA-Racing-Rulebook-compressed.pdf)
 * - [NETRA Brand X](docs/rules/netra-2023-timekeeper.md)
 */

import type { Checkpoint } from "../../models/timekeeper"
import { CheckpointTypes, TimeKeeperEnduro, ScoreFormat, riderMinuteNumber } from "../../models/timekeeper"
import * as AMA from "./timekeeper.scoring.ama"
import * as BrandX from "./timekeeper.scoring.brandx"
import { type ScoreContext, CheckScoring, type ScoreCard } from "./timekeeper.scoring.base"

export { type Score } from "./timekeeper.scoring.base"

/**
 * Scores a time keeping enduro of a given format.  Every checkpoint is scored 
 * to our best ability.  When a checkpoint has invalid minutes or seconds a 
 * score of 0 is still returned and `score.invalid=true`.  For dropped checks
 * a score is still produced but not included in the totals. Totals are computed
 * up to the last check before a DQ checkpoint.
 */
export class ScoreKeeper {
    private static checkToScoring(format: ScoreFormat, check: Checkpoint): CheckScoring {
        const modules: Record<ScoreFormat, typeof AMA | typeof BrandX>  = {
            [ScoreFormat.AMA_National]: AMA,
            [ScoreFormat.NETRA_BrandX]: BrandX
            };
        const factory = modules[format]
        if (!factory) {
                throw `Unknown enduro format ${format}`
        }
        type ScoringConstructor = new (check: Checkpoint) => CheckScoring;
        const scorers: Record<CheckpointTypes, ScoringConstructor> = {
            [CheckpointTypes.Start]: factory.StartScoring,
            [CheckpointTypes.Known]: factory.KnownScoring,
            [CheckpointTypes.Secret]: factory.SecretScoring,
            [CheckpointTypes.Emergency]: factory.EmergencyScoring,
            [CheckpointTypes.Finish]: factory.FinishScoring
        }
        const Scoring = scorers[check.type]
        if (!Scoring) {
            throw `Unknown checkpoint type ${check.type}`
        }
        return new Scoring(check)
    }
    
    static scoreEnduro(enduro: TimeKeeperEnduro): ScoreCard {
        const scoringChecks = enduro.checkpoints
            .map((check) => {
                return ScoreKeeper.checkToScoring(enduro.format, check)
            })
        
        // Score Each Checkpoint
        const riderMinute = riderMinuteNumber(enduro)
        const scoreContext: ScoreContext = {
            currentMinute: riderMinute,
            startingMinute: riderMinute
        }

        const checkScores = scoringChecks.map((scorer) => {
            const score = scorer.score(scoreContext)

            // A dropped check scores 0 but the rider's recorded arrival minute
            // still becomes the "riding number" for the next check (NETRA Rule
            // VII.B.3, Thrown Out Checks: "the rider's Arrival Number is fixed").
            // Only invalid (missing) times can't move the minute.
            if (!score.invalid) {
                scoreContext.currentMinute = scorer.check.minute
            }
            return score
        })

        // Compute Overall Totals - Skip DQ and later checks. Dropped are counted
        // as marked but are not included in the score.  
        // Invalid checks are excluded from totals but can still DQ the card.
        const dqIndex = checkScores.findIndex((check) => check.disqualified && !check.dropped)
        const dq = dqIndex !== -1
        const beforeDQ = dq ? checkScores.slice(0, dqIndex) : checkScores
        const scoredChecks = beforeDQ.filter((check) => !check.invalid)
        
        return {
            points:           scoredChecks.reduce((p, c) => (p + (c.dropped ? 0 : c.points)), 0),
            emergencyPoints:  scoredChecks.reduce((p, c) => (p + (c.dropped ? 0 : c.emergencyPoints)), 0),
            disqualified:     dq,
            dqIndex,
            checkScores,
            scoredChecks: scoredChecks.length
        }
    }
}
