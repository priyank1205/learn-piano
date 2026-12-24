import type { EventGrade } from './types.ts';

// One late note is a slip. The same lean across a whole take is a habit, and
// it needs different advice. Read it from the grader's own timing errors.
export interface Tendency {
  kind: 'ahead' | 'behind' | 'rushing' | 'dragging';
  /** Average offset, or how far the pulse moved from the first note to the last. */
  ms: number;
}
const FEWEST = 5;
const LEAN_MS = 25;
const DRIFT_MS = 50;

export function tendency(perEvent: readonly EventGrade[]): Tendency | undefined {
  const hits = perEvent.flatMap((e) =>
    e.timingErrorMs !== null &&
    e.onsetTs !== null &&
    (e.status === 'on-time' || e.status === 'early' || e.status === 'late')
      ? [{ at: e.onsetTs - e.timingErrorMs, error: e.timingErrorMs }]
      : []
  );
  const n = hits.length;
  if (n < FEWEST) return;
  const mean = hits.reduce((sum, h) => sum + h.error, 0) / n;
  const middle = hits.reduce((sum, h) => sum + h.at, 0) / n;
  const spread = hits.reduce((sum, h) => sum + (h.at - middle) ** 2, 0);
  const slope =
    hits.reduce((sum, h) => sum + (h.at - middle) * (h.error - mean), 0) / spread;
  const drift = slope * (hits.at(-1)!.at - hits[0]!.at);
  const residual = hits.reduce(
    (sum, h) => sum + (h.error - mean - slope * (h.at - middle)) ** 2,
    0
  );
  // Compare the drift with its own uncertainty, so uneven playing isn't
  // reported as a change of speed.
  const noise = Math.sqrt(residual / (n - 2) / spread) * (hits.at(-1)!.at - hits[0]!.at);
  if (Math.abs(drift) >= DRIFT_MS && Math.abs(drift) >= 2.5 * noise)
    return { kind: drift < 0 ? 'rushing' : 'dragging', ms: Math.round(Math.abs(drift)) };
  const sd = Math.sqrt(hits.reduce((sum, h) => sum + (h.error - mean) ** 2, 0) / n);
  if (Math.abs(mean) >= LEAN_MS && Math.abs(mean) >= sd)
    return { kind: mean < 0 ? 'ahead' : 'behind', ms: Math.round(Math.abs(mean)) };
}

/** Every note off by about the same amount. Fingers wander more than this, so
 * it is worth asking whether the sound is late rather than the pianist. */
export function evenLean(perEvent: readonly EventGrade[]): number | undefined {
  const habit = tendency(perEvent);
  if (!habit || habit.ms < 40 || (habit.kind !== 'ahead' && habit.kind !== 'behind'))
    return;
  const errors = perEvent.flatMap((e) =>
    e.timingErrorMs !== null && e.onsetTs !== null ? [e.timingErrorMs] : []
  );
  const mean = errors.reduce((sum, e) => sum + e, 0) / errors.length;
  const sd = Math.sqrt(
    errors.reduce((sum, e) => sum + (e - mean) ** 2, 0) / errors.length
  );
  if (sd <= 40) return habit.kind === 'ahead' ? -habit.ms : habit.ms;
}

/** `lean` is set when the delay may not be the pianist's. Say what happened and
 * leave the advice to the keyboard check. */
export function tendencyCue(habit: Tendency, lean?: number) {
  if (lean !== undefined)
    return (
      'The rest were about ' + habit.ms + ' ms ' + (lean > 0 ? 'late' : 'early') + ' too.'
    );
  switch (habit.kind) {
    case 'rushing':
      return 'You sped up as you went. Count the space between notes aloud.';
    case 'dragging':
      return 'You slowed down as you went. Try 10 bpm slower and look one note ahead.';
    case 'ahead':
      return (
        'Most notes came about ' + habit.ms + ' ms early. Let the click arrive first.'
      );
    case 'behind':
      return (
        'Most notes came about ' +
        habit.ms +
        ' ms late. Set your fingers before the click.'
      );
  }
}
