import { describe, expect, it } from 'vitest'
import { TimeKeeperEnduro, Start, Secret, Known, Emergency, CheckpointTypes, ScoreFormat } from '../../src/models/timekeeper'
import { ScoreKeeper } from "../../src/lib/scoring/timekeeper.scoring"

class BrandXEnduro extends TimeKeeperEnduro {
    constructor(riderMinute: number) {
        super(riderMinute, ScoreFormat.NETRA_BrandX)
    }

    get score() {
        return ScoreKeeper.scoreEnduro(this)
    }
    
    get points(): number {
        return this.score.points
    }

    get emergencyPoints(): number {
        return this.score.emergencyPoints
    }

    get disqualified(): boolean {
        return this.score.disqualified
    }    
}

describe('BrandX Time Keeper Enduros', async () => {
    it('supports changing rider minute', () => {
        const enduro: BrandXEnduro = new BrandXEnduro(3)

        enduro.checkpoints.push(new Secret(10))
        expect(enduro.points).to.equal(7)
        
        enduro.checkpoints.push(new Emergency(10, 19))
        expect(enduro.points).to.equal(7)
        expect(enduro.emergencyPoints).to.equal(11)

        enduro.checkpoints.push(new Secret(11))
        expect(enduro.points).to.equal(8)
        expect(enduro.disqualified).to.be.false
    })

    it('Handles Empty Enduros', () => {
        const enduro: BrandXEnduro = new BrandXEnduro(17)
        expect(enduro.points).to.equal(0)
        expect(enduro.emergencyPoints).to.equal(0)
    })

    it('Detects invalid scores', () => {
        const enduro = new BrandXEnduro(17)
        enduro.checkpoints.push(new Secret(NaN))
        enduro.checkpoints.push(new Emergency(17, NaN))
        const score = enduro.score
        expect(score.points).to.equal(0)
        expect(score.checkScores[0]?.invalid).to.be.true
        expect(score.checkScores[1]?.invalid).to.be.true
    })

    it('Blank check minute disqualifies and stops scoring', () => {
        const enduro = new BrandXEnduro(17)
        enduro.checkpoints.push(new Secret(NaN))
        enduro.checkpoints.push(new Secret(18, true))
        enduro.checkpoints.push(new Secret(7))
        
        const score = enduro.score
        expect(score.disqualified).to.be.true
        expect(score.points).to.equal(0)
        expect(score.checkScores[0]?.invalid).to.be.true
        expect(score.checkScores[1]?.dropped).to.be.true
        expect(score.scoredChecks).to.equal(0)
    })

    it('Throws on unknown checkpoint type or format', () => {
        const enduro = new BrandXEnduro(17)
        enduro.checkpoints = [{ type: 'bogus' } as any]
        expect(() => enduro.score).to.throw()

        const badFormat = new BrandXEnduro(17)
        badFormat.format = 'X' as any
        badFormat.checkpoints = [new Secret(17)]
        expect(() => badFormat.score).to.throw()
    })

    it("can drop a checkpoint", () => {
        const enduro = new BrandXEnduro(17)
        enduro.checkpoints = [
            new Secret(16),
            new Secret(17)
        ]
        expect(enduro.checkpoints.length).to.equal(2)
        expect(enduro.points).to.equal(3)

        enduro.checkpoints[0]!.drop = true

        const score = enduro.score
        // The dropped check (16) scores nothing but still sets the rider's minute to 16
        // (B.3 Thrown Out Checks), so the next check at 17 is 1 minute late.
        expect(score.points).to.equal(1)
        expect(score.checkScores.length).to.equal(2)
        expect(score.scoredChecks).to.equal(2)
        expect(score.disqualified).to.be.false

        enduro.checkpoints = [ new Secret(11) ]
        expect(enduro.disqualified).to.be.true
        enduro.checkpoints[0]!.drop = true
        expect(enduro.disqualified).to.be.false
    })

    describe('Dropped checks and the rider minute (B.3 Thrown Out Checks)', () => {
        it('a dropped check with a time still resets the rider minute', () => {
            // 2025 King Philip: dropped E at 15, next S also at 15 scores 0
            const enduro = new BrandXEnduro(10)
            enduro.checkpoints = [
                new Emergency(15, 0, true),
                new Secret(15)
            ]
            const score = enduro.score
            expect(score.checkScores[0]!.dropped).to.be.true
            expect(score.checkScores[1]!.points).to.equal(0)
            expect(score.points).to.equal(0)
            expect(score.scoredChecks).to.equal(2)
            expect(score.disqualified).to.be.false
        })

        it('a dropped check at the previous time leaves the rider minute alone', () => {
            // How the fixtures store a check with no recorded time: the previous check's time
            const enduro = new BrandXEnduro(10)
            enduro.checkpoints = [
                new Secret(12),
                new Secret(12, true),
                new Secret(13)
            ]
            const score = enduro.score
            expect(score.checkScores.map((c) => (c.dropped ? 0 : c.points))).to.deep.equal([2, 0, 1])
            expect(score.points).to.equal(3)
            expect(score.scoredChecks).to.equal(3)
        })

        it('a dropped check with no time is not counted and does not move the minute', () => {
            const enduro = new BrandXEnduro(10)
            enduro.checkpoints = [
                new Secret(12),
                new Secret(NaN, true),
                new Secret(13)
            ]
            const score = enduro.score
            expect(score.checkScores[2]!.points).to.equal(1)
            expect(score.points).to.equal(3)
            expect(score.disqualified).to.be.false
        })
    })

    describe('Start Controls', () => {
        it('Has correct type', () => {
            expect(new Start(0).type).to.equal(CheckpointTypes.Start)
        })

        it("Zero'ing", () => {
            const enduro: BrandXEnduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Start(17),
                new Start(17)
            ]
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it('Computes Late Points @ 1pt/min', () => {
            const enduro: BrandXEnduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Start(20),
                new Start(18)
            ]
            expect(enduro.points).to.equal(10)
            expect(enduro.emergencyPoints).to.equal(0)
            expect(enduro.score.checkScores[1]?.points).to.equal(7)
        })

        it('Disqualifies if >5 minutes early, >60 late', () => {
            const enduro: BrandXEnduro = new BrandXEnduro(17)
            enduro.checkpoints = [ new Start(11) ]
            expect(enduro.disqualified).to.be.true
            enduro.checkpoints = [ new Start(78) ]
            expect(enduro.disqualified).to.be.true
        })
    
        it('Computes Early Points', () => {
            const enduro: BrandXEnduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Start(16),
                new Start(15)
            ]
            expect(enduro.points).to.equal(4)
            expect(enduro.emergencyPoints).to.equal(0)

            enduro.checkpoints = [ new Start(1) ]
            expect(enduro.points).to.equal(0)
            expect(enduro.disqualified).to.be.true
        })

        it('Does not count when dropped', () => {
            const enduro: BrandXEnduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Start(18),
            ]
            expect(enduro.points).to.equal(1)
            expect(enduro.emergencyPoints).to.equal(0)
            enduro.checkpoints[0]!.drop = true
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })
    })

    describe('Known Controls', () => {
        it('Has correct type', () => {
            expect(new Known(0).type).to.equal(CheckpointTypes.Known)
        })

        it("Zero'ing", () => {
            const enduro: BrandXEnduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Known(17),
                new Known(17)
            ]
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it("B.4 - Can enter between start and current minute", () => {
            const enduro: BrandXEnduro = new BrandXEnduro(3)

            // Start with a penalty of 7 points
            enduro.checkpoints.push(new Secret(10))

            // Come in right on last minute
            enduro.checkpoints.push(new Known(10))
            expect(enduro.score.points).to.equal(7)

            // Come in at Starting Time
            enduro.checkpoints.push(new Known(3))
            expect(enduro.score.points).to.equal(7)
        })

        it("B.4 - Can enter between start and current minute bug", () => {
            const enduro: BrandXEnduro = new BrandXEnduro(18)

            enduro.checkpoints.push(new Emergency(17, 56))
            expect(enduro.score.points).to.equal(2)
            enduro.checkpoints.push(new Known(18))
            expect(enduro.score.points).to.equal(2)
        })

        it('Computes Late Points @ 1pt/min', () => {
            const enduro: BrandXEnduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Known(20),
                new Known(18)
            ]
            expect(enduro.points).to.equal(3)
            expect(enduro.emergencyPoints).to.equal(0)
        })
    
        it('Computes Early Points', () => {
            // Early points count from the START minute (5d - 3), not from the riding minute.
            // Was 4 (2 + 2, measured from the riding minute); now 2 + 7.
            const enduro: BrandXEnduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Known(16),
                new Known(15)
            ]
            expect(enduro.points).to.equal(2 + 7)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it("Penalize if before start minute", () => {
            const enduro: BrandXEnduro = new BrandXEnduro(9)
            enduro.checkpoints.push(new Secret(10))
            expect(enduro.score.points).to.equal(1)

            // Come in early - before start minute. One minute early = 2 points,
            // counted from the start minute (was 7, counted from the riding minute 10).
            enduro.checkpoints.push(new Known(8))
            expect(enduro.score.points).to.equal(1 + 2)
        })

        it("Penalize if after last minute (like a secret)", () => {
            const enduro: BrandXEnduro = new BrandXEnduro(9)
            enduro.checkpoints.push(new Secret(10))
            expect(enduro.score.points).to.equal(1)

            enduro.checkpoints.push(new Known(11))
            expect(enduro.score.points).to.equal(1 + 1)
        })

        // NOT in the NETRA rules (VII.C.2 suspends early arrivals only at Secret
        // and Emergency checks), but moto-tally ends the card at a Known more than
        // 5 minutes before the start minute: 5 of 5 cards 2023-2025, none counter.
        // Was: 'Does NOT disqualify when early by more than 5 minutes'.
        describe('Known more than 5 minutes before the start minute (moto-tally behaviour)', () => {
            const known = (start: number, ...minutes: number[]) => {
                const enduro: BrandXEnduro = new BrandXEnduro(start)
                enduro.checkpoints = minutes.map(m => new Known(m))
                return enduro
            }

            it('does not disqualify at 5 minutes early or less', () => {
                expect(known(30, 25).disqualified).to.be.false
                expect(known(30, 29).disqualified).to.be.false
            })

            it('disqualifies at 6 minutes early', () => {
                expect(known(30, 24).disqualified).to.be.true
            })

            // Real cards: Noble Woods 2025 #68 (start 32, K at 25), King Philip 2024 Short #65 (start 20, K at 12),
            // King Philip 2023 #68 (start 37, K at 22), Short #64 (33, 4) and #87 (45, 5)
            it.each([[32, 25], [20, 12], [37, 22], [33, 4], [45, 5]])('disqualifies start %i, Known at %i', (start, minute) => {
                expect(known(start, minute).disqualified).to.be.true
            })

            it('is measured from the start minute, not the riding minute', () => {
                // King Philip 2024 Short #9: start 23, riding minute 47, Known at 22 is 1 early (2 points) and no DQ
                const enduro: BrandXEnduro = new BrandXEnduro(23)
                enduro.checkpoints = [new Secret(47), new Known(22)]
                expect(enduro.disqualified).to.be.false
                expect(enduro.score.checkScores[1]!.points).to.equal(2)
            })
        })

        describe('Known early points count from the start minute (5d - 3)', () => {
            const early = (start: number, ridingMinute: number, minute: number) => {
                const enduro: BrandXEnduro = new BrandXEnduro(start)
                enduro.checkpoints = [new Secret(ridingMinute), new Known(minute)]
                return enduro.score.checkScores[1]!.points
            }

            // Real cards: Noble Woods 2025 #55 (start 29, riding 38, K 27: 7);
            // Rocktoberfast 2023 Short #41 (start 8, riding 37, K 4: 17); King Philip 2024 Short #9 (23, 47, 22: 2)
            it.each([[29, 38, 27, 7], [8, 37, 4, 17], [23, 47, 22, 2], [30, 30, 29, 2], [30, 30, 25, 22]])(
                'start %i riding %i Known %i -> %i', (start, riding, minute, expected) => {
                    expect(early(start, riding, minute)).to.equal(expected)
                })

            it('is free between the start minute and the riding minute', () => {
                expect(early(30, 45, 30)).to.equal(0)
                expect(early(30, 45, 40)).to.equal(0)
                expect(early(30, 45, 45)).to.equal(0)
            })

            it('costs 1 per minute after the riding minute', () => {
                expect(early(30, 45, 47)).to.equal(2)
            })

            // Tom Noble 2017 #50: start 11, a check moved the riding minute down to 9.
            // The free window still begins at the start minute: K at 9 is 2 early (7), K at 16 is 5 late (5)
            it('keeps the window at the start minute when the riding minute is below it', () => {
                expect(early(11, 9, 9)).to.equal(7)
                expect(early(11, 9, 16)).to.equal(5)
                expect(early(11, 9, 11)).to.equal(0)
            })
        })

        it('Rule VII A.7 - DQ at > 1 hour late from starting minute', () => {
            // First checkpoint changes the current minute to verify that the 
            // starting minute is used and not current.
            const enduro: BrandXEnduro = new BrandXEnduro(30)
            enduro.checkpoints = [ new Secret(40), new Known(90) ]
            expect(enduro.disqualified).to.be.false
            enduro.checkpoints = [ new Secret(40), new Known(91) ]
            expect(enduro.disqualified).to.be.true
        })

        it('Does not count when dropped', () => {
            const enduro: BrandXEnduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Known(18)
            ]
            expect(enduro.points).to.equal(1)
            expect(enduro.emergencyPoints).to.equal(0)
            enduro.checkpoints[0]!.drop = true
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })
    })

    describe('Secret Controls', () => {
        it('Has correct type', () => {
            expect(new Secret(0).type).to.equal(CheckpointTypes.Secret)
        })

        it("Zero'ing", () => {
            const enduro: BrandXEnduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Secret(17),
                new Secret(17)
            ]
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it('Computes Late Points @ 1pt/min', () => {
            const enduro: BrandXEnduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Secret(20),
                new Secret(18)
            ]
            expect(enduro.points).to.equal(10)
            expect(enduro.emergencyPoints).to.equal(0)
        })
    
        it('Computes Early Points', () => {
            const enduro: BrandXEnduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Secret(16),  // 2 points
                new Secret(15)   // 2 points
            ]
            expect(enduro.points).to.equal(4)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it('Does not count when dropped', () => {
            const enduro: BrandXEnduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Secret(18)
            ]
            expect(enduro.points).to.equal(1)
            expect(enduro.emergencyPoints).to.equal(0)
            enduro.checkpoints[0]!.drop = true
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it('Rule VII B.2 - DQ at > 5 min early', () => {
            // First checkpoint moves us back to test that current minute
            // is used instead of starting.
            const enduro: BrandXEnduro = new BrandXEnduro(30)
            enduro.checkpoints = [ new Secret(25), new Secret(24) ]
            expect(enduro.disqualified).to.be.false

            enduro.checkpoints = [ new Secret(25), new Secret(19) ]
            expect(enduro.disqualified).to.be.true
        })

        it('Rule VII A.7 - DQ at > 1 hour late from starting minute', () => {
            // First checkpoint changes the current minute to verify that the 
            // starting minute is used and not current.
            const enduro: BrandXEnduro = new BrandXEnduro(30)
            enduro.checkpoints = [ new Secret(40), new Secret(90) ]
            expect(enduro.disqualified).to.be.false

            enduro.checkpoints = [ new Secret(40), new Secret(91) ]
            expect(enduro.disqualified).to.be.true
        })
    })

    describe('Emergency Controls', () => {
        it('Has correct type', () => {
            expect(new Emergency(0, 0).type).to.equal(CheckpointTypes.Emergency)
        })

        it('Supports Rider Minutes > 59', () => {
            const enduro: BrandXEnduro = new BrandXEnduro(60)
            const check = new Emergency(60, 30)
            enduro.checkpoints.push(check)
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it("Zero'ing", () => {
            const enduro: BrandXEnduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Emergency(17, 30),
                new Emergency(17, 30)
            ]
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it('Computes Late Points @ 1pt/min', () => {
            let enduro: BrandXEnduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Emergency(18, 23)
            ]
            expect(enduro.points).to.equal(1)
            expect(enduro.emergencyPoints).to.equal(53)

            enduro = new BrandXEnduro(5)
            enduro.checkpoints = [
                new Emergency(7, 9)
            ]
            expect(enduro.points).to.equal(2)
            expect(enduro.emergencyPoints).to.equal(99)

            enduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Emergency(18, 0)
            ]
            expect(enduro.points).to.equal(1)
            expect(enduro.emergencyPoints).to.equal(30)
        })
    
        it('Computes Early Points', () => {
            let enduro: BrandXEnduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Emergency(16, 30)
            ]
            expect(enduro.points).to.equal(2)
            expect(enduro.emergencyPoints).to.equal(60)

            enduro = new BrandXEnduro(5)
            enduro.checkpoints = [
                new Emergency(5, 25)
            ]
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(5)

            enduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Emergency(15, 10)
            ]
            expect(enduro.points).to.equal(7)
            expect(enduro.emergencyPoints).to.equal(140)
        })
        
        it('Rule VII B.2 - DQ at > 5 min early', () => {
            // First checkpoint moves us back to test that current minute
            // is used instead of starting.
            const enduro: BrandXEnduro = new BrandXEnduro(30)
            enduro.checkpoints = [ new Secret(25), new Emergency(24, 0) ]
            expect(enduro.disqualified).to.be.false

            enduro.checkpoints = [ new Secret(25), new Emergency(19, 0) ]
            expect(enduro.disqualified).to.be.true
        })

        it('Rule VII A.7 - DQ at > 1 hour late from starting minute', () => {
            // First checkpoint changes the current minute to verify that the 
            // starting minute is used and not current.
            const enduro: BrandXEnduro = new BrandXEnduro(30)
            enduro.checkpoints = [ new Emergency(40, 0), new Emergency(90, 0) ]
            expect(enduro.disqualified).to.be.false

            enduro.checkpoints = [ new Emergency(40, 0), new Emergency(91, 0) ]
            expect(enduro.disqualified).to.be.true
        })

        it('Does not count when dropped', () => {
            const enduro: BrandXEnduro = new BrandXEnduro(17)
            enduro.checkpoints = [
                new Emergency(16, 30)
            ]
            expect(enduro.points).to.equal(2)
            expect(enduro.emergencyPoints).to.equal(60)

            enduro.checkpoints[0]!.drop = true
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })
    })
})