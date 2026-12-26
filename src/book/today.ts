import { syllabus } from '../curriculum/syllabus.ts';
import type { journey } from '../curriculum/progress.ts';
import type { SessionRow } from '../store/types.ts';
import { bookPlan, stepNames, type TuneProgress } from './progress.ts';
import { stageIdOf } from './tunes.ts';

export interface TunePick {
  stagePiece?: import('../curriculum/stagePiece.ts').StageSong;
  diploma?: true;
  focusBar?: number;
  id: string;
  title: string;
  reason: string;
  review: boolean;
  /** Set for a set piece: which section, or all of it. */
  section?: string;
}
type Stage = ReturnType<typeof journey>['active'];

/** Stages where a tune takes two sessions in three. Later it’s every other one,
 * because real pieces fill the gap. */
const EARLY = 3;
const LAST = 5;

const pickOf = (p: TuneProgress, reason: string, review = false): TunePick => ({
  id: p.tune.id,
  title: p.tune.title,
  reason,
  review,
});

/** The tune for today’s session, or nothing when another skill should lead. */
export function dailyTune(
  rows: readonly SessionRow[],
  now: number,
  stage: Stage,
  gentle: boolean,
  /** Recent playing shows something to repair. */
  repair: boolean
): TunePick | undefined {
  if (stage.number >= LAST && !gentle) return;
  const book = bookPlan(rows, now);
  if (gentle) {
    // Coming back is easier with a tune the hands already know.
    const known = book.due[0] ?? book.progress.findLast((p) => p.passed);
    return known && pickOf(known, 'Ease back in with a tune you know.', true);
  }
  const past = rows.flatMap((r) => {
    const work = r.daily?.coach;
    return work && (work.outcome || work.applied || work.rehearsal) ? [work] : [];
  });
  // With the lessons done, only tunes stand before the stage’s own piece.
  if (stage.optional) return;
  const left = stage.tunes.some((p) => !p.passed);
  if (!stage.next && !left && past.slice(-2).some((w) => w.tune)) return;
  // A repair waits for one tune at most, and a tune waits for one repair.
  const run = (stage.number < EARLY || (!stage.next && left)) && !repair ? 2 : 1;
  if (past.length >= run && past.slice(-run).every((w) => w.tune)) return;

  const { lessons } = syllabus[stage.number]!;
  const at = stage.next ? lessons.indexOf(stage.next.lesson) : lessons.length;
  // Apply the current lesson before adding a skill from a future lesson.
  // A pianist who already began a tune can still finish it.
  const ready = stage.tunes.filter(
    (p) =>
      !p.passed &&
      lessons.findIndex((l) => l.id === p.tune.lesson) <= at + Number(!!p.attempts.length)
  );
  const begun = ready.findLast((p) => p.attempts.length);
  const due = book.due.find(
    (p) =>
      stage.tunes.some((t) => t.tune === p.tune) ||
      (stage.cleared > 0 &&
        !stage.tune &&
        syllabus[stage.number - 1]?.id === stageIdOf(p.tune))
  );
  // New tunes move things forward, so a review is one tune day in three.
  const reviewed = past
    .filter((w) => w.tune)
    .slice(-2)
    .some((w) => w.tune!.review);
  // Give a missed final check one more tune session before a review.
  // A second miss leaves room for the review so it can’t stall the rotation.
  const retry =
    begun?.last?.result === 'retry' &&
    begun.next === 'beat' &&
    past
      .filter((w) => w.tune)
      .slice(-2)
      .filter((w) => w.tune!.id === begun.tune.id).length === 1;
  if (due && !reviewed && !retry)
    return pickOf(
      due,
      'You learned this one a while ago. See if it’s still there.',
      true
    );
  if (begun)
    return pickOf(
      begun,
      retry
        ? 'Try the whole tune with the beat once more.'
        : 'Carry on with ' + stepNames[begun.next].toLowerCase() + '.'
    );
  if (ready[0]) return pickOf(ready[0], ready[0].tune.idea);
  return due && pickOf(due, 'Keep a tune you know in your fingers.', true);
}
