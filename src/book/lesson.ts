import { beatLabel } from '../curriculum/patterns.ts';
import { example, type Score } from '../reading/music.ts';
import type { Lesson } from '../teaching/lesson.ts';
import { fingerCue } from '../technique/music.ts';
import type { Tune } from './tunes.ts';

/** The printed fingers for one moment in the score, if it has any. */
export function fingersAt(score: Score, at: number) {
  const { meter, unit } = score.page;
  const guide: { left?: string; right?: string } = {};
  for (const m of score.marks)
    if (m.fingers && (m.bar - score.start) * meter + m.tick / unit === at)
      guide[m.staff === 'treble' ? 'right' : 'left'] = m.fingers;
  return guide.left || guide.right ? fingerCue(guide) : undefined;
}

export function tuneLesson(
  tune: Pick<Tune, 'title' | 'idea' | 'tip'>,
  score: Score,
  bpm: number,
  focus?: number
): Lesson {
  return {
    title: tune.title,
    why: tune.idea,
    action: tune.tip,
    listen: 'Hum the tune as it plays. Notice which notes are long and which are short.',
    apply: tune.tip,
    bpm,
    notes: example(score, bpm),
    study: score.study,
    staff: score,
    focus,
    details: score.steps.map((s) => ({
      held: s.continuing,
      label: beatLabel(s.at, score.page.meter),
      finger: fingersAt(score, s.at),
    })),
  };
}
