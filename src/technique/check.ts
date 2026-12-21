import { buildGrid } from '../grade/sequence.ts';
import { withTolerances } from '../grade/types.ts';
import type { Settings } from '../store/types.ts';
import type { NormalizedEvent } from '../midi.ts';
import { graderFor } from '../grade/graders.ts';
import { nodeById } from '../tree.ts';
import {
  checkTime,
  checkNotes,
  timedSpecification,
  type Feedback,
} from '../curriculum/check.ts';
import { names } from '../curriculum/patterns.ts';
import { fingerCue, turnCue } from './music.ts';
import type { Lesson } from './course.ts';
import type { RecordOfPlay } from './plan.ts';
import { keyFor } from './plan.ts';

export interface Result extends Feedback {
  stats: Pick<RecordOfPlay, 'onTime' | 'deviation' | 'spread' | 'release'>;
}
export const releaseShare = (lesson: Lesson) =>
  Number(
    nodeById(lesson.exercise.touch === 'short' ? 'pr-articulation' : 'pr-legato-5finger')!
      .masteryThreshold.inBandShare
  );
export function specFor(l: Lesson, bpm: number, start: number, settings: Settings) {
  const s = l.exercise;
  const spec = timedSpecification(
    s,
    keyFor(l),
    'technique',
    bpm,
    start,
    settings,
    !!s.touch
  );
  if (s.touch && s.hand !== 'Both') {
    // A single-hand study forms one melodic line even with a custom split.
    spec.constraints.splitPoint = s.hand === 'Left' ? 128 : 0;
  }
  if (s.touch)
    spec.grading.legato = {
      inBandShare: releaseShare(l),
      articulation: s.touch === 'short' ? 'short' : undefined,
    };
  else if (l.chapter >= 6 || l.options?.division === 4)
    spec.grading.pass!.timingSdMsMax = Number(
      nodeById('pr-scales-ht')!.masteryThreshold.timingSdMsMax
    );
  return spec;
}
export function countInWindow(l: Lesson, bpm: number, settings: Settings) {
  const spec = specFor(l, bpm, 0, settings);
  return buildGrid(spec, withTolerances(spec.grading.tolerances)).reachMs;
}
export function timedCheck(
  l: Lesson,
  events: NormalizedEvent[],
  bpm: number,
  start: number,
  settings: Settings
): Result {
  const spec = specFor(l, bpm, start, settings);
  const grade = graderFor(spec.grading.graderId).grade(events, spec);
  const { perEvent, timingErrorMs, release } = grade;
  const exercise = l.exercise;
  const stats = {
    onTime: perEvent.filter((e) => e.status === 'on-time').length,
    deviation: timingErrorMs ? Math.round(timingErrorMs.sd) : undefined,
    spread: exercise.steps.some((s) => s.keys.length > 1)
      ? Math.round(grade.spreadMsMax ?? 0)
      : undefined,
    release,
  };
  const result = checkTime(spec, events, exercise, grade);
  const slip = perEvent.find((e) => e.status !== 'on-time');
  if (slip) {
    const trouble =
      slip.index >= 0
        ? slip.index
        : Math.max(
            0,
            exercise.steps.findLastIndex(
              (s) => start + (s.at * 60000) / bpm <= (slip.onsetTs ?? start)
            )
          );
    return { ...result, stats, trouble };
  }
  if (!grade.correct && release) {
    const trouble = Math.min(exercise.steps.length - 2, release.trouble ?? 0);
    const cue = names(exercise.steps[trouble]!.keys, exercise);
    return {
      result: 'retry',
      trouble,
      stats,
      message:
        exercise.touch === 'short'
          ? 'Listen for a short gap after ' +
            cue +
            '. Hold each key for about two fifths of the gap between attacks.'
          : 'Start at ' +
            cue +
            '. Hold it until the next key goes down, then release it straight away.',
    };
  }
  if (!grade.correct) {
    const slowest = perEvent.toSorted(
      (a, b) => Math.abs(b.timingErrorMs ?? 0) - Math.abs(a.timingErrorMs ?? 0)
    )[0]!;
    return {
      result: 'retry',
      trouble: slowest.index,
      stats,
      message:
        'Right notes. The pulse varied most around change ' +
        (slowest.index + 1) +
        '. Try that group more slowly.',
    };
  }
  return {
    ...result,
    stats,
    message:
      result.result === 'practice'
        ? 'Every change landed at ' + bpm + ' bpm. Keep this pace until it feels easy.'
        : result.message,
  };
}
export function freeCheck(
  l: Lesson,
  guided: boolean,
  corrections: number,
  miss: number
): Result {
  const study = l.exercise;
  const result = checkNotes(study, guided, corrections, miss);
  if (corrections) {
    const cue =
      turnCue(study, miss) ??
      names(study.steps[miss]!.keys, study) + ' · ' + fingerCue(study.fingers[miss]!);
    result.message = 'Change ' + (miss + 1) + ' needed a retry. ' + cue;
  } else if (study.bpm)
    result.message =
      'You found the notes in order. Take the same movement to a slow click.';
  return { ...result, stats: {} };
}
