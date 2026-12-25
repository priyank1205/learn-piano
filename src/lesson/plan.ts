import { nodeById } from '../tree.ts';
import type { Source } from '../book/notation.ts';
import type { CourseId } from '../song/course/plan.ts';

// A taught piece. The words are data and the exercises are cut from the score,
// so another piece needs another entry in pieces/ and nothing else.

/** A piece from the library, or a song file you added. */
export type OwnId = `own-${string}`;
export type PieceId = CourseId | OwnId;
export const isOwn = (id: string): id is OwnId => id.startsWith('own-');

/** An exercise written out by hand, in the notation of the tune book. */
export interface Passage extends Omit<Source, 'title' | 'chords' | 'style' | 'key'> {
  name: string;
  how: string;
  /** Played to the click. Without it, the music waits for you. */
  timed?: boolean;
}
/** An exercise cut from the score: 'bursts right 5-8 | Name | How to do it'. */
export type Recipe = string;
/** One place where people get stuck, and the way out of it. */
export interface Spot {
  id: string;
  title: string;
  /** Bars of the piece it covers. A slip there leads back here. */
  bars: number[];
  why: string;
  drills: (Recipe | Passage)[];
}
export type Hard = 1 | 2 | 3;
export interface Section {
  id: string;
  title: string;
  from: number;
  to: number;
  /** One line for the map. */
  about: string;
  /** How much of a problem it is, from 1 to 3. */
  hard: Hard;
  /** Set when the notes are the same as an earlier section. */
  same?: string;
  /** The key it is really in, where the signature doesn’t say. */
  key?: string;
  look?: string;
  spots: Spot[];
}
/** What every lesson has, whoever wrote it. */
export interface LessonPiece {
  /** A separate course over an existing library score. */
  diploma?: true;
  id: PieceId;
  /** Beats a minute at full speed. */
  tempo: number;
  intro: string;
  order: string;
  /** What this piece needs that a small keyboard can’t give. */
  keyboard: string;
  pedal?: boolean;
  /** Repeats are written out, so bar numbers run ahead of a printed copy. */
  unfolded?: boolean;
  sections: Section[];
  /** Made by the app from the notes alone, by auto/teach.ts. */
  auto?: true;
}
/** A set piece on the learning path, with a lesson written by hand. */
export interface TaughtPiece extends LessonPiece {
  id: CourseId;
  /** Level in the RCM Piano Syllabus, 2022. */
  level: number;
  /** Whether the syllabus lists it there. If not, the app placed it. */
  listed: boolean;
  role: 'older' | 'later' | 'study';
  era: 'Baroque' | 'Classical' | 'Romantic' | 'Around 1900';
}

/** Bars covered by '5', '5-8' or '5-8, 12'. */
export const barsIn = (text: string) =>
  text.split(',').flatMap((part) => {
    const [a, b = a] = part.trim().split('-').map(Number);
    return Array.from({ length: b! - a! + 1 }, (_, i) => a! + i);
  });
export const spot = (
  title: string,
  bars: string,
  why: string,
  ...drills: Spot['drills']
): Spot => ({
  id: title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, ''),
  title,
  bars: barsIn(bars),
  why,
  drills,
});
export const section = (
  id: string,
  title: string,
  bars: string,
  hard: Hard,
  about: string,
  look: string,
  ...spots: Spot[]
): Section => {
  const all = barsIn(bars);
  return { id, title, from: all[0]!, to: all.at(-1)!, hard, about, look, spots };
};
/** A section that has moved to another key without a new signature. */
export const inKey = (key: string, ...rest: Parameters<typeof section>): Section => ({
  ...section(...rest),
  key,
});
/** Music you already know by the time you reach it. */
export const again = (
  id: string,
  title: string,
  bars: string,
  same: string,
  about: string
): Section => ({ ...section(id, title, bars, 1, about, ''), look: undefined, same });

const target = nodeById('rep-tier2')!.masteryThreshold;
/** The skill tree’s own rule for a piece at this level. */
export const pass = {
  accuracy: Number(target.noteAccuracy),
  tempo: Number(target.tempoShareOfTarget),
  takes: Number(target.cleanPasses),
  pulse: 0.85,
};
export const speeds = [
  { name: 'Slow', share: 0.5 },
  { name: 'Steady', share: 0.7 },
  { name: 'To pass', share: pass.tempo },
] as const;
export const speedOf = (tempo: number, i: number) =>
  Math.round((tempo * speeds[i]!.share) / 2) * 2;
export const passed = (
  take: { accuracy: number; pulse?: number; skippedBar?: boolean },
  speed: number
) =>
  !take.skippedBar &&
  take.accuracy >= pass.accuracy &&
  (take.pulse ?? 0) >= pass.pulse &&
  speeds[speed]!.share >= pass.tempo;
