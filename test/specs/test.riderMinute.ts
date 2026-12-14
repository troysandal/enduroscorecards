import { describe, it, expect } from 'vitest'
import { ScoreKeeper } from '../../src/lib/scoring/timekeeper.scoring'
import {
    isValidRiderMinute, normalizeRiderMinute, riderMinuteNumber,
    ScoreFormat, Secret, TimeKeeperEnduro,
} from '../../src/models/timekeeper'

describe('rider minute', () => {
    it.each([
        ['1', '1', 1],
        ['1B', '1B', 1],
        ['1b', '1B', 1],
        [' 12 c ', '12C', 12],
        ['999Z', '999Z', 999],
    ])('accepts "%s"', (text, normalized, minute) => {
        expect(normalizeRiderMinute(text)).toBe(normalized)
        expect(isValidRiderMinute(text)).toBe(true)
        expect(riderMinuteNumber({ riderMinute: text })).toBe(minute)
    })

    it.each(['', '0', '0A', 'B', 'B5', '1BB', '1234', '-1', '1.5'])('rejects "%s"', (text) => {
        expect(isValidRiderMinute(text)).toBe(false)
        expect(riderMinuteNumber({ riderMinute: text })).toBeNaN()
    })

    it('is stored as normalized text, from a number or a string', () => {
        expect(new TimeKeeperEnduro(5).riderMinute).toBe('5')
        expect(new TimeKeeperEnduro('5 b').riderMinute).toBe('5B')
        expect(new TimeKeeperEnduro(NaN).riderMinute).toBe('')
    })

    it.each([ScoreFormat.AMA_National, ScoreFormat.NETRA_BrandX])('%s scores the same with or without a row letter', (format) => {
        const score = (riderMinute: string) => {
            const enduro = new TimeKeeperEnduro(riderMinute, format)
            enduro.checkpoints.push(new Secret(5), new Secret(1))
            return ScoreKeeper.scoreEnduro(enduro)
        }
        expect(score('3B')).toEqual(score('3'))
        expect(score('3B').points).toBeGreaterThan(0)
    })
})
