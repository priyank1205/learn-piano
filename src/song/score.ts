import type { ClipNote } from '../audio/index.ts';
import type { Take } from '../daily/music.ts';
import { fingerprint, freshRun, type FirstRun } from '../first/profile.ts';
import type { SessionRow, RepRow } from '../store/types.ts';
import type { Bindings } from '../usePreview.ts';

import { isEdition } from './editions/index.ts';
import { original, piece, type SongId } from './catalog.ts';

export const { titles, tempo } = piece();
export const beats = piece().meter * piece().bars.length;
export const parts = ['Right hand', 'Left hand', 'Together'] as const;
export const finale = titles.length * parts.length;
export const bindings: Bindings = {
  48: 'a',
  50: 's',
  52: 'd',
  53: 'f',
  55: 'g',
  60: 'h',
  62: 'j',
  63: 'i',
  64: 'k',
  65: 'l',
  67: ';',
};
// The wider arrangements use one row per hand. Sharps sit on the
// number row above their natural neighbours.
const wideKeys: Bindings = {
  49: '1',
  51: '2',
  56: '4',
  58: '8',
  61: '3',
  63: 'x',
  48: 'a',
  50: 's',
  52: 'd',
  53: 'f',
  55: 'g',
  57: 'h',
  54: 'v',
  59: 'j',
  70: '7',
  73: '9',
  81: '\\',
  60: 'q',
  62: 'w',
  64: 'e',
  65: 'r',
  66: '5',
  67: 't',
  68: '6',
  69: 'y',
  71: 'u',
  72: 'i',
  74: 'o',
  75: '0',
  76: 'p',
  77: '[',
  78: '=',
  79: ']',
};
export const songKeys = (id: SongId) => (piece(id).range ? wideKeys : bindings);
export const fingers: Record<number, string> = {
  48: 'little',
  50: 'ring',
  52: 'middle',
  53: 'index',
  55: 'thumb',
  60: 'thumb',
  62: 'index',
  63: 'middle',
  64: 'middle',
  65: 'ring',
  67: 'little',
};
export interface Step {
  song: SongId;
  at: number;
  duration: number;
  keys: number[];
  left?: number;
  leftDuration?: number;
  right?: number;
  rightFinger?: number;
}

const fingerNames = ['', 'thumb', 'index', 'middle', 'ring', 'little'];
export function fingerFor(step: Step, pitch: number) {
  if (isEdition(step.song)) return pitch === step.right ? 'right hand' : 'left hand';
  if (pitch === step.right && step.rightFinger) return fingerNames[step.rightFinger]!;
  return piece(step.song).leftFingers?.[pitch] ?? fingers[pitch]!;
}

export const barOf = (s: Step) => Math.max(0, Math.floor(s.at / piece(s.song).meter));
export const phraseOf = (s: Step) => Math.floor(barOf(s) / 2);
export const lengthOf = (steps: Step[]) =>
  steps.at(-1)!.at + steps.at(-1)!.duration - steps[0]!.at;

export function score(stage = finale, song: SongId = original): Step[] {
  const { meter, bars, pickup } = piece(song);
  const full = stage === finale;
  const phrase = Math.floor(stage / parts.length);
  const part = full ? 2 : stage % parts.length;
  const steps = (full ? bars : bars.slice(2 * phrase, 2 * phrase + 2)).flatMap(
    (bar, i) => {
      const bass = Array.isArray(bar.left) ? bar.left : [bar.left];
      const length = bar.right.reduce((sum, n) => sum + n[1], 0) / bass.length;
      if (part === 1)
        return bass.map((left, k): Step => ({
          song,
          at: i * meter + k * length,
          duration: length,
          keys: [left],
          left,
          leftDuration: length,
        }));
      let offset = 0;
      return bar.right.map(([right, duration, rightFinger]): Step => {
        const left = part === 2 ? bass[offset / length] : undefined;
        const step = {
          song,
          at: i * meter + offset,
          duration,
          keys: left ? [left, right] : [right],
          left,
          leftDuration: left ? length : undefined,
          right,
          rightFinger,
        };
        offset += duration;
        return step;
      });
    }
  );
  if (!pickup || part === 1 || (!full && phrase !== 0)) return steps;
  // Negative time preserves the downbeats and indexes of the eight bars.
  let at = -pickup.reduce((n, note) => n + note[1], 0);
  return [
    ...pickup.map(([right, duration, rightFinger]) => {
      const step = { song, at, duration, right, rightFinger, keys: [right] };
      at += duration;
      return step;
    }),
    ...steps,
  ];
}

export function clip(steps: Step[], bpm: number): ClipNote[] {
  const beat = 60 / bpm;
  const start = steps[0]!.at;
  const end = steps.at(-1)!.at + steps.at(-1)!.duration;
  return steps.flatMap((step) =>
    step.keys.map((pitch) => {
      const bass = pitch === step.left;
      const length = step.leftDuration && bass ? step.leftDuration : step.duration;
      return {
        pitch,
        at: (step.at - start) * beat,
        duration: (Math.min(length, end - step.at) - (bass ? 0.12 : 0.06)) * beat,
        gain: bass ? 0.55 : step.at % piece(step.song).meter === 0 ? 0.94 : 0.8,
      };
    })
  );
}

export function recommendation(
  profile: FirstRun | undefined,
  reps: readonly RepRow[],
  id: SongId = original
) {
  const level = fingerprint(profile ?? { ...freshRun(), measuredAt: 0 }, reps);
  const { tempo, tip } = piece(id);
  const pace =
    level.keys === 'Exploring' || level.keys === 'Developing'
      ? 42
      : level.rhythm === 'Exploring' || level.rhythm === 'Developing'
        ? 48
        : ['Strong', 'Fluent'].includes(level.keys ?? '')
          ? level.rhythm === 'Fluent'
            ? tempo
            : 60
          : 54;
  return { bpm: Math.min(pace, tempo), text: tip };
}

export interface SongPerformance {
  trace?: import('../portfolio/capture.ts').Trace;
  issue?: import('./mastery.ts').Issue;
  fromMemory?: boolean;
  correct?: boolean;
  take: Take;
  timed: boolean;
  onTime?: number;
  trouble?: number; // index into the whole score
}
export interface SongVisit {
  recordings?: import('../portfolio/capture.ts').Performance[];
  work?: import('./mastery.ts').Attempt;
  course?: import('./course/plan.ts').Checkpoint;
  id: SongId;
  completed: number[];
  bpm: number;
  performance?: SongPerformance;
}
// Daily attempts saved before the library shipped all belong to Lantern Lake.
export function songOf(row: SessionRow) {
  return (
    row.song?.id ??
    (row.daily?.mastery ? (row.daily.mastery.song ?? original) : undefined)
  );
}
export function repertoire(rows: readonly SessionRow[], song: SongId = original) {
  const visits = rows
    .filter((r) => r.song?.id === song && !r.song.course)
    .sort((a, b) => a.startTs - b.startTs);
  const completed = new Set(visits.flatMap((r) => r.song!.completed));
  const takes = rows
    .filter((r) => songOf(r) === song)
    .flatMap((r) => {
      const work = r.song?.work ?? r.daily?.mastery;
      const result = r.song?.performance ?? work?.performance;
      return result
        ? [
            {
              ...result,
              ts: r.endTs ?? r.startTs,
              id: r.id,
              bpm: work?.bpm ?? r.song!.bpm,
            },
          ]
        : [];
    })
    .sort((a, b) => a.ts - b.ts);
  const resume =
    Array.from({ length: finale }, (_, i) => i).find((i) => !completed.has(i)) ?? finale;
  return { completed, takes, resume, bpm: visits.at(-1)?.song?.bpm };
}
