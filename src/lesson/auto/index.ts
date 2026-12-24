import { arrangement } from '../../reading/music.ts';
import { isEdition, loadScore } from '../../song/editions/index.ts';
import type { SavedPiece } from '../../store/types.ts';
import { stores } from '../../store/db.ts';
import { isOwn, type LessonPiece, type PieceId } from '../plan.ts';
import { drillFor } from '../drills.ts';
import { hold, type Engraved } from '../score.ts';
import { fromLibrary } from './library.ts';
import { notate, type Written } from './notate.ts';
import type { RawScore } from './raw.ts';
import { teach } from './teach.ts';

// The way in to everything the app works out for itself. Loaded only when a
// piece without a hand-made lesson is opened.

const lessons = new Map<PieceId, LessonPiece>();
/** The lesson the app made, once its score has been written out. */
export const lessonMade = (id: PieceId) => lessons.get(id);

/** Write out a score and work out its lesson. */
export function make(
  id: PieceId,
  raw: RawScore
): { score: Written; lesson: LessonPiece } {
  const score = notate(raw);
  hold(id, score);
  const lesson = teach(score, { id, tempo: raw.tempo });
  // An exercise that comes out as a single note teaches nothing.
  for (const section of lesson.sections)
    section.spots = section.spots.flatMap((spot) => {
      const drills = spot.drills.filter((d) => {
        const { page, part } = drillFor(lesson, d);
        return arrangement(page, part).steps.length > 1;
      });
      return drills.length ? [{ ...spot, drills }] : [];
    });
  lessons.set(id, lesson);
  return { score, lesson };
}
export async function write(id: PieceId): Promise<Engraved> {
  if (isOwn(id)) {
    const saved = await stores.pieces.getItem<SavedPiece>(id);
    if (!saved?.score) throw new Error('This song is no longer on this device.');
    return notate(saved.score);
  }
  if (isEdition(id)) await loadScore(id);
  return make(id, fromLibrary(id)).score;
}
