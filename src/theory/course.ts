import { nextFrom, relevant, type Entry } from '../curriculum/entry.ts';
import type { SessionRow } from '../store/types.ts';
import { daysBetween } from '../store/weeks.ts';
import type { Draft } from './studio.ts';

// IDs belong to the saved checks. Chapter order only controls the route.
export const chapters = [
  [
    'Meet the piano',
    [
      ['middle', 'Find your first C'],
      ['letters', 'Seven letters, on repeat'],
      ['half', 'The smallest step'],
      ['whole', 'Whole steps'],
      ['names', 'One key, two names'],
      ['octave', 'The sound of an octave'],
    ],
  ],
  [
    'Make time make sense',
    [
      ['pulse', 'Beats and bars'],
      ['length', 'How long is a note?'],
      ['space', 'Leave room for silence'],
      ['divide', 'Split the beat'],
      ['sync', 'Move off the beat'],
      ['compound', 'Feel two groups of three'],
    ],
  ],
  [
    'Find your way around a key',
    [
      ['major', 'Build a major scale'],
      ['degrees', 'Give notes numbers'],
      ['fifths', 'The circle of fifths'],
      ['relative', 'Relative minor'],
      ['harmonic', 'The pull of harmonic minor'],
      ['melodic', 'Melodic minor in motion'],
    ],
  ],
  [
    'Build chords from scratch',
    [
      ['interval', 'Measure an interval'],
      ['third', 'Two sizes of third'],
      ['triad', 'Stack a major triad'],
      ['minor', 'Change major to minor'],
      ['outer', 'Diminished and augmented'],
      ['invert', 'Inversions and slash chords'],
    ],
  ],
  [
    'Make chords tell a story',
    [
      ['family', 'The chords in a key'],
      ['numbers', 'Read Roman numerals'],
      ['cadence', 'Tension and release'],
      ['deceptive', 'A surprise ending'],
      ['leading', 'Move voices smoothly'],
      ['transpose', 'Move a progression'],
    ],
  ],
  [
    'Colour and voicing',
    [
      ['seventh', 'Three kinds of seventh'],
      ['dominant', 'Resolve a dominant seventh'],
      ['suspend', 'Suspensions and added notes'],
      ['shell', 'Shells and extensions'],
      ['open', 'Spread out a chord'],
      ['turn', 'The ii–V–I turnaround'],
    ],
  ],
  [
    'Write and transform music',
    [
      ['motif', 'Develop a motif'],
      ['form', 'Contrast and return'],
      ['passing', 'Harmonise a melody'],
      ['mode', 'Change the mode'],
      ['borrow', 'Borrow from minor'],
      ['secondary', 'Point to a new home'],
    ],
  ],
] as const;

export const topics = chapters.flatMap(([chapter, list], chapterIndex) =>
  list.map(([id, title]) => ({ id, title, chapter, chapterIndex }))
);
export type Topic = (typeof topics)[number];
export type Id = Topic['id'];
export type Prediction = 'first' | 'retry' | 'shown';
export interface Check {
  id: Id;
  variant: number;
  source: 'screen' | 'midi' | 'rhythm';
  prediction: Prediction;
  helped: boolean;
  mistakes: number;
  ts: number;
}
export type Bookmark = {
  id: Id;
  variant: number;
  prediction?: Prediction;
  ts: number;
  phase?: 'predict' | 'apply';
  assisted?: boolean;
};
export interface TheoryState {
  checks?: Check[];
  draft?: Draft;
  pending?: Bookmark;
}
export const independent = (c: Check) =>
  c.prediction === 'first' && !c.helped && !c.mistakes;

export function theoryPlan(
  state: TheoryState | undefined,
  rows: readonly SessionRow[],
  now: number,
  from: Entry = 0
) {
  const records = [
    ...(state?.checks ?? []),
    ...rows.flatMap((r) =>
      (r.studies ?? []).flatMap((a) => (a.theory ? [a.theory] : []))
    ),
  ]
    .filter((c) => c.ts <= now)
    .sort((a, b) => a.ts - b.ts);
  const progress = topics.map((topic, index) => {
    const attempts = records.filter((c) => c.id === topic.id);
    const last = attempts.at(-1);
    const wins = attempts.filter(independent);
    const passed = wins.length > 0;
    const days = new Set(wins.map((c) => new Date(c.ts).toDateString())).size;
    const interval =
      last && independent(last) ? [1, 3, 7, 14, 30][Math.min(days - 1, 4)]! : 1;
    const due = last && passed ? daysBetween(last.ts, now) - interval : -1;
    const pending =
      state?.pending?.id === topic.id &&
      state.pending.ts <= now &&
      (!last || state.pending.ts > last.ts)
        ? state.pending
        : undefined;
    const variant = pending?.variant ?? (last ? last.variant + 1 : 0);
    return { topic, index, last, passed, due, days, variant, pending, attempts };
  });
  const waiting = progress.filter((p) => !p.passed);
  const next =
    progress.find((p) => p.pending && relevant(from, p.pending.ts)) ??
    waiting
      .filter((p) => p.last && relevant(from, p.last.ts))
      .sort((a, b) => b.last!.ts - a.last!.ts)[0] ??
    nextFrom(progress, from, (p) => !p.passed) ??
    progress.at(-1)!;
  const review = progress
    .filter((p) => p.due >= 0 && relevant(from, p.last?.ts))
    .sort((a, b) => b.due - a.due)[0];
  return {
    progress,
    next,
    review,
    completed: progress.length - waiting.length,
    finished: !waiting.length,
  };
}
export type Plan = ReturnType<typeof theoryPlan>;
