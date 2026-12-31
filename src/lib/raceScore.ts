import { toSprint, type Race, type SprintRace, type TimeKeeperRace } from '../models/race';
import { ScoreKeeper } from './scoring/timekeeper.scoring';
import { scoreString } from './SprintUtil';

/** A race's score as shown on its Home card. */
export type ScoreSummary = {
  text: string;
  /** The two numbers in a time keeper's `text`, so each can have its own color. */
  timeKeeper?: { points: number; emergencyPoints: number };
  /** Screen-reader wording for `text`. */
  label: string;
  empty: boolean;
  disqualified: boolean;
};

export function scoreSummary(race: Race): ScoreSummary {
  switch (race.raceType) {
    case 'time_keeper':
      return timeKeeperSummary(race);
    case 'sprint':
      return sprintSummary(race);
    default: {
      const unknown: never = race;
      throw new Error(`Unknown race type ${JSON.stringify(unknown)}`);
    }
  }
}

function noScore(text: string): ScoreSummary {
  return { text, label: 'No score yet', empty: true, disqualified: false };
}
// @todo - this is a mess, it was based on weird assumptions like an empty
// race is not disualified (1 Known, 200 min late). It also can't tell when a
// race has no score because scoring returns 0 (we'll fix that in the same PR as this)
function timeKeeperSummary(race: TimeKeeperRace): ScoreSummary {
  const { points, emergencyPoints, disqualified, scoredChecks } = ScoreKeeper.scoreEnduro(
    race.timeCard,
  );
  const spoken = `${plural(points, 'point')}, ${plural(emergencyPoints, 'emergency point')}`;
  let label = '';
  if (scoredChecks === 0) {
    label = `No score yet${disqualified ? ' Disqualified' : ''}`;
  } else if (disqualified) {
    label = `Disqualified, ${spoken}`;
  } else {
    label = `Score ${spoken}`;
  }
  const result: ScoreSummary = {
    text: scoredChecks === 0 ? '--(---)' : `${points}(${emergencyPoints})`,
    label,
    empty: scoredChecks === 0 && !disqualified,
    disqualified,
  };
  if (scoredChecks !== 0) {
    result.timeKeeper = { points, emergencyPoints };
  }
  return result;
}

function sprintSummary(race: SprintRace): ScoreSummary {
  const seconds = toSprint(race.timeCard).score;
  if (isNaN(seconds)) {
    return noScore('--:--:--');
  }
  const spoken = [
    plural(Math.floor(seconds / 3600), 'hour'),
    plural(Math.floor((seconds % 3600) / 60), 'minute'),
    plural(seconds % 60, 'second'),
  ].join(' ');
  return {
    text: scoreString(seconds),
    label: `Total time ${spoken}`,
    empty: false,
    disqualified: false,
  };
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
