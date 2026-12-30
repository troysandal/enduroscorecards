// Decoder for the compact race fixture format (test/fixtures/races/*.json), one card per line:
//
//   "checkTypes": "SEKB"                    one letter per check (race level, and per card when it differs):
//                                           S Secret, E Emergency, K Known, F Finish, B start (decoded as 'ST')
//   "t": "17 22:08 x17 -"                   per check: m or m:ss, x prefix = dropped, - = no time posted
//                                           (an Emergency must be m:ss)
//   "s": "0 5/278 0 0"                      per check: points or points/emergencyPoints
//
// A copy of this decoder (and the encoder) lives in the scraper repo, src/fixture.ts.
// Anything not understood throws, including the old object-per-check format.

import { Emergency, Finish, Known, Secret, Start, type Checkpoint } from '../../src/models/timekeeper'

export type CheckType = 'S' | 'E' | 'ST' | 'K' | 'F'
// A null minute/seconds is a check the rider has no time for (missed check).
export type CheckTime = { minute: number | null; seconds: number | null; drop: boolean }
export type CheckScore = { points: number; emergencyPoints: number }
export type RaceFormat = 'AMA' | 'BrandX'

export type TimeCard = {
    startMinute: number
    points: number
    epoints: number
    // Official "Max Chk" - number of checks counted before a DQ (dropped included)
    scoredChecks?: number
    disqualified?: boolean
    // Only present when this card's check types differ from the race's (e.g. an E the
    // site posted without seconds is scored as a Secret for that rider).
    checkTypes?: CheckType[]
    // Card can't be verified from the published results; the reason it is skipped.
    knownIssue?: string
    checkTimes: CheckTime[]
    checkScores: CheckScore[]
}

export type RaceSchema = {
    race: string
    format: RaceFormat
    checkTypes: CheckType[]
    timeCards: TimeCard[]
}

const LETTER: Record<string, CheckType> = { S: 'S', E: 'E', K: 'K', F: 'F', B: 'ST' }

function types(letters: unknown, where: string): CheckType[] {
    if (typeof letters !== 'string') {
        throw new Error(`${where}: checkTypes must be a string like "SEK" (old format?)`)
    }
    return [...letters].map((c) => {
        const t = LETTER[c]
        if (!t) { throw new Error(`${where}: unknown check type ${c}`) }
        return t
    })
}

function time(tok: string, type: CheckType | undefined, where: string): CheckTime {
    const drop = tok.startsWith('x')
    const body = drop ? tok.slice(1) : tok
    if (body === '-') { return { minute: null, seconds: null, drop } }
    const m = body.match(/^(-?\d+)(?::(\d{2,}))?$/)
    if (!m) { throw new Error(`${where}: bad time token "${tok}"`) }
    // A bare minute would silently become :00 and score emergency points nobody recorded
    if (type === 'E' && m[2] === undefined) {
        throw new Error(`${where}: Emergency time "${tok}" needs seconds`)
    }
    return { minute: Number(m[1]), seconds: m[2] === undefined ? 0 : Number(m[2]), drop }
}

function score(tok: string, where: string): CheckScore {
    const m = tok.match(/^(-?\d+)(?:\/(-?\d+))?$/)
    if (!m) { throw new Error(`${where}: bad score token "${tok}"`) }
    return { points: Number(m[1]), emergencyPoints: m[2] === undefined ? 0 : Number(m[2]) }
}

export function decodeRace(raw: any, file: string): RaceSchema {
    if (raw.format !== 'AMA' && raw.format !== 'BrandX') {
        throw new Error(`${file}: unknown format ${raw.format}`)
    }
    const checkTypes = types(raw.checkTypes, file)
    const timeCards = raw.timeCards.map((c: any, ix: number): TimeCard => {
        const where = `${file} card ${ix + 1}`
        if (typeof c.t !== 'string' || typeof c.s !== 'string') {
            throw new Error(`${where}: t and s must be strings (old format?)`)
        }
        const own = c.checkTypes === undefined ? undefined : types(c.checkTypes, where)
        const cardTypes = own ?? checkTypes
        const checkTimes = c.t.split(' ').map((t: string, i: number) => time(t, cardTypes[i], where))
        const checkScores = c.s.split(' ').map((s: string) => score(s, where))
        const n = cardTypes.length
        if (checkTimes.length !== n || checkScores.length !== n) {
            throw new Error(`${where}: expected ${n} checks`)
        }
        const { t: _t, s: _s, checkTypes: _c, ...rest } = c
        return { ...rest, ...(own ? { checkTypes: own } : {}), checkTimes, checkScores }
    })
    return { race: raw.race, format: raw.format, checkTypes, timeCards }
}

export function toCheckpoint(type: CheckType, { minute, seconds, drop }: CheckTime): Checkpoint {
    // null (no time posted) must become NaN, never 0
    const m = minute ?? NaN
    switch (type) {
        case 'K':
            return new Known(m, drop)
        case 'F':
            return new Finish(m, drop)
        case 'S':
            return new Secret(m, drop)
        case 'E':
            return new Emergency(m, seconds ?? NaN, drop)
        case 'ST':
            return new Start(m, drop)
        default: {
            const unknown: never = type
            throw new Error(`Unknown checkpoint type: ${unknown}`)
        }
    }
}
