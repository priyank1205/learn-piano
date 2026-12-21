import { timedSpecification } from '../curriculum/check.ts';
import { names, type Study } from '../curriculum/patterns.ts';
import { gradeSequence } from '../grade/sequence.ts';
import { tendency, tendencyCue } from '../grade/tendency.ts';
import type { NormalizedEvent } from '../midi.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import type { Take } from '../daily/music.ts';
import type { Settings } from '../store/types.ts';
import { meets, type ExamAttempt } from './plan.ts';
import type { Task } from './draw.ts';

export interface Marks {
  accuracy: number;
  pulse?: number;
  trouble?: number;
  cue: string;
}

/** One take against the click. Wrong, missing and extra attacks all count. */
export function markTimed(
  study: Study,
  key: string,
  bpm: number,
  start: number,
  events: NormalizedEvent[],
  settings: Pick<Settings, 'splitPoint' | 'legatoBandMs'>
): Marks {
  const spec = timedSpecification(study, key, 'examination', bpm, start, settings);
  const { perEvent } = gradeSequence(events, spec);
  const hits = perEvent.filter((e) => ['on-time', 'early', 'late'].includes(e.status));
  const accuracy = hits.length / perEvent.length;
  const pulse = hits.filter((e) => e.status === 'on-time').length / perEvent.length;
  const slip = perEvent.find((e) =>
    accuracy < 0.9
      ? ['wrong', 'missing', 'extra'].includes(e.status)
      : e.status !== 'on-time'
  );
  if (!slip) return { accuracy, pulse, cue: 'Every note landed with the click.' };
  const trouble =
    slip.index >= 0
      ? slip.index
      : Math.max(
          0,
          study.steps.findLastIndex(
            (s) => s.at <= ((slip.onsetTs! - start) * bpm) / 60000
          )
        );
  const target = names(slip.expected, study);
  const habit = tendency(perEvent);
  const cue =
    slip.status === 'early' || slip.status === 'late'
      ? habit
        ? tendencyCue(habit)
        : target + ' was the first note to leave the click. It came ' + slip.status + '.'
      : slip.status === 'extra'
        ? 'An extra ' + names(slip.played, study) + ' sounded. Keep going after a slip.'
        : slip.status === 'missing'
          ? 'The first gap was at ' + target + '. Look one beat ahead.'
          : 'You played ' +
            names(slip.played, study) +
            ' where ' +
            target +
            ' was written.';
  return { accuracy, pulse, trouble, cue };
}

/** Rounds of an ear paper count equally. */
export function average(rounds: readonly Marks[]): Marks {
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  const timed = rounds.flatMap((r) => (r.pulse === undefined ? [] : [r.pulse]));
  const weakest = rounds.toSorted((a, b) => a.accuracy - b.accuracy)[0]!;
  return {
    accuracy: mean(rounds.map((r) => r.accuracy)),
    pulse: timed.length ? mean(timed) : undefined,
    cue: weakest.cue,
  };
}

export function recordOf(
  task: Task,
  marks: Marks,
  take: Take | undefined,
  ts: number,
  ms: number
): ExamAttempt {
  const timed = marks.pulse !== undefined;
  return {
    key: 'exam/' + task.stage + '/' + task.paper,
    ts,
    ms,
    mode: timed ? 'timed' : 'independent',
    result: (meets(task.paper, marks.accuracy, marks.pulse)
      ? 'pass'
      : 'retry') satisfies StudyAttempt['result'],
    bpm: 'bpm' in task ? task.bpm : timed ? task.lesson.bpm : undefined,
    trouble: marks.trouble,
    exam: {
      stage: task.stage,
      paper: task.paper,
      item: task.item,
      title: task.title,
      accuracy: marks.accuracy,
      pulse: marks.pulse,
      cue: marks.cue,
      take,
    },
  };
}
