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

export function tendencyCue(habit: Tendency) {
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
