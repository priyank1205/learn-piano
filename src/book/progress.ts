import type { StudyAttempt } from '../curriculum/progress.ts';
import type { Part } from '../reading/music.ts';
import type { SessionRow } from '../store/types.ts';
import { dayStart, daysBetween } from '../store/weeks.ts';
import { tunes, type Tune } from './tunes.ts';
import { easier, faster } from '../teaching/pace.ts';

export interface TuneEvidence {
  id: string;
  part: Part;
  /** Set when a single bar was practised on its own. */
  bar?: number;
  accuracy: number;
  pulse?: number;
}

export const passMarks = { accuracy: 0.9, pulse: 0.85, tempo: 0.85 };
/** Enough right notes in the slow version to move on to the next step. */
export const KNOWN = 0.85;
export const paces = [
  { name: 'Slow', share: 0.65 },
  { name: 'Steady', share: 0.85 },
  { name: 'Full speed', share: 1 },
] as const;
export const tempoAt = (tune: Tune, pace: number) =>
  Math.round(tune.bpm * paces[pace]!.share);

export type Step = 'treble' | 'bass' | 'both' | 'beat';
export const stepNames: Record<Step, string> = {
  treble: 'Right hand',
  bass: 'Left hand',
  both: 'Together',
  beat: 'With the beat',
};
export function stepsOf(tune: Tune): Step[] {
  const left = !!(tune.left || tune.style);
  if (tune.right && left) return ['treble', 'bass', 'both', 'beat'];
  return [left ? 'bass' : 'treble', 'beat'];
}
/** The whole tune is the only part that counts. For one hand, that hand is it. */
export const wholePart = (tune: Tune): Part => {
  const first = stepsOf(tune).at(-2)!;
  return first === 'beat' ? 'both' : first;
};

export function passes(
  tune: Tune,
  take: {
    part: Part;
    bar?: number;
    accuracy: number;
    pulse?: number;
    bpm?: number;
    skippedBar?: boolean;
  }
) {
  return (
    !take.skippedBar &&
    take.part === wholePart(tune) &&
    take.bar === undefined &&
    take.accuracy >= passMarks.accuracy &&
    (take.pulse ?? 0) >= passMarks.pulse &&
    (take.bpm ?? 0) >= Math.round(tune.bpm * passMarks.tempo)
  );
}

export function tuneProgress(tune: Tune, all: readonly StudyAttempt[], now: number) {
  const attempts = all.filter((a) => a.tune?.id === tune.id && a.ts <= now);
  const steps = stepsOf(tune);
  const clears = attempts.filter(
    (a) =>
      a.result === 'pass' &&
      a.mode === 'timed' &&
      passes(tune, { ...a.tune!, bpm: a.bpm })
  );
  const known = new Set<Step>(
    attempts
      .filter(
        (a) =>
          a.mode !== 'timed' && a.tune!.bar === undefined && a.tune!.accuracy >= KNOWN
      )
      .map((a) => a.tune!.part)
  );
  // A session can end between a slow take and the check, even if the
  // player skipped straight to the beat.
  const ready = attempts.some(
    (a) =>
      a.mode === 'timed' &&
      a.result === 'practice' &&
      a.tune!.bar === undefined &&
      a.tune!.part === wholePart(tune) &&
      a.tune!.accuracy >= passMarks.accuracy &&
      (a.tune!.pulse ?? 0) >= passMarks.pulse
  );
  const reached = clears.length
    ? steps.length
    : ready
      ? steps.length - 1
      : steps.findLastIndex((s) => known.has(s)) + 1;
  const days = [...new Set(clears.map((a) => dayStart(a.ts)))];
  const last = attempts.at(-1);
  const lastClear = clears.at(-1);
  const run = attempts.findLast(
    (a) =>
      a.mode === 'timed' &&
      a.tune?.bar === undefined &&
      a.tune?.part === wholePart(tune) &&
      a.bpm
  );
  const startBpm = !run?.bpm
    ? tempoAt(tune, 0)
    : run.result === 'retry'
      ? easier(run.bpm)
      : run.tune!.accuracy >= passMarks.accuracy &&
          (run.tune!.pulse ?? 0) >= passMarks.pulse
        ? faster(run.bpm, tempoAt(tune, 1))
        : easier(run.bpm);
  const age = lastClear ? daysBetween(lastClear.ts, now) : 0;
  const wait = [3, 10, 30, 60][Math.min(days.length, 4) - 1];
  return {
    tune,
    attempts,
    steps,
    done: steps.slice(0, reached),
    next: steps[Math.min(reached, steps.length - 1)]!,
    passed: clears.length > 0,
    startBpm,
    best: clears.reduce((n, a) => Math.max(n, a.bpm ?? 0), 0) || undefined,
    last,
    /** Days past its next return. Below zero means not yet. */
    overdue: wait === undefined ? -1 : age - wait,
  };
}
export type TuneProgress = ReturnType<typeof tuneProgress>;

export const tuneAttempts = (rows: readonly SessionRow[]) =>
  rows
    .flatMap((r) => r.studies ?? [])
    .filter((a) => a.tune)
    .sort((a, b) => a.ts - b.ts);

export function bookPlan(rows: readonly SessionRow[], now: number) {
  const attempts = tuneAttempts(rows);
  const progress = tunes.map((t) => tuneProgress(t, attempts, now));
  const due = progress
    .filter((p) => p.passed && p.overdue >= 0)
    .sort((a, b) => b.overdue - a.overdue);
  return { progress, due, passed: progress.filter((p) => p.passed).length };
}
