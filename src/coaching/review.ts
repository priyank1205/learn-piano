import { dayStart, daysBetween } from '../store/weeks.ts';

export type Topic = { id: string; group: string; title: string };
export type Check = {
  id: string;
  ts: number;
  clear: boolean;
  note: string;
  source: 'self' | 'teacher' | 'listener';
};

// Self-reports and outside observations stay separate from the MIDI grader.
// A later difficulty reopens a topic without erasing earlier successes.
export function reviewPlan<T extends Topic, C extends Check>(
  topics: readonly T[],
  checks: readonly C[] | undefined,
  now: number
) {
  const valid = (checks ?? [])
    .filter((c) => c.ts <= now && topics.some((t) => t.id === c.id))
    .sort((a, b) => b.ts - a.ts);
  const progress = topics.map((topic) => {
    const history = valid.filter((c) => c.id === topic.id);
    const days = new Set(history.filter((c) => c.clear).map((c) => dayStart(c.ts))).size;
    const last = history[0];
    const due = last?.clear
      ? daysBetween(last.ts, now) - [1, 3, 7, 14, 30][Math.min(4, Math.max(0, days - 1))]!
      : -1;
    return { topic, history, days, last, due };
  });
  const revisit = progress
    .filter((p) => p.last && !p.last.clear)
    .sort((a, b) => b.last!.ts - a.last!.ts)[0];
  const due = progress.filter((p) => p.due >= 0).sort((a, b) => b.due - a.due)[0];
  const fresh = progress.find((p) => !p.last);
  const reviewed = progress.some(
    (p) => p.days >= 2 && p.last?.clear && dayStart(p.last.ts) === dayStart(now)
  );
  const next =
    revisit ??
    (!reviewed ? due : undefined) ??
    fresh ??
    due ??
    progress.toSorted((a, b) => a.last!.ts - b.last!.ts)[0]!;
  return {
    progress,
    next,
    latest: valid[0],
    count: progress.filter((p) => p.last?.clear).length,
  };
}
