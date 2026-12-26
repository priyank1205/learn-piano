import { Note } from 'tonal';
import { pitch } from '../curriculum/patterns.ts';
import { passage } from '../song/course/music.ts';
import type { CourseId } from '../song/course/plan.ts';
import { isEdition, loadScore } from '../song/editions/index.ts';
import { stores } from '../store/db.ts';
import type { SavedPiece } from '../store/types.ts';
import { isOwn, type PieceId } from './plan.ts';
import { type Engraved, isEngraved } from './score.ts';
import { fromLibrary } from './auto/library.ts';
import { notate } from './auto/notate.ts';

// The engraved lessons have their own spacing, slurs, hand assignments and
// occasionally a different pickup. Keep the engraving. At each changed attack
// look up its actual pitches in the supplied full score. Two written octave
// notes may have shared a single key in the practice copy.
function restore(id: CourseId, copy: Engraved): Engraved {
  const marks = [...copy.marks];
  for (const bar of copy.moved) {
    const i = bar - copy.first;
    const line = copy.marks[i]!;
    const { steps } = passage(id, { from: bar, to: bar }, 'together', false);
    const restored = line.map((m) => ({ ...m, names: [...m.names] }));
    for (const step of steps) {
      const outer = step.keys.filter((n) => n < 36 || n > 96);
      // The engraved climb moves a whole right-hand figure, including
      // some notes within the 61-key compass.
      const group = id === 'fur-elise' && bar === 101;
      const targets = group ? step.right : outer;
      for (const key of targets) {
        const folded = key + (key < 36 ? (key < 24 ? 24 : 12) : -12);
        const candidates = restored
          .filter((m) => m.names.some((n) => pitch(n) === folded) && !m.tie)
          .sort(
            (a, b) =>
              Math.abs(a.tick / copy.unit - step.beat) -
              Math.abs(b.tick / copy.unit - step.beat)
          );
        const mark = candidates[0];
        if (!mark)
          throw new Error('Could not match bar ' + bar + ' to the original score.');
        const old = mark.names.find((n) => pitch(n) === folded)!;
        const name = Note.transpose(
          old,
          key > folded ? '8P' : key - folded === -24 ? '-15P' : '-8P'
        );
        if (
          step.keys.includes(folded) &&
          !candidates.some((m) => m !== mark && m.tick === mark.tick)
        ) {
          mark.names.push(name);
          mark.names.sort((a, b) => pitch(a) - pitch(b));
        } else mark.names[mark.names.indexOf(old)] = name;
        // The original reach may need a different fingering.
        delete mark.fingers;
        delete mark.hint;
      }
    }
    marks[i] = restored;
  }
  return { ...copy, marks, moved: [] };
}

export async function original(id: PieceId, copy: Engraved): Promise<Engraved> {
  if (!copy.moved.length) return copy;
  if (isOwn(id)) {
    const saved = await stores.pieces.getItem<SavedPiece>(id);
    if (!saved?.score) throw new Error('Original score unavailable.');
    return notate(saved.score, false);
  }
  if (isEdition(id)) await loadScore(id);
  if (isEngraved(id)) return restore(id, copy);
  return notate(fromLibrary(id), false);
}
