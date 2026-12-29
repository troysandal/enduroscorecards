import { describe, expect, it } from 'vitest'
import { TimeKeeperEnduro, Secret, Start, Known, Emergency, Finish, CheckpointTypes, ScoreFormat } from '../../src/models/timekeeper'
import { ScoreKeeper } from "../../src/lib/scoring/timekeeper.scoring"

class TimeKeeperEnduroTest extends TimeKeeperEnduro {
    constructor(riderMinute: number) {
        super(riderMinute, ScoreFormat.AMA_National)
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

describe('AMA Time Keeper Enduro', () => {
    it('Handles Empty Enduros', () => {
        const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
        expect(enduro.points).to.equal(0)
        expect(enduro.emergencyPoints).to.equal(0)
    })

    it('Handles No Rider #', () => {
        const enduro = new TimeKeeperEnduroTest(NaN)
        enduro.checkpoints.push(new Secret(2))
        enduro.checkpoints.push(new Secret(1))
        const score = enduro.score
        expect(score.points).to.equal(0)
        expect(score.emergencyPoints).to.equal(0)
        expect(score.disqualified).to.be.false
        expect(score.scoredChecks).to.equal(0)
        expect(score.checkScores[0]?.invalid).to.be.true
        expect(score.checkScores[1]?.invalid).to.be.true
    })

    it('Detects invalid scores', () => {
        const enduro = new TimeKeeperEnduroTest(17)
        enduro.checkpoints.push(new Secret(NaN))
        enduro.checkpoints.push(new Emergency(17, NaN))
        const score = enduro.score
        expect(score.points).to.equal(0)
        expect(score.checkScores[0]?.invalid).to.be.true
        expect(score.checkScores[1]?.invalid).to.be.true
    })

    it('Blank check minute disqualifies and stops scoring', () => {
        const enduro = new TimeKeeperEnduroTest(17)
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

    it('Blank check minute after a good check keeps earlier points', () => {
        const enduro = new TimeKeeperEnduroTest(17)
        enduro.checkpoints.push(new Secret(7))
        enduro.checkpoints.push(new Secret(NaN))
        const score = enduro.score
        expect(score.disqualified).to.be.true
        expect(score.scoredChecks).to.equal(1)
        expect(score.points).to.equal(47)
    })

    it('Dropped blank check does not disqualify', () => {
        const enduro = new TimeKeeperEnduroTest(17)
        enduro.checkpoints.push(new Secret(NaN, true))
        expect(enduro.score.disqualified).to.be.false
    })

    it('Throws on unknown checkpoint type or format', () => {
        const enduro = new TimeKeeperEnduroTest(17)
        enduro.checkpoints = [{ type: 'bogus' } as any]
        expect(() => enduro.score).to.throw()

        const badFormat = new TimeKeeperEnduroTest(17)
        badFormat.format = 'X' as any
        badFormat.checkpoints = [new Secret(17)]
        expect(() => badFormat.score).to.throw()
    })

    it('Handles Full Enduros', () => {
        const enduro = new TimeKeeperEnduroTest(17)
        enduro.checkpoints = [
            new Secret(16),
            new Secret(17),
            new Emergency(17, 30),
            new Secret(17),
            new Secret(17),
            new Secret(17),
            new Emergency(18, 23),
            new Secret(17),
            new Secret(17),
            new Emergency(26, 3),
            new Secret(17),
            new Emergency(21, 40),
            new Known(17)
        ]
        expect(enduro.checkpoints.length).to.equal(13)
        expect(enduro.points).to.equal(16)
        expect(enduro.emergencyPoints).to.equal(816)
        expect(enduro.disqualified).to.be.false
    })

    it("can drop a checkpoint", () => {
        const enduro = new TimeKeeperEnduroTest(17)
        enduro.checkpoints = [
            new Secret(16),
            new Secret(17)
        ]
        expect(enduro.checkpoints.length).to.equal(2)
        expect(enduro.points).to.equal(2)

        enduro.checkpoints[0]!.drop = true

        const score = enduro.score
        expect(score.points).to.equal(0)
        expect(score.checkScores.length).to.equal(2)
        expect(score.scoredChecks).to.equal(2)
        expect(score.disqualified).to.be.false
    })

    it("a dropped check's time never changes later scores (always from the start minute)", () => {
        const enduro = new TimeKeeperEnduroTest(17)
        enduro.checkpoints = [
            new Secret(25, true),
            new Secret(18)
        ]
        expect(enduro.score.checkScores.map((c) => (c.dropped ? 0 : c.points))).to.deep.equal([0, 1])
        expect(enduro.points).to.equal(1)
    })

    it("does not disqualify dropped DQs", () => {
        const enduro = new TimeKeeperEnduroTest(17)
        enduro.checkpoints = [
            new Known(200)
        ]
        expect(enduro.points).to.equal(0)
        expect(enduro.disqualified).to.be.true

        enduro.checkpoints[0]!.drop = true
        expect(enduro.points).to.equal(0)
        expect(enduro.disqualified).to.be.false
        expect(enduro.score.scoredChecks).to.eq(1)
    })

    it("counts dropped checks", () => {
        const enduro = new TimeKeeperEnduroTest(17)
        enduro.checkpoints = [
            new Secret(18),
            new Secret(20, true),
            new Secret(17)
        ]
        expect(enduro.points).to.equal(1)
        expect(enduro.score.scoredChecks).to.eq(3)
    })

    describe('Start Controls', () => {
        it('Has correct type', () => {
            expect(new Start(0).type).to.equal(CheckpointTypes.Start)
        })

        it("Zero'ing", () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Start(17),
                new Start(17)
            ]
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it('Computes Late Points @ 1pt/min', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Start(20),
                new Start(18)
            ]
            expect(enduro.points).to.equal(4)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it('Disqualifies when early by more than 15 minutes', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [ new Start(2) ]
            expect(enduro.disqualified).to.be.false
            enduro.checkpoints = [ new Start(1) ]
            expect(enduro.disqualified).to.be.true
        })

        it('Disqualifies when late by more than 60 minutes', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [ new Start(77) ]
            expect(enduro.disqualified).to.be.false
            enduro.checkpoints = [ new Start(78) ]
            expect(enduro.disqualified).to.be.true
        })
    
        it('Computes Early Points', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Start(16),
                new Start(15)
            ]
            expect(enduro.points).to.equal(9)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it('Does not count when dropped', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Start(18),  // 1 point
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
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Known(17),
                new Known(17)
            ]
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it('Computes Late Points @ 1pt/min', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Known(20),
                new Known(18)
            ]
            expect(enduro.points).to.equal(4)
            expect(enduro.emergencyPoints).to.equal(0)
        })
    
        it('Computes Early Points', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Known(16),
                new Known(15)
            ]
            expect(enduro.points).to.equal(2 + (2 + 5))
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it ('Disqualifies when early by more than 15 minutes', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(30)
            enduro.checkpoints = [ new Known(15) ]
            expect(enduro.points).to.equal(72)
            expect(enduro.disqualified).to.be.false
            expect(enduro.emergencyPoints).to.equal(0)

            enduro.checkpoints = [ new Known(14) ]
            expect(enduro.points).to.equal(0)
            expect(enduro.disqualified).to.be.true
            expect(enduro.emergencyPoints).to.equal(0)

            enduro.checkpoints = [ new Secret(30), new Known(14), new Secret(30) ]
            expect(enduro.disqualified).to.be.true
            expect(enduro.score.checkScores[1]?.disqualified).to.be.true

            enduro.checkpoints[1]!.drop = true
            expect(enduro.disqualified).to.be.false
        })

        it('Disqualifies when late by more than 60 minutes', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [ new Known(77) ]
            expect(enduro.disqualified).to.be.false
            enduro.checkpoints = [ new Known(78) ]
            expect(enduro.disqualified).to.be.true
        })

        it('Does not count when dropped', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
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
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Secret(17),
                new Secret(17)
            ]
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it('Computes Late Points @ 1pt/min', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Secret(20),
                new Secret(18)
            ]
            expect(enduro.points).to.equal(4)
            expect(enduro.emergencyPoints).to.equal(0)
        })
    
        it('Computes Early Points', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Secret(16),  // 2 points
                new Secret(15)   // 2 + 5 == 7 points
            ]
            expect(enduro.points).to.equal(9)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it('Does not count when dropped', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Secret(18)
            ]
            expect(enduro.points).to.equal(1)
            expect(enduro.emergencyPoints).to.equal(0)
            enduro.checkpoints[0]!.drop = true
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })
        
        it('Disqualifies when early by more than 15 minutes', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [ new Secret(2) ]
            expect(enduro.disqualified).to.be.false
            enduro.checkpoints = [ new Secret(1) ]
            expect(enduro.disqualified).to.be.true
        })

        it('Disqualifies when late by more than 60 minutes', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [ new Secret(77) ]
            expect(enduro.disqualified).to.be.false
            enduro.checkpoints = [ new Secret(78) ]
            expect(enduro.disqualified).to.be.true
        })
    })

    describe('Emergency Controls', () => {
        it('Has correct type', () => {
            expect(new Emergency(0, 0).type).to.equal(CheckpointTypes.Emergency)
        })

        it('Supports Rider Minutes > 59', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(60)
            const check = new Emergency(60, 30)
            enduro.checkpoints.push(check)
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it("Zero'ing", () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Emergency(17, 30),
                new Emergency(17, 30)
            ]
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it('Computes Late Points @ 1pt/min', () => {
            let enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Emergency(18, 23)
            ]
            expect(enduro.points).to.equal(1)
            expect(enduro.emergencyPoints).to.equal(53)

            enduro = new TimeKeeperEnduroTest(5)
            enduro.checkpoints = [
                new Emergency(7, 9)
            ]
            expect(enduro.points).to.equal(2)
            expect(enduro.emergencyPoints).to.equal(99)

            enduro = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Emergency(18, 0)
            ]
            expect(enduro.points).to.equal(1)
            expect(enduro.emergencyPoints).to.equal(30)
        })
    
        it('Computes Early Points', () => {
            let enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Emergency(16, 30)
            ]
            expect(enduro.points).to.equal(2)
            expect(enduro.emergencyPoints).to.equal(60)

            enduro = new TimeKeeperEnduroTest(5)
            enduro.checkpoints = [
                new Emergency(5, 25)
            ]
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(5)

            enduro = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Emergency(15, 10)
            ]
            expect(enduro.points).to.equal(7)
            expect(enduro.emergencyPoints).to.equal(140)
        })

        it('Does not count when dropped', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Emergency(16, 30)
            ]
            expect(enduro.points).to.equal(2)
            expect(enduro.emergencyPoints).to.equal(60)

            enduro.checkpoints[0]!.drop = true
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })
        
        it('Disqualifies when early by more than 15 minutes', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [ new Emergency(2, 30) ]
            expect(enduro.disqualified).to.be.false
            enduro.checkpoints = [ new Emergency(1, 30) ]
            expect(enduro.disqualified).to.be.true
        })

        it('Disqualifies when late by more than 60 minutes', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [ new Emergency(77, 30) ]
            expect(enduro.disqualified).to.be.false
            enduro.checkpoints = [ new Emergency(78, 30) ]
            expect(enduro.disqualified).to.be.true
        })
    })

    describe('Finish Controls', () => {
        it('Has correct type', () => {
            expect(new Finish(0).type).to.equal(CheckpointTypes.Finish)
        })

        it("Zero'ing", () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Finish(17),
                new Finish(17)
            ]
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it('Computes Late Points @ 1pt/min', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Finish(20),
                new Finish(18)
            ]
            expect(enduro.points).to.equal(4)
            expect(enduro.emergencyPoints).to.equal(0)
        })
    
        it('No Early Points', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(30)
            enduro.checkpoints = [
                new Finish(15),
            ]
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })

        it ('Disqualifies when early by more than 15 minutes', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(30)
            enduro.checkpoints = [ new Finish(15) ]
            expect(enduro.points).to.equal(0)
            expect(enduro.disqualified).to.be.false
            expect(enduro.emergencyPoints).to.equal(0)

            enduro.checkpoints = [ new Finish(14) ]
            expect(enduro.points).to.equal(0)
            expect(enduro.disqualified).to.be.true
            expect(enduro.emergencyPoints).to.equal(0)

            enduro.checkpoints = [ new Secret(30), new Finish(14), new Secret(30) ]
            expect(enduro.disqualified).to.be.true
            expect(enduro.score.checkScores[1]?.disqualified).to.be.true

            enduro.checkpoints[1]!.drop = true
            expect(enduro.disqualified).to.be.false
        })

        it('Disqualifies when late by more than 60 minutes', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [ new Finish(77) ]
            expect(enduro.disqualified).to.be.false
            enduro.checkpoints = [ new Finish(78) ]
            expect(enduro.disqualified).to.be.true
        })

        it('Does not count when dropped', () => {
            const enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [
                new Finish(18)
            ]
            expect(enduro.points).to.equal(1)
            expect(enduro.emergencyPoints).to.equal(0)
            enduro.checkpoints[0]!.drop = true
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(0)
        })
    })

    describe('dqIndex', () => {
        it('is -1 when not disqualified', () => {
            const enduro = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [ new Secret(17), new Secret(18) ]
            expect(enduro.score.dqIndex).to.equal(-1)
        })

        it('is the first check that disqualifies', () => {
            const enduro = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [ new Secret(17), new Secret(18), new Known(1), new Known(1) ]
            expect(enduro.score.dqIndex).to.equal(2)
        })

        it('skips a dropped DQ check', () => {
            const enduro = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [ new Secret(17), new Known(1, true), new Secret(18), new Known(1) ]
            expect(enduro.score.dqIndex).to.equal(3)
        })

        it('counts a check with a blank minute', () => {
            const enduro = new TimeKeeperEnduroTest(17)
            enduro.checkpoints = [ new Secret(17), new Secret(NaN), new Secret(18) ]
            expect(enduro.score.dqIndex).to.equal(1)
        })
    })

    describe('bug regressions', () => {
        it('returned negative emergency points', () => {
            let enduro: TimeKeeperEnduroTest = new TimeKeeperEnduroTest(10)
            enduro.checkpoints.push(new Emergency(10, 31))
            expect(enduro.points).to.equal(0)
            expect(enduro.emergencyPoints).to.equal(1)
        })
    })
})