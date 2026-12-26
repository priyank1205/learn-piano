import { key, valid, type Source } from '../artistry/plan.ts';
import { sources, work } from '../artistry/scores.ts';
import { courseStage } from '../curriculum/entry.ts';
import { stageOf } from '../mastery/repertoire.ts';
import { piece } from '../song/catalog.ts';
import { courses, type CourseId } from '../song/course/plan.ts';
import type { SessionRow, Settings } from '../store/types.ts';

export type MusicSource = Exclude<Source, { kind: 'page' }>;

export function collection(settings: Settings, rows: readonly SessionRow[], now: number) {
  const { works, titles, next } = sources(settings, rows, now);
  // The index is zero-based and repertoire stages start at one. Aim a stage
  // below the reading level so the player can focus on musical decisions.
  const target = Math.max(1, courseStage('reading', next));
  const distance = (id: CourseId) => {
    const level = stageOf(id);
    return level > target ? 2 * (level - target) : target - level;
  };
  works.sort((a, b) => distance(a) - distance(b) || courses[a].bars - courses[b].bars);
  return { works, titles };
}

export function matching(works: CourseId[], query: string) {
  const terms = query.split(/\s+/).map(key).filter(Boolean);
  if (!terms.length) return works;
  return works.filter((id) => {
    const name = key(work(id) + ' ' + (piece(id).reference ?? ''));
    return terms.every((term) => name.includes(term));
  });
}

export function validSource(
  source: MusicSource,
  settings: Settings,
  rows: readonly SessionRow[],
  now: number
) {
  if (typeof source?.title !== 'string' || !valid(source.title)) return false;
  const { works, titles } = sources(settings, rows, now);
  if (source.kind === 'work')
    return works.includes(source.id) && source.title === work(source.id);
  return source.kind === 'paper' && !titles.has(key(source.title));
}
