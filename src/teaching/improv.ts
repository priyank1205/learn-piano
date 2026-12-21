import type { Lesson as Improv } from '../improv/lessons.ts';
import { clip, type Score } from '../improv/score.ts';
import type { Lesson } from './lesson.ts';
export function improvLesson(l: Improv, music: Score, tempo: number): Lesson {
  return {
    title: l.title,
    why: l.cue,
    action: l.tip,
    listen:
      'Echo this idea once to hear how it works. In the lesson, try a different ending of your own.',
    apply: l.question,
    notes: clip(music.example, tempo, 0, music.beats),
  };
}
