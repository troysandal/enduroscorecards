// The score card's display text. One source for the Edit screen and the shared image
// (lib/share/scoreCardImage.ts), so the two can't disagree.
import { ScoreFormat, type Checkpoint } from '../models/timekeeper';
import type { Score } from './scoring/timekeeper.scoring';
import type { ScoreCard } from './scoring/timekeeper.scoring.base';
import type { TimeData } from '../models/sprint';

export const formatOptions: { label: string; value: ScoreFormat }[] = [
  { label: 'AMA National', value: ScoreFormat.AMA_National },
  { label: 'Brand X', value: ScoreFormat.NETRA_BrandX },
];

export function formatLabel(format: ScoreFormat): string {
  return formatOptions.find((option) => option.value === format)?.label ?? format;
}

// A dropped check counts nothing, so it reads 0 even with no time entered.
export function checkPointsText(check: Checkpoint, score: Score | undefined): number | '' {
  if (check.drop) {
    return 0;
  }
  return score && !score.invalid ? score.points : '';
}

export function checkEmergencyText(check: Checkpoint, score: Score | undefined): number | '' {
  if (check.drop) {
    return 0;
  }
  return score && !score.invalid ? score.emergencyPoints : '';
}

/** From the DQ row on, points aren't in the totals. A dropped check's 0 isn't struck. */
export function isStruck(afterDQ: boolean, drop: boolean): boolean {
  return afterDQ && !drop;
}

export function timeKeeperTotals(card: ScoreCard) {
  return {
    points: isNaN(card.points) ? '--' : String(card.points),
    emergencyPoints: isNaN(card.emergencyPoints) ? '---' : String(card.emergencyPoints),
    checks: String(card.scoredChecks),
    disqualified: card.disqualified ? 'YES' : 'NO',
  };
}

export function sprintTotals(score: TimeData) {
  const part = (value: number, unit: string) => ({
    value: isNaN(value) ? '--' : String(value).padStart(2, '0'),
    label: `${unit}${value !== 1 ? 's' : ''}`,
  });
  return {
    hour: part(score.hour, 'Hour'),
    minute: part(score.minute, 'Minute'),
    second: part(score.second, 'Second'),
  };
}
