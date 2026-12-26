import type { StudyAttempt } from '../curriculum/progress.ts';
import type { Part } from '../reading/music.ts';
import type { SavedPiece, SessionRow } from '../store/types.ts';
import { dayStart, daysBetween } from '../store/weeks.ts';
import { easier, faster } from '../teaching/pace.ts';
import { taught } from './pieces/index.ts';
import {
  pass,
  passed as reachedMark,
  speedOf,
  type LessonPiece,
  type Section,
  type TaughtPiece,
} from './plan.ts';

export type Step = 'spots' | Part | 'beat';
export const steps: Step[] = ['spots', 'treble', 'bass', 'both', 'beat'];
export const stepNames: Record<Step, string> = {
  spots: 'Hard spots',
  treble: 'Right hand',
  bass: 'Left hand',
  both: 'Together',
  beat: 'With the beat',
};
/** The whole piece, once its sections are learned. */
export const WHOLE = 'whole';
export interface PieceEvidence {
  /** Older lesson records used the practice copy. */
  compact?: boolean;
  diploma?: true;
  id: string;
  /** A section’s id, or 'whole'. */
  section: string;
  step: Step;
  /** Which exercise, as spot/number. */
  drill?: string;
  /** Set when a single bar was practised on its own. */
  bar?: number;
  accuracy: number;
  pulse?: number;
  /** Reached the mark for this step. */
  good: boolean;
}
export const stepsFor = (section?: Section): Step[] =>
  !section ? ['both', 'beat'] : section.spots.length ? steps : steps.slice(1);
export const drillKeys = (section?: Section) =>
  section?.spots.flatMap((s) => s.drills.map((_, i) => s.id + '/' + i)) ?? [];

function standing(
  section: Section | undefined,
  id: string,
  all: StudyAttempt[],
  threshold: number
) {
  const attempts = all.filter((a) => a.piece!.section === id);
  // Replaying the same saved event still represents one performance.
  const seen = new Set<number>();
  const clears = attempts.filter((a) => {
    const p = a.piece!;
    if (
      a.result !== 'pass' ||
      a.mode !== 'timed' ||
      p.step !== 'beat' ||
      p.bar !== undefined ||
      p.drill ||
      !p.good ||
      !reachedMark(p, 2) ||
      (a.bpm ?? 0) < threshold ||
      seen.has(a.ts)
    )
      return false;
    seen.add(a.ts);
    return true;
  });
  const clean = clears.length;
  const good = attempts.map((a) => a.piece!).filter((p) => p.good && p.bar === undefined);
  const drills = new Set(good.flatMap((p) => p.drill ?? []));
  const passed = clean >= pass.takes;
  const order = stepsFor(section);
  const done = new Set<Step>(good.filter((p) => !p.drill).map((p) => p.step));
  done.delete('beat');
  if (section && drillKeys(section).every((k) => drills.has(k))) done.add('spots');
  // Reaching a later step shows the earlier ones are ready.
  const reached =
    clean || good.some((p) => p.step === 'beat')
      ? order.length - 1
      : order.findLastIndex((s) => done.has(s)) + 1;
  for (const s of order.slice(0, reached)) done.add(s);
  if (passed) done.add('beat');
  return {
    id,
    section,
    attempts,
    clean,
    clears,
    passed,
    drills,
    done,
    next: order[Math.min(reached, order.length - 1)]!,
  };
}
export type SectionProgress = ReturnType<typeof standing>;

/** Resume the latest complete run. A single-bar exercise can't undo its tempo. */
export function sectionPace(tempo: number, progress: SectionProgress) {
  const threshold = speedOf(tempo, 2);
  const last = progress.attempts.findLast(
    (a) =>
      a.piece?.step === 'beat' &&
      a.mode === 'timed' &&
      a.piece.bar === undefined &&
      !a.piece.drill &&
      a.bpm
  );
  const initial = !last?.bpm
    ? speedOf(tempo, 0)
    : last.piece?.good && last.result !== 'retry'
      ? faster(last.bpm, threshold)
      : Math.min(threshold, easier(last.bpm));
  return { threshold, limit: Math.max(tempo, threshold), initial };
}

export function pieceProgress<P extends LessonPiece>(
  piece: P,
  all: readonly StudyAttempt[],
  now: number
) {
  const attempts = all.filter(
    (a) => a.piece?.id === piece.id && a.piece.diploma === piece.diploma && a.ts <= now
  );
  const threshold = speedOf(piece.tempo, 2);
  const sections = piece.sections.map((s) => standing(s, s.id, attempts, threshold));
  const whole = standing(undefined, WHOLE, attempts, threshold);
  // Music that comes back needs no lesson of its own.
  const own = sections.filter((s) => !s.section!.same);
  const ready = own.filter((s) => s.passed).length;
  // Whoever can play all of it has nothing left to prove in the parts.
  const passed = whole.passed;
  const next = passed ? whole : (own.find((s) => !s.passed) ?? whole);
  const { clears } = whole;
  const days = [...new Set(clears.slice(pass.takes - 1).map((a) => dayStart(a.ts)))];
  const last = clears.at(-1);
  const wait = [3, 10, 30, 60][Math.min(days.length, 4) - 1];
  return {
    piece,
    attempts,
    sections,
    whole,
    /** Sections that need learning, and how many are done. */
    own: own.length,
    ready,
    passed,
    next,
    last: attempts.at(-1),
    /** Days past its next return. Below zero means not yet. */
    overdue: !passed || wait === undefined ? -1 : daysBetween(last!.ts, now) - wait,
  };
}
export type PieceProgress<P extends LessonPiece = LessonPiece> = ReturnType<
  typeof pieceProgress<P>
>;

export const pieceAttempts = (rows: readonly SessionRow[]) =>
  rows
    .flatMap((r) => r.studies ?? [])
    .filter((a) => a.piece)
    .sort((a, b) => a.ts - b.ts);
export function setPlan(rows: readonly SessionRow[], now: number) {
  const attempts = pieceAttempts(rows);
  return taught.map((p) => pieceProgress(p, attempts, now));
}

/** Pieces with a lesson the app made, in the order they were added. */
export function ownPlan(
  pieces: readonly SavedPiece[],
  rows: readonly SessionRow[],
  now: number
) {
  const attempts = pieceAttempts(rows);
  return pieces.map((p) => pieceProgress(p.lesson, attempts, now));
}

/** One line on where a piece stands. */
export function stateOf(p: PieceProgress) {
  if (p.passed) return p.overdue >= 0 ? 'Play it again to keep it' : 'Passed';
  if (!p.attempts.length)
    return p.own + (p.own === 1 ? ' section' : ' sections') + ' to learn';
  if (p.ready < p.own) return p.ready + ' of ' + p.own + ' sections passed';
  return p.whole.clean
    ? 'One more clean take of the whole piece'
    : 'Now play the whole piece';
}
/** What to do next in it, in a few words. */
export function nextStep(p: PieceProgress) {
  if (p.passed) return 'The whole piece, once';
  const { section, next } = p.next;
  return (section?.title ?? 'Whole piece') + ' · ' + stepNames[next].toLowerCase();
}

export const levelText = (p: LessonPiece | TaughtPiece) =>
  p.diploma
    ? 'Diploma practice'
    : !('level' in p)
      ? 'Lesson made by the app'
      : [
          'Level ' + p.level,
          p.role === 'study' ? 'Study' : p.era,
          p.pedal && 'Needs a pedal',
        ]
          .filter(Boolean)
          .join(' · ');
