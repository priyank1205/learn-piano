import { workFor } from '../diploma/course.ts';
import { use } from 'react';
import { courses, isCourse } from '../song/course/plan.ts';
import { piece as song, type SongId } from '../song/catalog.ts';
import { store } from '../store/index.ts';
import { taughtPiece } from './pieces/index.ts';
import { isOwn, type LessonPiece, type PieceId } from './plan.ts';
import { load } from './score.ts';

const saved = (id: string) => store.pieces.find((p) => p.id === id);

/** Whether there is a lesson to open under this name. */
export const isPiece = (id: string | null): id is PieceId =>
  !!id && (isOwn(id) ? !!saved(id) : isCourse(id as SongId));
/** What to call a piece, wherever it came from. */
export function nameOf(id: PieceId) {
  const own = saved(id);
  if (own) return { title: own.title, composer: own.composer, bars: own.bars };
  if (isOwn(id)) return { title: 'A song you removed', composer: '', bars: 0 };
  return {
    title: song(id).title,
    composer: song(id).composer ?? '',
    bars: courses[id].bars,
  };
}

const lessons = new Map<PieceId, Promise<LessonPiece>>();
/** The lesson for a piece: written by hand, kept from before, or made now. */
export function lessonFor(id: PieceId) {
  let task = lessons.get(id);
  if (!task) {
    task = (async () => {
      await load(id);
      const { lessonMade } = await import('./auto/index.ts');
      return taughtPiece(id) ?? saved(id)?.lesson ?? lessonMade(id)!;
    })();
    lessons.set(id, task);
    task.catch(() => lessons.delete(id));
  }
  return task;
}
/** Start again with what is stored, after a lesson was changed or removed. */
export const forget = (id: PieceId) => lessons.delete(id);
export function useLesson(id: PieceId, diploma?: boolean) {
  const ordinary = use(lessonFor(id));
  return (diploma && workFor(id)) || ordinary;
}
