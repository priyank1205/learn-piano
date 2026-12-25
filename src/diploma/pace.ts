import { speedOf } from '../lesson/plan.ts';
import type { SectionProgress } from '../lesson/progress.ts';
import { courses, type CourseId } from '../song/course/plan.ts';

// The reference pace only bounds the optional metronome. The pulse check
// keeps its own threshold, and recital takes allow the pianist to choose.
export function practicePace(id: CourseId, tempo: number, p: SectionProgress) {
  const limit = Math.max(tempo, courses[id].tempo);
  const threshold = speedOf(tempo, 2);
  const last = p.attempts.findLast(
    (a) =>
      a.mode === 'timed' && a.piece?.step === 'beat' && a.piece.bar === undefined && a.bpm
  );
  const initial = last?.bpm
    ? Math.min(limit, Math.max(24, last.bpm - (last.piece?.good ? 0 : 4)))
    : speedOf(tempo, p.clean ? 2 : 0);
  return { limit, threshold, initial };
}
