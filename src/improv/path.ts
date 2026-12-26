import { nextFrom, relevant, startIndex, type Entry } from '../curriculum/entry.ts';
import { daysBetween } from '../store/weeks.ts';
import type { SessionRow } from '../store/types.ts';
import type { Setup, Hit } from './score.ts';
import { lessons } from './lessons.ts';

export type Take = { ts: number; setup: Setup; notes: Hit[]; source: 'midi' | 'screen' };
export type ImprovState = { takes?: Take[]; kept?: number[] };

export function improvTakes(state: ImprovState | undefined, rows: readonly SessionRow[]) {
  return [
    ...(state?.takes ?? []),
    ...rows.flatMap((r) =>
      (r.studies ?? []).flatMap((a) => (a.improv ? [a.improv] : []))
    ),
  ]
    .filter((t) => t.notes.length)
    .sort((a, b) => b.ts - a.ts);
}
export function improvPlan(
  state: ImprovState | undefined,
  rows: readonly SessionRow[],
  now: number,
  from: Entry = 0
) {
  const takes = improvTakes(state, rows).filter((t) => t.ts <= now);
  const kept = new Set(state?.kept);
  const progress = lessons.map((lesson, index) => {
    const attempts = takes.filter((t) => t.setup.id === lesson.id);
    const wins = attempts.filter((t) => kept.has(t.ts));
    const days = new Set(wins.map((t) => new Date(t.ts).toDateString())).size;
    const interval = [1, 3, 7, 14, 30][Math.min(4, Math.max(0, days - 1))]!;
    const due = wins[0] ? daysBetween(wins[0].ts, now) - interval : -1;
    const keys = new Set(wins.filter((t) => !t.setup.lights).map((t) => t.setup.key));
    return {
      lesson,
      index,
      attempts,
      last: attempts[0],
      done: !!wins.length,
      days,
      due,
      keys,
    };
  });
  const open = progress.filter((p) => !p.done);
  const review = progress
    .filter((p) => p.due >= 0 && relevant(from, p.last?.ts))
    .sort((a, b) => b.due - a.due)[0];
  // Cycle through the six chapter projects in new keys after the path.
  // Reviews and transfers remain separate from the original 30 goals.
  const projects = progress.filter((p) => (p.index + 1) % 5 === 0);
  const stretch =
    projects
      .filter((p) => p.index >= startIndex(from))
      .sort(
        (a, b) => a.keys.size - b.keys.size || a.days - b.days || a.index - b.index
      )[0] ?? projects.at(-1)!;
  const next =
    open
      .filter((p) => p.last && relevant(from, p.last.ts))
      .sort((a, b) => b.last!.ts - a.last!.ts)[0] ??
    nextFrom(progress, from, (p) => !p.done);
  return {
    progress,
    projects,
    stretch,
    kept,
    takes,
    next: next ?? review ?? stretch,
    review,
    completed: lessons.length - open.length,
    finished: !next,
  };
}
export type Plan = ReturnType<typeof improvPlan>;
