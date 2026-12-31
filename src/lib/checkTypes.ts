// The time keeper check types as people see them: flag, name, and the order a tap goes through them.
// Kept in one place so everything that shows them agrees.
import { CheckpointTypes } from '../models/timekeeper';
import start from '../assets/start.png';
import known from '../assets/known.png';
import secret from '../assets/secret.png';
import emergency from '../assets/emergency.png';
import finish from '../assets/finish.png';

export const CHECK_FLAGS: Record<CheckpointTypes, string> = {
  [CheckpointTypes.Start]: start,
  [CheckpointTypes.Known]: known,
  [CheckpointTypes.Secret]: secret,
  [CheckpointTypes.Emergency]: emergency,
  [CheckpointTypes.Finish]: finish,
};

export const CHECK_NAMES: Record<CheckpointTypes, string> = {
  [CheckpointTypes.Start]: 'Start',
  [CheckpointTypes.Known]: 'Known',
  [CheckpointTypes.Secret]: 'Secret',
  [CheckpointTypes.Emergency]: 'Emergency',
  [CheckpointTypes.Finish]: 'Finish',
};

/** Tapping a flag moves to the next type. New rows start on the first, Secret. */
export const CHECK_ORDER: readonly CheckpointTypes[] = [
  CheckpointTypes.Secret,
  CheckpointTypes.Emergency,
  CheckpointTypes.Known,
  CheckpointTypes.Finish,
  CheckpointTypes.Start,
];

export function nextCheckType(type: CheckpointTypes): CheckpointTypes {
  return CHECK_ORDER[(CHECK_ORDER.indexOf(type) + 1) % CHECK_ORDER.length]!;
}
