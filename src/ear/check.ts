import { timedSpecification } from '../curriculum/check.ts';
import { names } from '../curriculum/patterns.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import { gradeSequence } from '../grade/sequence.ts';
import { tendency, tendencyCue } from '../grade/tendency.ts';
import { gradeSet } from '../grade/set.ts';
import { decodeMessage, type NormalizedEvent } from '../midi.ts';
import type { KeyInput } from '../first/Instrument.tsx';
import type { Settings } from '../store/types.ts';
import type { Exercise } from './music.ts';
import type { EarEvidence } from './lessons.ts';

export type Result = {
  issue?: 'extra' | 'gap';
  accuracy: number;
  timing?: number;
  trouble?: number;
  focus?: EarEvidence['focus'];
  cue: string;
};

// Adapt taps for the shared timing grader only. They never enter the
// MIDI stream or the session store and cannot earn a pass.
export function previewEvent({ pitch, down, ts }: KeyInput, seq: number) {
  return decodeMessage([down ? 144 : 128, pitch, down ? 100 : 64], ts, {
    portId: 'ear-screen-preview',
    seq,
    now: () => ts,
  })!;
}

export function feedbackForKey(exercise: Exercise, i: number, played: number) {
  const keys = exercise.steps[i]!.keys;
  const closest = keys.reduce((a, b) =>
    Math.abs(a - played) <= Math.abs(b - played) ? a : b
  );
  const direction = played < closest ? 'higher' : 'lower';
  if (keys.length > 1)
    return 'Keep the shape. One of the notes needs to be ' + direction + '.';
  return (
    'You played ' +
    names([played], exercise.study) +
    '. Listen a little ' +
    direction +
    '.'
  );
}
type Calibration = Pick<Settings, 'splitPoint' | 'legatoBandMs'>;
export function assess(
  exercise: Exercise,
  events: NormalizedEvent[],
  origin: number,
  settings: Calibration,
  misses: ReadonlySet<number>,
  timed?: number
): Result {
  const { study, steps, item } = exercise;
  const spec = timedSpecification(
    study,
    'ear/' + item.lesson.id,
    'ear-training',
    timed ?? item.bpm,
    origin,
    settings
  );
  if (!timed) {
    const first = misses.values().next().value;
    // The shared set grader checks the first physical attack in recognition
    // rounds. Ordered echoes use Rehearsal's first-attempt misses per move.
    const missedSet =
      steps.length === 1 &&
      events.length &&
      !gradeSet(events, { ...spec, grading: { ...spec.grading, graderId: 'set' } })
        .correct;
    const trouble = missedSet ? 0 : first;
    if (trouble === undefined)
      return { accuracy: 1, cue: 'You found every sound on the first try.' };
    const keys = steps[trouble]!.keys;
    const target = names(keys, study);
    let cue =
      'Listen for ' +
      target +
      ' at move ' +
      (trouble + 1) +
      '. Sing it before playing again.';
    if (item.lesson.id === 'direction' || item.lesson.id === 'skip') {
      const start = item.prompt[0]!.pitch;
      const side = keys[0]! > start ? 'right' : 'left';
      cue =
        'Play ' +
        names([start], study) +
        ', then move ' +
        side +
        ' to ' +
        target +
        '. Sing the change as you go.';
    } else if (steps.length === 1) {
      // A wrong key and a chord that arrives in pieces need different advice.
      cue =
        keys.length === 1
          ? 'Sing ' + target + ' once, then find it again.'
          : first === undefined
            ? 'You found the shape. Try landing all the notes together.'
            : 'One key was outside the chord. It was ' +
              target +
              '. Play it from the bottom up and sing each note.';
    }
    return {
      accuracy: 1 - Math.max(misses.size, 1) / steps.length,
      trouble,
      focus: keys.length > 1 ? 'chord' : 'pitch',
      cue,
    };
  }
  const { perEvent } = gradeSequence(events, spec);
  const hits = perEvent.filter((e) => ['on-time', 'early', 'late'].includes(e.status));
  const accuracy = hits.length / perEvent.length;
  const timing = hits.filter((e) => e.status === 'on-time').length / perEvent.length;
  const slip = perEvent.find((e) => e.status !== 'on-time');
  if (!slip) return { accuracy, timing, cue: 'You matched the notes and the pulse.' };
  const trouble =
    slip.index < 0
      ? Math.max(
          0,
          steps.findLastIndex(
            (step) => step.at <= ((slip.onsetTs! - origin) * timed) / 60000
          )
        )
      : slip.index;
  const rhythm =
    slip.status === 'early' || slip.status === 'late' || item.lesson.id === 'pulse';
  const target = names(slip.expected, study);
  const habit = tendency(perEvent);
  const cue =
    slip.status === 'extra'
      ? 'An extra ' +
        names(slip.played, study) +
        ' sounded. Leave space before the next attack.'
      : slip.status === 'missing'
        ? 'You missed ' + target + '. Hum through that gap and keep the pulse.'
        : slip.status === 'wrong'
          ? 'You played ' + names(slip.played, study) + '. Listen for ' + target + '.'
          : target +
            ' came ' +
            Math.round(Math.abs(slip.timingErrorMs!)) +
            ' ms ' +
            slip.status +
            '. ' +
            (habit ? tendencyCue(habit) : 'Tap the pulse while you listen.');
  return {
    accuracy,
    timing,
    trouble,
    issue:
      slip.status === 'extra' ? 'extra' : slip.status === 'missing' ? 'gap' : undefined,
    focus: rhythm ? 'rhythm' : slip.expected.length > 1 ? 'chord' : 'pitch',
    cue,
  };
}

export type Conditions = {
  preview: boolean;
  assisted: boolean;
  listens: number;
  bpm?: number;
  silent: boolean;
};
export function outcome(
  exercise: Exercise,
  result: Result,
  c: Conditions
): StudyAttempt['result'] {
  const { lesson } = exercise.item;
  if (
    c.preview ||
    c.silent ||
    c.assisted ||
    exercise.bar !== undefined ||
    exercise.part !== 'full' ||
    c.listens > lesson.limit ||
    (!c.listens && lesson.limit > 0) ||
    (lesson.bpm &&
      (c.bpm === undefined || c.bpm < lesson.bpm || result.timing === undefined))
  )
    return 'practice';
  if (result.timing !== undefined)
    return result.accuracy >= 0.9 && result.timing >= 0.85 ? 'pass' : 'retry';
  return result.accuracy === 1 ? 'pass' : 'retry';
}

export function recordOf(
  exercise: Exercise,
  result: Result,
  c: Conditions,
  ts: number,
  ms: number,
  reactionMs?: number
): StudyAttempt {
  const { item, steps } = exercise;
  const status = outcome(exercise, result, c);
  return {
    key: 'ear/' + item.lesson.id,
    ts,
    ms,
    mode: status === 'practice' ? 'guided' : c.bpm ? 'timed' : 'independent',
    result: status,
    bpm: c.bpm,
    trouble: result.trouble,
    ear: {
      id: item.lesson.id,
      seed: item.seed,
      fingerprint: item.fingerprint,
      listens: c.listens,
      accuracy: result.accuracy,
      timing: result.timing,
      reactionMs,
      focus: result.focus,
      bar:
        result.trouble === undefined
          ? undefined
          : (exercise.bar ?? 0) + Math.floor(steps[result.trouble]!.at / 4),
    },
  };
}
