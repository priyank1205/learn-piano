import { diplomaPick } from '../diploma/plan.ts';
import type { Settings } from '../store/types.ts';
import type { TunePick } from '../book/today.ts';
import type { SavedPiece, SessionRow } from '../store/types.ts';
import { daysBetween } from '../store/weeks.ts';
import { setPieces } from './pieces/index.ts';
import { nameOf } from './open.ts';
import type { TaughtPiece } from './plan.ts';
import { nextStep, ownPlan, setPlan, WHOLE, type PieceProgress } from './progress.ts';

export interface PiecePick extends TunePick {
  section: string;
}
const pickOf = (p: PieceProgress, reason: string, review = false): PiecePick => ({
  id: p.piece.id,
  title: nameOf(p.piece.id).title,
  section: review ? WHOLE : p.next.id,
  reason,
  review,
});
const carryOn = (p: PieceProgress) =>
  p.attempts.length
    ? 'Carry on where you left off: ' + nextStep(p) + '.'
    : 'A new piece. Start with ' + (p.next.section?.title ?? 'all of it') + '.';

/** Pieces to work on now, the one that has waited longest first. A few at a
 * time is how teachers do it: they rest each other. */
export function openPieces(
  plan: PieceProgress<TaughtPiece>[],
  stage: string,
  most: number
) {
  const here = setPieces[stage as keyof typeof setPieces] as
    (typeof setPieces)['fluency'] | undefined;
  if (!here) return [];
  const left = plan.filter((p) => here.includes(p.piece) && !p.passed);
  // The lower level comes first, and a new piece opens only when there is room.
  const begun = left.filter((p) => p.attempts.length);
  const level = Math.min(...left.map((p) => p.piece.level));
  const fresh = left.filter((p) => !p.attempts.length && p.piece.level === level);
  const open = [...begun, ...fresh.slice(0, Math.max(0, most - begun.length))];
  return open.toSorted((a, b) => (a.last?.ts ?? 0) - (b.last?.ts ?? 0));
}

/** The section for a ten-minute session, or nothing when a lesson should lead. */
export function dailyPiece(
  rows: readonly SessionRow[],
  now: number,
  stage: { stage: { id: string }; next?: unknown },
  /** Recent playing shows something to repair. */
  repair: boolean
): PiecePick | undefined {
  if (!(stage.stage.id in setPieces)) return;
  const plan = setPlan(rows, now);
  const past = rows.flatMap((r) => {
    const work = r.daily?.coach;
    return work && (work.outcome || work.applied || work.rehearsal) ? [work] : [];
  });
  const open = openPieces(plan, stage.stage.id, 2);
  // Pieces take two sessions in three, or three in four once the lessons are done.
  const run = repair ? 1 : stage.next ? 2 : 3;
  if (open.length && past.length >= run && past.slice(-run).every((w) => w.tune)) return;
  if (!open.length && past.at(-1)?.tune) return;
  const due = plan
    .filter((p) => p.passed && p.overdue >= 0)
    .sort((a, b) => b.overdue - a.overdue)[0];
  const reviewed = past
    .filter((w) => w.tune)
    .slice(-3)
    .some((w) => w.tune!.review);
  if (
    due &&
    !reviewed &&
    (!open[0] ||
      (open.some((p) => p.attempts.length) && open[0].last?.result !== 'retry'))
  )
    return pickOf(due, 'You passed this a while ago. Play it through once.', true);
  return open[0] && pickOf(open[0], carryOn(open[0]));
}

export interface LongBlock {
  pick: PiecePick;
  minutes: number;
}
/** Pieces for the rest of a longer session, after the daily ten minutes. */
export function longPlan(
  rows: readonly SessionRow[],
  now: number,
  stage: string,
  minutes: number,
  /** Pieces the pianist chose to keep practising. */
  mine: readonly SavedPiece[] = [],
  settings?: Settings
): LongBlock[] {
  const plan = setPlan(rows, now);
  const due = plan
    .filter((p) => p.passed && p.overdue >= 0)
    .sort((a, b) => b.overdue - a.overdue)[0];
  const count = Math.max(1, Math.round(minutes / 13));
  // Pieces already begun come before new ones.
  const open = openPieces(plan, stage, Math.min(3, count));
  // One turn goes to a piece of their own. When there is only one turn, the
  // two kinds take it day about, whichever has waited longer.
  const own = ownPlan(
    mine.filter((p) => p.practise),
    rows,
    now
  )
    .filter((p) => !p.passed)
    .sort((a, b) => (a.last?.ts ?? 0) - (b.last?.ts ?? 0))[0];
  const joins =
    own && (count > 1 || !open.length || (own.last?.ts ?? 0) <= (open[0]!.last?.ts ?? 0));
  const turns: PieceProgress[] = open.slice(0, joins ? count - 1 : count);
  if (joins) turns.push(own);
  const work = turns.map((p) => pickOf(p, carryOn(p)));
  const diploma = settings && diplomaPick(settings, rows, now, true);
  if (diploma) work.unshift(diploma);
  const known = plan
    .filter((p) => p.passed && p !== due)
    .sort((a, b) => a.last!.ts - b.last!.ts)[0];
  const old = due ?? (work.length < count ? known : undefined);
  const review =
    old && (!old.last || daysBetween(old.last.ts, now) > 0)
      ? pickOf(old, 'You know this one. Play it through to keep it.', true)
      : undefined;
  const picks = [...work.slice(0, review ? Math.max(1, count - 1) : count)];
  if (review && (!diploma || picks.length < count)) picks.push(review);
  // New work gets the most time, while the hands are fresh.
  const share = minutes / (picks.reduce((n, p) => n + (p.review ? 0.6 : 1), 0) || 1);
  return picks.map((pick) => ({
    pick,
    minutes: Math.round(share * (pick.review ? 0.6 : 1)),
  }));
}
