const modules = import.meta.glob('../fixtures/races/*.json', { eager: true });
const allRaces = Object.values(modules).map((mod: any) => mod.default);
import { describe, expect, it } from 'vitest'
import { TimeKeeperEnduro, Secret, Known, Emergency, ScoreFormat } from '../../src/models/timekeeper'
import { ScoreKeeper } from '../../src/lib/scoring/timekeeper.scoring';

type CheckType = "S" | "E" | "ST" | "K";
type CheckTime = { minute: number; seconds: number; drop: boolean };
type CheckScore = { points: number; emergencyPoints: number };

type TimeCard = {
  startMinute: number;
  points: number;
  epoints: number;
  disqualified?: boolean;
  checkTimes: CheckTime[];
  checkScores: CheckScore[];
};

type RaceSchema = {
  race: string;
  source: string;
  format: string;
  checkTypes: CheckType[];
  timeCards: TimeCard[];
};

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

function createEnduro(format: string, timeCard: TimeCard) {
    expect(["AMA", "BrandX"], `Unknown format ${format}`).to.contain(format)
    if (format === "AMA") {
        return new AMAEnduro(timeCard.startMinute);
    }
    return new BrandXEnduro(timeCard.startMinute);
}

describe('Test Against Known Races', async () => {
    allRaces.forEach((raceData: RaceSchema) => {
        describe(`${raceData.race}`, () => {
            expect(raceData.timeCards[0]!.checkTimes.length).to.equal(raceData.checkTypes.length)

            raceData.timeCards.forEach((timeCard, index: number) => {
                it(`Time Card ${index + 1}`, () => {
                    expect(timeCard.checkTimes.length).to.equal(timeCard.checkScores.length)
                    const enduro = createEnduro(raceData.format, timeCard)

                    for (let checkIx = 0; checkIx < raceData.checkTypes.length; checkIx++) {
                        const { minute, seconds, drop } = timeCard.checkTimes[checkIx]!

                        switch (raceData.checkTypes[checkIx]) {
                            case "K":
                                enduro.checkpoints.push(new Known(minute, drop))
                                break
                            case "S":
                                enduro.checkpoints.push(new Secret(minute, drop))
                                break
                            case "E":
                                enduro.checkpoints.push(new Emergency(minute, seconds, drop))
                                break
                            default:
                                throw new Error(`Unknown checkpoint type: ${raceData.checkTypes[checkIx]}`)
                        }
                    }
                    const score = enduro.score

                    for (let checkIx = 0; checkIx < raceData.checkTypes.length; checkIx++) {
                        const expected = timeCard.checkScores[checkIx]
                        const drop = timeCard.checkTimes[checkIx]!.drop
                        const dq: boolean = score.checkScores[checkIx]?.disqualified ?? false

                        // In the racing json files, dropped checks get a score of zero but we still
                        // compute the points and mark as dropped, so we have to skip to next check.
                        if (drop) {
                            expect(expected!.points, `Check #${checkIx}`).to.eq(0)
                            expect(score.checkScores[checkIx]?.dropped).to.eq(drop)
                            continue;
                        }

                        // SOT puts a blank score for the check that DQs even though they have 
                        // a time. After that, even if checks have raw data, there may or may not
                        // be a score, so we exit the test here.
                        if (dq) {
                            break;
                        }

                        expect(score.checkScores[checkIx]?.points, `Check #${checkIx}`).to.equal(expected!.points)
                        expect(score.checkScores[checkIx]?.emergencyPoints).to.equal(expected!.emergencyPoints)
                    }

                    expect(score.points).to.equal(timeCard.points)
                    expect(score.emergencyPoints).to.equal(timeCard.epoints)
                    expect(score.disqualified).to.equal(Boolean(timeCard.disqualified))
                })
            })
        })
    })
})