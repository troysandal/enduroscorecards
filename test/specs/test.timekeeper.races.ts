// Every top-level fixture in test/fixtures/races is scored and compared with the
// official posted results. Races that don't match yet live in races/broken/ and
// are intentionally not picked up by this glob.
const modules = import.meta.glob('../fixtures/races/*.json', { eager: true, import: 'default' });
import { describe, expect, it } from 'vitest'
import { TimeKeeperEnduro, ScoreFormat } from '../../src/models/timekeeper'
import { ScoreKeeper } from '../../src/lib/scoring/timekeeper.scoring';
import { decodeRace, toCheckpoint, type RaceFormat, type TimeCard } from './raceFixture'

class AMAEnduro extends TimeKeeperEnduro {
    constructor(riderMinute: number) {
        super(riderMinute, ScoreFormat.AMA_National)
    }

    get score() {
        return ScoreKeeper.scoreEnduro(this)
    }
}

class BrandXEnduro extends TimeKeeperEnduro {
    constructor(riderMinute: number) {
        super(riderMinute, ScoreFormat.NETRA_BrandX)
    }

    get score() {
        return ScoreKeeper.scoreEnduro(this)
    }
}

function createEnduro(format: RaceFormat, timeCard: TimeCard) {
    if (format === "AMA") {
        return new AMAEnduro(timeCard.startMinute);
    }
    return new BrandXEnduro(timeCard.startMinute);
}

// A missed check (null time) appears before a later check that has a time.
function hasGap(timeCard: TimeCard): boolean {
    const firstMissed = timeCard.checkTimes.findIndex((t) => t.minute === null)
    return firstMissed !== -1 && timeCard.checkTimes.slice(firstMissed).some((t) => t.minute !== null)
}

const fileName = (path: string) => path.split('/').pop()!

describe('Test Against Known Races', () => {
    Object.entries(modules).forEach(([path, race]) => {
        const raceData = decodeRace(race, fileName(path))
        describe(`${fileName(path)}: ${raceData.race}`, () => {
            raceData.timeCards.forEach((timeCard, index: number) => {
                // Quarantined cards show up as skipped (with the reason) instead of failing.
                const run = timeCard.knownIssue ? it.skip : it
                run(`Time Card ${index + 1}${hasGap(timeCard) ? ' [gap]' : ''}${timeCard.knownIssue ? ` [quarantined: ${timeCard.knownIssue}]` : ''}`, () => {
                    expect(timeCard.checkTimes.length).to.equal(timeCard.checkScores.length)
                    const enduro = createEnduro(raceData.format, timeCard)

                    const checkTypes = timeCard.checkTypes ?? raceData.checkTypes
                    checkTypes.forEach((type, checkIx) => enduro.checkpoints.push(toCheckpoint(type, timeCard.checkTimes[checkIx]!)))
                    const score = enduro.score

                    for (let checkIx = 0; checkIx < checkTypes.length; checkIx++) {
                        const expected = timeCard.checkScores[checkIx]
                        const drop = timeCard.checkTimes[checkIx]!.drop
                        const dq: boolean = score.checkScores[checkIx]?.disqualified ?? false

                        // In the racing json files, dropped checks get a score of zero but we still
                        // compute the points and mark as dropped, so we have to skip to next check.
                        if (drop) {
                            expect.soft(expected!.points, `Check #${checkIx}`).to.eq(0)
                            expect.soft(score.checkScores[checkIx]?.dropped, `Check #${checkIx} dropped`).to.eq(drop)
                            continue;
                        }

                        // SOT puts a blank score for the check that DQs even though they have
                        // a time. After that, even if checks have raw data, there may or may not
                        // be a score, so we exit the test here.
                        if (dq) {
                            break;
                        }

                        expect.soft(score.checkScores[checkIx]?.points, `Check #${checkIx} points`).to.equal(expected!.points)
                        expect.soft(score.checkScores[checkIx]?.emergencyPoints, `Check #${checkIx} emergencyPoints`).to.equal(expected!.emergencyPoints)
                    }

                    // Soft so a failing card reports every wrong total, not just the first
                    expect.soft(score.points, 'points').to.equal(timeCard.points)
                    expect.soft(score.emergencyPoints, 'emergencyPoints').to.equal(timeCard.epoints)
                    expect.soft(score.disqualified, 'disqualified').to.equal(Boolean(timeCard.disqualified))
                    if (timeCard.scoredChecks !== undefined) {
                        expect.soft(score.scoredChecks, 'scoredChecks').to.equal(timeCard.scoredChecks)
                    }
                })
            })
        })
    })
})
