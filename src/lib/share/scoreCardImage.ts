// Draws a score card as a PNG for sharing: title band, every row, totals. See DESIGN.md "Sharing".
//
// Canvas, not a capture of the page: every size here is a fixed px, so the image is the same at any
// OS text size (iOS root font size, Android WebView text zoom) and on any screen.
import { toSprint, type Race, type SprintRace, type TimeKeeperRace } from '../../models/race';
import { SprintTest } from '../../models/sprint';
import { CheckpointTypes, isValidRiderMinute, normalizeRiderMinute } from '../../models/timekeeper';
import { ScoreKeeper } from '../scoring/timekeeper.scoring';
import { scoreString } from '../SprintUtil';
import {
  checkEmergencyText,
  checkPointsText,
  formatLabel,
  isStruck,
  sprintTotals,
  timeKeeperTotals,
} from '../scoreCardText';
import { CHECK_FLAGS } from '../checkTypes';

/** The layout's width in CSS px: a small phone. */
const WIDTH = 375;
/** Image pixels per CSS px. */
const SCALE = 3;
/** iOS can't make a canvas with more pixels than this. A very long card is drawn at a lower scale. */
const MAX_PIXELS = 16_000_000;
const PAD = 16;

// The light theme, always. Keep in step with the light tokens in src/app.css: the canvas can't read
// them while the device is in dark mode.
const LIGHT = {
  background: '#F6F5F2',
  card: '#FFFFFF',
  foreground: '#141413',
  muted: '#EEECEA',
  mutedForeground: '#6B6A67',
  border: '#DEDCD8',
  primary: '#C84B00',
  destructive: '#DC2626',
  destructiveTint: 'rgba(220, 38, 38, 0.15)',
  emergency: '#008236', // Tailwind green-700
  dqYes: '#E7000B', // Tailwind red-600
  dqNo: '#00A63E', // Tailwind green-600
  timeKeeper: '#0A6ED4',
  sprint: '#167C3A',
};

// Only the bundled fonts: a system font would differ from phone to phone.
const sans = (weight: number, size: number) => `${weight} ${size}px Inter`;
const mono = (weight: number, size: number) => `${weight} ${size}px "JetBrains Mono"`;

type Ctx = CanvasRenderingContext2D;
/** A part of the card: its height, and how to draw it with its top at `y`. */
type Block = { height: number; draw: (ctx: Ctx, y: number) => void };

function text(
  ctx: Ctx,
  value: string,
  x: number,
  y: number,
  font: string,
  color: string = LIGHT.foreground,
  align: CanvasTextAlign = 'center',
) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function hairline(ctx: Ctx, y: number, color: string = LIGHT.border, thickness = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(0, y - thickness, WIDTH, thickness);
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Word-wraps to at most `maxLines`, breaking long words and ending a cut-off name with an ellipsis. */
function wrap(ctx: Ctx, value: string, maxWidth: number, maxLines: number): string[] {
  const fits = (line: string) => ctx.measureText(line).width <= maxWidth;
  const lines: string[] = [];
  let rest = value.trim();
  while (rest && lines.length < maxLines) {
    const chars = Array.from(rest);
    let count = chars.length;
    while (count > 1 && !fits(chars.slice(0, count).join(''))) {
      count--;
    }
    let line = chars.slice(0, count).join('');
    // Break at the last space, unless the cut already falls on one.
    if (count < chars.length && chars[count] !== ' ') {
      const space = line.lastIndexOf(' ');
      if (space > 0) {
        line = line.slice(0, space);
      }
    }
    rest = rest.slice(line.length).trim();
    lines.push(line.trim());
  }
  if (rest) {
    let last = Array.from(lines.pop()!);
    while (last.length > 1 && !fits(last.join('') + '…')) {
      last = last.slice(0, -1);
    }
    lines.push(last.join('').trim() + '…');
  }
  return lines;
}

function raceDateText(raceDate: string): string {
  const [year, month, day] = raceDate.split('-').map(Number);
  return new Date(year!, month! - 1, day!).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function titleBand(ctx: Ctx, race: Race): Block {
  const sprint = race.raceType === 'sprint';
  const badge = sprint ? 'SPRINT' : 'TIME KEEPER';
  const color = sprint ? LIGHT.sprint : LIGHT.timeKeeper;
  const badgeFont = mono(500, 10);
  ctx.font = badgeFont;
  const badgeWidth = Math.ceil(ctx.measureText(badge).width) + 20;

  const nameFont = sans(700, 22);
  ctx.font = nameFont;
  const name = wrap(ctx, race.name.trim() || 'Untitled race', WIDTH - PAD * 2 - badgeWidth - 12, 2);

  const chips: string[] = [];
  const minute = race.timeCard.riderMinute.trim();
  if (minute) {
    chips.push(`Rider ${isValidRiderMinute(minute) ? normalizeRiderMinute(minute) : minute}`);
  }
  if (race.raceType === 'time_keeper') {
    chips.push(formatLabel(race.timeCard.format));
  }

  const height = PAD + name.length * 28 + (race.raceDate ? 22 : 0) + (chips.length ? 36 : 0) + PAD;

  return {
    height,
    draw(ctx, y) {
      const left = WIDTH - PAD - badgeWidth;
      roundRect(ctx, left, y + PAD + 4, badgeWidth, 20, 10);
      ctx.globalAlpha = 0.05;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.stroke();
      text(ctx, badge, left + badgeWidth / 2, y + PAD + 14.5, badgeFont, color);

      let top = y + PAD;
      for (const line of name) {
        text(ctx, line, PAD, top + 14, nameFont, LIGHT.foreground, 'left');
        top += 28;
      }
      if (race.raceDate) {
        text(
          ctx,
          raceDateText(race.raceDate),
          PAD,
          top + 12,
          sans(400, 14),
          LIGHT.mutedForeground,
          'left',
        );
        top += 22;
      }
      let x = PAD;
      for (const chip of chips) {
        const font = sans(500, 13);
        ctx.font = font;
        const width = Math.ceil(ctx.measureText(chip).width) + 24;
        roundRect(ctx, x, top + 10, width, 26, 13);
        ctx.fillStyle = LIGHT.muted;
        ctx.fill();
        text(ctx, chip, x + width / 2, top + 23.5, font);
        x += width + 8;
      }
      hairline(ctx, y + height);
    },
  };
}

// Type, #, Min, Sec, Pts, E-Pts, Drop: the Edit table's columns, spread over the card.
const COLUMNS = [52, 36, 58, 58, 56, 60, 55];
const centers = COLUMNS.map(
  (width, i) => COLUMNS.slice(0, i).reduce((sum, w) => sum + w, 0) + width / 2,
);
const HEADINGS = ['Type', '#', 'Min', 'Sec', 'Pts', 'E-Pts', 'Drop'];
const HEADER_HEIGHT = 30;
const ROW_HEIGHT = 44;

const numberText = (value: number) => (isNaN(value) ? '' : String(value));

function checkbox(ctx: Ctx, cx: number, cy: number, checked: boolean) {
  roundRect(ctx, cx - 9, cy - 9, 18, 18, 4);
  ctx.fillStyle = checked ? LIGHT.primary : LIGHT.card;
  ctx.fill();
  ctx.strokeStyle = checked ? LIGHT.primary : LIGHT.mutedForeground;
  ctx.lineWidth = 1.25;
  ctx.stroke();
  if (!checked) {
    return;
  }
  ctx.beginPath();
  ctx.moveTo(cx - 5, cy);
  ctx.lineTo(cx - 1.5, cy + 3.5);
  ctx.lineTo(cx + 5, cy - 4);
  ctx.strokeStyle = LIGHT.card;
  ctx.lineWidth = 2.25;
  ctx.stroke();
}

/** The "DQ" label under the disqualifying check's number. The white border sets it off the tint. */
function dqPill(ctx: Ctx, cx: number, cy: number) {
  roundRect(ctx, cx - 12, cy - 8.5, 24, 17, 8.5);
  ctx.fillStyle = LIGHT.destructive;
  ctx.fill();
  ctx.strokeStyle = LIGHT.card;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, 'DQ', cx, cy + 0.5, mono(700, 12), LIGHT.card);
}

/** Points, struck through from the DQ row on. */
function pointsCell(
  ctx: Ctx,
  value: number | '',
  x: number,
  y: number,
  color: string,
  struck: boolean,
) {
  if (value === '') {
    return;
  }
  text(ctx, String(value), x, y, mono(700, 17), color);
  if (!struck) {
    return;
  }
  const width = ctx.measureText(String(value)).width;
  ctx.fillStyle = color;
  ctx.fillRect(x - width / 2 - 1, y - 0.75, width + 2, 1.5);
}

function timeKeeperTable(
  race: TimeKeeperRace,
  flags: Map<CheckpointTypes, HTMLImageElement>,
): Block {
  const card = ScoreKeeper.scoreEnduro(race.timeCard);
  const checkpoints = race.timeCard.checkpoints;
  return {
    height: HEADER_HEIGHT + checkpoints.length * ROW_HEIGHT,
    draw(ctx, y) {
      HEADINGS.forEach((heading, i) => {
        text(ctx, heading, centers[i]!, y + HEADER_HEIGHT / 2, sans(400, 14));
      });
      hairline(ctx, y + HEADER_HEIGHT);

      checkpoints.forEach((check, index) => {
        const top = y + HEADER_HEIGHT + index * ROW_HEIGHT;
        const middle = top + ROW_HEIGHT / 2;
        const score = card.checkScores[index];
        if (index === card.dqIndex) {
          ctx.fillStyle = LIGHT.destructiveTint;
          ctx.fillRect(0, top, WIDTH, ROW_HEIGHT);
        }
        ctx.drawImage(flags.get(check.type)!, centers[0]! - 18, middle - 18, 36, 36);
        const dq = index === card.dqIndex;
        text(ctx, String(index + 1), centers[1]!, dq ? middle - 9 : middle, sans(400, 16));
        if (dq) {
          dqPill(ctx, centers[1]!, middle + 9);
        }
        text(ctx, numberText(check.minute), centers[2]!, middle, mono(400, 17));
        if (check.type === CheckpointTypes.Emergency) {
          text(ctx, numberText(check.seconds), centers[3]!, middle, mono(400, 17));
        }
        const struck = isStruck(card.dqIndex !== -1 && index >= card.dqIndex, check.drop);
        pointsCell(
          ctx,
          checkPointsText(check, score),
          centers[4]!,
          middle,
          LIGHT.foreground,
          struck,
        );
        pointsCell(
          ctx,
          checkEmergencyText(check, score),
          centers[5]!,
          middle,
          LIGHT.emergency,
          struck,
        );
        checkbox(ctx, centers[6]!, middle, check.drop);
        if (index < checkpoints.length - 1) {
          hairline(ctx, top + ROW_HEIGHT, LIGHT.muted);
        }
      });
    },
  };
}

const SPRINT_ROW_HEIGHT = 72;

function sprintTable(race: SprintRace): Block {
  const tests = race.timeCard.tests;
  const part = (value: number) => (isNaN(value) ? '--' : String(value).padStart(2, '0'));
  return {
    height: tests.length * SPRINT_ROW_HEIGHT,
    draw(ctx, y) {
      tests.forEach((test, index) => {
        const top = y + index * SPRINT_ROW_HEIGHT;
        const inLine = top + 22;
        const outLine = top + 50;
        text(ctx, String(index + 1), 52, top + SPRINT_ROW_HEIGHT / 2 + 2, sans(700, 52));
        for (const [label, time, line] of [
          ['In', test.enter, inLine],
          ['Out', test.exit, outLine],
        ] as const) {
          text(ctx, label, 128, line, sans(400, 12), LIGHT.mutedForeground, 'right');
          const value = `${part(time.hour)}:${part(time.minute)}:${part(time.second)}`;
          text(ctx, value, 140, line, mono(400, 18), LIGHT.foreground, 'left');
        }
        const scored = SprintTest.fromTimes(test.enter, test.exit);
        if (scored && !isNaN(scored.score)) {
          text(
            ctx,
            scoreString(scored.score),
            WIDTH - PAD,
            outLine,
            mono(700, 16),
            LIGHT.foreground,
            'right',
          );
        }
        if (index < tests.length - 1) {
          hairline(ctx, top + SPRINT_ROW_HEIGHT);
        }
      });
    },
  };
}

type Total = { value: string; label: string; color?: string };

function totalsOf(race: Race): Total[] {
  switch (race.raceType) {
    case 'time_keeper': {
      const totals = timeKeeperTotals(ScoreKeeper.scoreEnduro(race.timeCard));
      return [
        { value: totals.points, label: 'Points' },
        { value: totals.emergencyPoints, label: 'E-Pts', color: LIGHT.emergency },
        { value: totals.checks, label: '# Checks' },
        {
          value: totals.disqualified,
          label: 'DQ',
          color: totals.disqualified === 'YES' ? LIGHT.dqYes : LIGHT.dqNo,
        },
      ];
    }
    case 'sprint': {
      const totals = sprintTotals(toSprint(race.timeCard).scoreAsTimeData);
      return [totals.hour, totals.minute, totals.second];
    }
    default: {
      const unknown: never = race;
      throw new Error(`Unknown race type ${JSON.stringify(unknown)}`);
    }
  }
}

function totalsStrip(race: Race): Block {
  const totals = totalsOf(race);
  const height = 84;
  return {
    height,
    draw(ctx, y) {
      ctx.fillStyle = 'rgba(20, 20, 19, 0.1)';
      ctx.fillRect(0, y, WIDTH, 2);
      const column = (WIDTH - PAD * 2) / totals.length;
      totals.forEach((total, i) => {
        const x = PAD + column * (i + 0.5);
        text(ctx, total.value, x, y + 34, mono(500, 32), total.color);
        text(ctx, total.label.toUpperCase(), x, y + 63, sans(500, 11), LIGHT.mutedForeground);
        if (i > 0) {
          ctx.fillStyle = LIGHT.border;
          ctx.fillRect(PAD + column * i, y + 22, 1, 44);
        }
      });
    },
  };
}

const appName: Block = {
  height: 34,
  draw(ctx, y) {
    ctx.fillStyle = LIGHT.background;
    ctx.fillRect(0, y, WIDTH, 34);
    ctx.fillStyle = LIGHT.border;
    ctx.fillRect(0, y, WIDTH, 1);
    text(ctx, 'Enduro Score Cards', WIDTH / 2, y + 18, sans(500, 12), LIGHT.mutedForeground);
  },
};

/** Canvas doesn't wait for web fonts: load each face and weight drawn here first. */
async function loadFonts(): Promise<void> {
  if (!document.fonts) {
    return;
  }
  const faces = [
    sans(400, 16),
    sans(500, 16),
    sans(700, 16),
    mono(400, 16),
    mono(500, 16),
    mono(700, 16),
  ];
  await Promise.all(faces.map((face) => document.fonts.load(face)));
}

async function loadFlags(): Promise<Map<CheckpointTypes, HTMLImageElement>> {
  const entries = await Promise.all(
    Object.entries(CHECK_FLAGS).map(async ([type, src]) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return [type as CheckpointTypes, image] as const;
    }),
  );
  return new Map(entries);
}

/** The card as it is on screen, unsaved edits included, as a PNG. */
export async function renderScoreCard(race: Race): Promise<Blob> {
  const [flags] = await Promise.all([loadFlags(), loadFonts()]);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No 2D canvas');
  }

  const blocks = [
    titleBand(ctx, race),
    race.raceType === 'sprint' ? sprintTable(race) : timeKeeperTable(race, flags),
    totalsStrip(race),
    appName,
  ];
  const height = blocks.reduce((sum, block) => sum + block.height, 0);
  const scale = Math.min(SCALE, Math.sqrt(MAX_PIXELS / (WIDTH * height)));
  // Setting the size clears the context, so it comes after the measuring above.
  canvas.width = Math.round(WIDTH * scale);
  canvas.height = Math.round(height * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = LIGHT.card;
  ctx.fillRect(0, 0, WIDTH, height);

  let y = 0;
  for (const block of blocks) {
    block.draw(ctx, y);
    y += block.height;
  }

  // Not canvas.toBlob: it encodes in an idle period of the main thread, and on a slow Android WebView
  // that never comes, so it waits out Chrome's ~4s timeout before doing 0.2s of work. toDataURL encodes at once.
  const dataUrl = canvas.toDataURL('image/png');
  return dataUrlToBlob(dataUrl);
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [head, base64] = dataUrl.split(',');
  if (head !== 'data:image/png;base64' || !base64) {
    throw new Error('Could not encode the image');
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: 'image/png' });
}
