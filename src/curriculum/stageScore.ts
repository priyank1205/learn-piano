import { notate } from '../exam/notate.ts';
import { load, pageOf } from '../lesson/score.ts';
import type { Page } from '../reading/music.ts';
import { isCourse } from '../song/course/plan.ts';
import { piece } from '../song/catalog.ts';
import type { PiecePlan, Passage } from './stagePiece.ts';

export const loadStageScore = (plan: PiecePlan) =>
  isCourse(plan.id) ? load(plan.id) : undefined;

// Slice the existing edition. Short arrangements share the staff converter
// with unseen papers. Write the entire arrangement first to keep its key.
export function stagePage(plan: PiecePlan, p: Passage): Page {
  const { id, title, bars } = plan;
  if (isCourse(id)) return pageOf(id, p.from, p.to, title);
  const { page } = notate(id, 0, bars)!;
  const marks = page.marks
    .filter((m) => m.bar >= p.from - 1 && m.bar < p.to)
    .map((m) => {
      const right = piece(id).bars[m.bar]!.right;
      let tick = 0;
      const fingers =
        m.staff === 'treble' && m.names.length
          ? right.find((n) => {
              const at = tick;
              tick += n[1] * 4;
              return at === m.tick;
            })?.[2]
          : undefined;
      return {
        ...m,
        bar: m.bar + 1 - p.from,
        fingers: fingers ? String(fingers) : undefined,
      };
    });
  return {
    ...page,
    first: p.from,
    level: { ...page.level, title, bars: p.to - p.from + 1 },
    marks,
  };
}
