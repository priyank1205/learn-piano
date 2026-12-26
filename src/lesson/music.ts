import { arrangement, type Page } from '../reading/music.ts';
import type { LessonPiece, PieceId, Section } from './plan.ts';
import { engraved, pageOf } from './score.ts';

/** The first bar to print. An opening section brings its pickup with it. */
export const startOf = (id: PieceId, s: Pick<Section, 'from'>) =>
  s.from === 1 ? engraved(id).first : s.from;
export const sectionPage = (
  piece: LessonPiece,
  s: Section,
  score = engraved(piece.id)
): Page => pageOf(piece.id, startOf(piece.id, s), s.to, s.title, score);
export function wholePage(
  piece: LessonPiece,
  title: string,
  score = engraved(piece.id)
): Page {
  const { first, bars } = score;
  return pageOf(piece.id, first, first + bars - 1, title, score);
}

/** How many of the bars in a piece are new, and how many come back. */
export function repeats(id: PieceId) {
  const { first, bars } = engraved(id);
  const all = Array.from({ length: bars }, (_, i) => i + first)
    .filter((bar) => bar > 0)
    .map((bar) => {
      const { steps } = arrangement(pageOf(id, bar, bar, ''));
      return JSON.stringify(steps.map((s) => [s.at, s.keys]));
    });
  return { bars: all.length, fresh: new Set(all).size, all };
}

/** The exercise that deals with a slip in this bar. */
export const spotFor = (section: Section, bar: number) =>
  section.spots.find((s) => s.bars.includes(bar));

export const barsText = ({ from, to }: Pick<Section, 'from' | 'to'>) =>
  from === to ? 'Bar ' + from : 'Bars ' + from + ' to ' + to;
/** Bars 1, 2, 3, 6 become 1 to 3, 6. */
export function barsIn(bars: number[]) {
  const all = bars.filter(Boolean);
  const runs: [number, number][] = [];
  for (const b of all) {
    const last = runs.at(-1);
    if (last && last[1] === b - 1) last[1] = b;
    else runs.push([b, b]);
  }
  return (
    (all.length > 1 ? 'Bars ' : 'Bar ') +
    runs.map(([a, b]) => (a === b ? a : a + ' to ' + b)).join(', ')
  );
}
