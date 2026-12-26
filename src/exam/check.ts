import { timedSpecification } from '../curriculum/check.ts';
import { names, type Study } from '../curriculum/patterns.ts';
import { gradeSequence } from '../grade/sequence.ts';
import { evenLean, tendency, tendencyCue } from '../grade/tendency.ts';
import { excerpt, listeningContext, writtenSpot, type Difficulty } from './recovery.ts';
import type { NormalizedEvent } from '../midi.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import type { Take } from '../daily/music.ts';
import type { Settings } from '../store/types.ts';
import { meets, passMarks, type ExamAttempt } from './plan.ts';
import type { Task } from './draw.ts';

export interface Marks {
  focus?: Difficulty;
  checkClock?: boolean;
  round?: number;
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
  const focus =
    slip.status === 'early' || slip.status === 'late'
      ? 'pulse'
      : slip.status === 'extra'
        ? 'extra'
        : slip.status === 'missing'
          ? 'gap'
          : slip.expected.length > 1
            ? 'chord'
            : 'pitch';
  return {
    accuracy,
    pulse,
    trouble,
    cue,
    focus,
    checkClock: focus === 'pulse' && evenLean(perEvent) !== undefined,
  };
}

/** Rounds of an ear paper count equally. */
export function average(rounds: readonly Marks[]): Marks {
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  const timed = rounds.flatMap((r) => (r.pulse === undefined ? [] : [r.pulse]));
  const accuracy = mean(rounds.map((r) => r.accuracy));
  // A round with perfect pitches can still be the one that lost the pulse.
  const rank = (r: Marks) =>
    accuracy < passMarks.ear.notes ? r.accuracy : (r.pulse ?? r.accuracy);
  const weakest = rounds.toSorted((a, b) => rank(a) - rank(b))[0]!;
  return {
    ...weakest,
    accuracy,
    pulse: timed.length ? mean(timed) : undefined,
    ...(weakest.trouble !== undefined ? { round: rounds.indexOf(weakest) } : {}),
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
  const passed = meets(task.paper, marks.accuracy, marks.pulse);
  const round = marks.round ?? 0;
  const study = task.paper === 'ear' ? task.rounds[round]!.study : task.study;
  const index = marks.trouble ?? 0;
  const bpm = 'bpm' in task ? task.bpm : timed ? task.lesson.bpm : undefined;
  const location =
    task.paper === 'ear'
      ? 'Round ' + (round + 1) + ' · Move ' + (index + 1)
      : 'Move ' + (index + 1);
  const spot = passed
    ? undefined
    : {
        ...('score' in task
          ? writtenSpot(task.score.page, study, index, marks.focus ?? 'pitch', task.bpm)
          : excerpt(study, index, marks.focus ?? 'pitch', location, bpm)),
        checkClock: marks.checkClock,
      };
  if (spot && task.paper === 'ear')
    spot.listening = listeningContext(task.rounds[round]!, spot, index);
  return {
    key: 'exam/' + task.stage + '/' + task.paper,
    ts,
    ms,
    mode: timed ? 'timed' : 'independent',
    result: (passed ? 'pass' : 'retry') satisfies StudyAttempt['result'],
    bpm,
    trouble: marks.trouble,
    exam: {
      spot,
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
