/**
 * Example races added on first launch, transcribed from real score cards.
 */
import { Capacitor } from '@capacitor/core';
import { Filesystem } from '@capacitor/filesystem';
import { PHOTO_DIRECTORY, scanFolder } from '../lib/photos';
import { newRaceId, type Race, type SprintEnduroData } from '../models/race';
import {
  Emergency,
  Known,
  ScoreFormat,
  Secret,
  Start,
  TimeKeeperEnduro,
  type Checkpoint,
} from '../models/timekeeper';
import amaCard from '../assets/examples/ama.jpg?url';
import brandXCard from '../assets/examples/brandx.jpg?url';
import sprintCard from '../assets/examples/sprint.jpg?url';

const SPRINT_NAME = 'Example Sprint';
const AMA_NAME = 'Example AMA';
const BRANDX_NAME = 'Example BrandX';

const CARDS: Record<string, string> = {
  [SPRINT_NAME]: sprintCard,
  [AMA_NAME]: amaCard,
  [BRANDX_NAME]: brandXCard,
};

// [enter, exit] as written on the card: [hour, minute, second]
type CardTime = [number, number, number];
// One line per test, like the card
// oxfmt-ignore
const SPRINT_TESTS: [CardTime, CardTime][] = [
  [[9, 41, 0], [9, 59, 13]],
  [[10, 9, 0], [10, 37, 26]],
  [[11, 1, 0], [11, 45, 39]],
  [[12, 5, 0], [12, 19, 57]],
  [[12, 47, 0], [1, 9, 46]],
  [[1, 43, 0], [2, 3, 31]],
  [[2, 37, 0], [2, 51, 55]],
];

const time = ([hour, minute, second]: CardTime) => ({ hour, minute, second });

function sprintCardData(): SprintEnduroData {
  return {
    riderMinute: '32C',
    tests: SPRINT_TESTS.map(([enter, exit]) => ({ enter: time(enter), exit: time(exit) })),
  };
}

function timeKeeperCard(
  riderMinute: string,
  format: ScoreFormat,
  checkpoints: Checkpoint[],
): TimeKeeperEnduro {
  const enduro = new TimeKeeperEnduro(riderMinute, format);
  enduro.checkpoints = checkpoints;
  return enduro;
}

const amaCardData = () =>
  timeKeeperCard('13C', ScoreFormat.AMA_National, [
    new Start(13),
    new Secret(14),
    new Emergency(16, 23),
    new Secret(12),
    new Secret(14),
    new Secret(18),
    new Emergency(21, 41),
    new Secret(17),
    new Known(29),
  ]);

const brandXCardData = () =>
  timeKeeperCard('3A', ScoreFormat.NETRA_BrandX, [
    new Known(3),
    new Emergency(10, 19),
    new Secret(10),
    new Secret(18),
    new Secret(18),
    new Secret(22),
    new Secret(24),
    new Known(4),
    new Secret(10),
    new Secret(12),
    new Known(6),
    new Emergency(10, 41),
    new Known(11),
    new Secret(19),
  ]);

export function exampleRaces(): Race[] {
  const createdAt = new Date();
  return [
    {
      id: newRaceId(),
      raceType: 'sprint',
      name: SPRINT_NAME,
      createdAt,
      raceDate: '2026-10-11',
      timeCard: sprintCardData(),
    },
    {
      id: newRaceId(),
      raceType: 'time_keeper',
      name: AMA_NAME,
      createdAt,
      raceDate: '2025-05-15',
      timeCard: amaCardData(),
    },
    {
      id: newRaceId(),
      raceType: 'time_keeper',
      name: BRANDX_NAME,
      createdAt,
      raceDate: '2024-08-16',
      timeCard: brandXCardData(),
    },
  ];
}

async function toBase64(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url}: ${response.status}`);
  }
  let binary = '';
  for (const byte of new Uint8Array(await response.arrayBuffer())) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

/** Native only: stores each example's card photo where a photo taken by the user would go. */
export async function attachExamplePhotos(races: Race[]): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }
  for (const race of races) {
    const card = CARDS[race.name];
    if (!card) {
      continue;
    }
    const path = `${scanFolder(race.id)}/scoreCard-example.jpeg`;
    try {
      await Filesystem.writeFile({
        path,
        directory: PHOTO_DIRECTORY,
        data: await toBase64(card),
        recursive: true,
      });
      race.imagePath = path;
    } catch (e) {
      console.warn('could not attach the example photo', e);
    }
  }
}
