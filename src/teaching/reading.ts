import { beatLabel } from '../curriculum/patterns.ts';
import { example, type Score } from '../reading/music.ts';
import type { Lesson } from './lesson.ts';
export function readingLesson(staff: Score, bpm: number, focus?: number): Lesson {
  const { level } = staff.page;
  return {
    title: level.title,
    why: level.cue,
    action: level.tip,
    listen:
      'Follow the printed notes as they sound. Look one change ahead while the last note rings.',
    apply: level.tip,
    bpm: bpm || 64,
    notes: example(staff, bpm || 64),
    study: staff.study,
    staff,
    focus,
    details: staff.steps.map((s) => ({
      held: s.continuing,
      label: beatLabel(s.at, staff.page.meter),
    })),
  };
}
