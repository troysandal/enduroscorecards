/**
 * timekeeper.ts - Time Keeping Enduro Data Model
 * 
 * Contains the data structures to represent a time keeping enduro race.  Races
 * contain a collection of checkpoint times from which a score is computed.
 * 
 * WARNING - These classes are used to store data in the database.  If you change
 * the structure you need to add migration.
 */


/******************************* Checkpoints *******************************/

export enum CheckpointTypes {
    Start = "start",
    Known = "known",
    Secret = "secret",
    Emergency = "emergency",
    Finish = "finish"
}

export interface Checkpoint {
    type: CheckpointTypes
    minute: number
    seconds: number
    drop: boolean
}

class CheckpointBase implements Checkpoint {
    type = CheckpointTypes.Start
    minute = 1
    seconds = 0
    drop = false

    constructor(type: CheckpointTypes, minute: number, seconds: number = 0, drop:boolean = false) {
        this.type = type
        this.minute = minute
        this.seconds = seconds
        this.drop = drop
    }
}

export class Start extends CheckpointBase {
    constructor(minute: number, drop: boolean = false) {
        super(CheckpointTypes.Start, minute, 0, drop)
    }
}

export class Known extends CheckpointBase {
    constructor(minute: number, drop: boolean = false) {
        super(CheckpointTypes.Known, minute, 0, drop)
    }
}

export class Secret extends CheckpointBase {
    constructor(minute: number, drop: boolean = false) {
        super(CheckpointTypes.Secret, minute, 0, drop)
    }
}

export class Emergency extends CheckpointBase {
    constructor(minute: number, seconds: number, drop: boolean = false) {
        if (!Number.isNaN(seconds) && !(seconds >= 0 && seconds <= 59)) {
            throw new RangeError(`Emergency seconds must be 0-59, got ${seconds}`)
        }
        super(CheckpointTypes.Emergency, minute, seconds, drop)
    }
}

export class Finish extends CheckpointBase {
    constructor(minute: number, drop: boolean = false) {
        super(CheckpointTypes.Finish, minute, 0, drop)
    }
}


/******************************** EnduroRace *******************************/

export enum ScoreFormat {
    AMA_National = "AMA",
    NETRA_BrandX = "BrandX"
}

/**
 * The rider minute as printed on a score card: the minute, often followed by
 * the rider's row letter ("1B").  The letter doesn't affect scoring.
 */
export function normalizeRiderMinute(text: string): string {
    return text.replace(/\s/g, '').toUpperCase()
}

/** The minute part of a rider minute, NaN if the text isn't a valid one. */
export function riderMinuteNumber(card: { riderMinute: string }): number {
    const match = /^(\d{1,3})[A-Z]?$/.exec(normalizeRiderMinute(String(card.riderMinute)))
    const minute = match ? parseInt(match[1]!) : NaN
    return minute >= 1 ? minute : NaN
}

export function isValidRiderMinute(text: string): boolean {
    return !Number.isNaN(riderMinuteNumber({ riderMinute: text }))
}

/**
 * Encapsulates an time keeper enduro score card, computing the points
 * emergency points, disqualified, etc.
 */
export class TimeKeeperEnduro {
    riderMinute: string = '1A'
    checkpoints: Array<Checkpoint> = []
    format: ScoreFormat = ScoreFormat.AMA_National

    constructor(riderMinute: string | number, format: ScoreFormat = ScoreFormat.AMA_National) {
        // NaN is how a number says "blank".
        this.riderMinute = Number.isNaN(riderMinute) ? '' : normalizeRiderMinute(String(riderMinute))
        this.format = format
    }
}

export function areEqual(l: TimeKeeperEnduro, r: TimeKeeperEnduro): boolean {
    function equalNumber(a: number, b: number): boolean {
        return (isNaN(a) && isNaN(b)) || (a === b)
    }
    function equalCheckpoint(c1: Checkpoint, c2: Checkpoint): boolean {
        return c1.type === c2.type &&
               equalNumber(c1.minute, c2.minute) &&
               equalNumber(c1.seconds, c2.seconds) &&
               c1.drop === c2.drop
    }
    return l.riderMinute === r.riderMinute &&
           l.format === r.format &&
           l.checkpoints.length === r.checkpoints.length &&
           l.checkpoints.every((c, i) => equalCheckpoint(c, r.checkpoints[i]!))
}
