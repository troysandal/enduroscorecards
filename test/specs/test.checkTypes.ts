import { describe, expect, it } from 'vitest';
import { CHECK_ORDER, nextCheckType } from '../../src/lib/checkTypes';
import { CheckpointTypes } from '../../src/models/timekeeper';

describe('check types', () => {
  it('goes through every type once, from Secret and back to it', () => {
    expect([...CHECK_ORDER].sort()).toEqual(Object.values(CheckpointTypes).sort());
    const { Secret, Emergency, Known, Finish, Start } = CheckpointTypes;
    expect(CHECK_ORDER).toEqual([Secret, Emergency, Known, Finish, Start]);
    expect(CHECK_ORDER.map(nextCheckType)).toEqual([Emergency, Known, Finish, Start, Secret]);
  });
});
