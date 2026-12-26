import { graded, type Signal } from '../teaching/diagnosis.ts';
import { evenLean, tendency, tendencyCue } from '../grade/tendency.ts';
import { graderFor } from '../grade/graders.ts';
import {
  DEFAULT_TOLERANCES,
  withTolerances,
  type DrillInstance,
} from '../grade/types.ts';
import type { NormalizedEvent } from '../midi.ts';
import type { Settings } from '../store/types.ts';
import { names, type Study } from './patterns.ts';
import { studyKey, type Lesson } from './syllabus.ts';
import type { StudyAttempt } from './progress.ts';

type Calibration = Pick<Settings, 'splitPoint' | 'legatoBandMs'>;
export function specification(
  lesson: Lesson,
  index: number,
  bpm: number,
  start: number,
  settings: Calibration
): DrillInstance {
  const study = lesson.studies[index]!;
  return timedSpecification(
    study,
    studyKey(lesson, index),
    'curriculum',
    bpm,
    start,
    settings,
    lesson.kind === 'legato'
  );
}

export function timedSpecification(
  study: Study,
  itemId: string,
  drillId: string,
  bpm: number,
  start: number,
  settings: Calibration,
  legato = false
): DrillInstance {
  const shortest = study.steps.reduce(
    (gap, step, i, all) => Math.min(gap, i ? step.at - all[i - 1]!.at : Infinity),
    Infinity
  );
  return {
    itemId,
    drillId,
    nodeIds: [],
    constraints: { splitPoint: settings.splitPoint },
    promptReadyAt: start,
    gridStartMs: start,
    expected: {
      tempoBpm: bpm,
      events: study.steps.map((step) => ({ atBeat: step.at, pitches: step.keys })),
    },
    grading: {
      graderId: legato ? 'legato' : 'sequence',
      pass: { noteAccuracy: 1 },
      legato: legato ? { inBandShare: 0.5 } : undefined,
      tolerances: {
        legatoBandMs: settings.legatoBandMs,
        chordClusterMs: Math.min(
          DEFAULT_TOLERANCES.chordClusterMs,
          ((shortest * 60000) / bpm) * 0.72
        ),
      },
    },
  };
}

export interface Feedback {
  problem?: Signal;
  result: StudyAttempt['result'];
  message: string;
  trouble?: number;
  /** Set when every note was off by about the same amount. */
  lean?: number;
}
export function checkTime(
  spec: DrillInstance,
  events: NormalizedEvent[],
  study: Study,
  result = graderFor(spec.grading.graderId).grade(events, spec)
): Feedback {
  const slip = result.perEvent.find((e) => e.status !== 'on-time');
  const bpm = spec.expected.tempoBpm!;
  if (!slip && result.correct) {
    const slow = bpm < (study.bpm ?? 0);
    return {
      result: slow ? 'practice' : 'pass',
      message:
        'Every change on time at ' +
        bpm +
        ' bpm.' +
        (slow ? ' Build up to ' + study.bpm + ' bpm to pass.' : ''),
    };
  }
  if (!slip) {
    const index = result.release?.trouble ?? 0;
    const line = result.noteOverlapMs?.find((l) => l.transitions[index] !== undefined);
    const overlap = line?.transitions[index];
    const limit = Math.max(...withTolerances(spec.grading.tolerances).legatoBandMs);
    const held = overlap !== undefined && overlap > limit;
    const at = index + 1;
    return {
      result: 'retry',
      trouble: at,
      problem: {
        at,
        kind: held ? 'overlap' : 'release',
        evidence:
          overlap === undefined
            ? 'The written joins need another try.'
            : overlap < 0
              ? 'A ' + Math.round(-overlap) + ' ms gap opened between these notes.'
              : 'These notes overlapped by ' + Math.round(overlap) + ' ms.',
      },
      message: held
        ? 'The attacks landed on time. Release the earlier key sooner to keep the line clear.'
        : 'The notes landed on time. Overlap at least half the changes briefly, then let go.',
    };
  }
  if (slip.status === 'extra')
    return {
      result: 'retry',
      problem: graded(
        slip,
        undefined,
        result.perEvent.findLast(
          (e) => e.index >= 0 && e.onsetTs !== null && e.onsetTs <= slip.onsetTs!
        )?.index
      ),
      message:
        'An extra ' + names(slip.played, study) + ' sounded. Keep the same steady pulse.',
    };
  const timing = slip.status === 'early' || slip.status === 'late';
  const key = names(slip.expected, study);
  const habit = timing ? tendency(result.perEvent) : undefined;
  const lean = timing ? evenLean(result.perEvent) : undefined;
  return {
    result: 'retry',
    trouble: slip.index,
    problem: graded(slip, lean),
    lean,
    message:
      'Change ' +
      (slip.index + 1) +
      ' · ' +
      key +
      (timing
        ? ' came ' +
          Math.round(Math.abs(slip.timingErrorMs!)) +
          ' ms ' +
          slip.status +
          '.' +
          (habit ? ' ' + tendencyCue(habit, lean) : '')
        : slip.status === 'wrong'
          ? ' was the target. You played ' + names(slip.played, study) + '.'
          : ' was missing. Try the notes around it slowly.'),
  };
}

/** Slips a path study forgives. Short studies have to be exact. Longer ones
 * follow the stage exams: 90% of the notes right and 85% on time. */
export function allowance(changes: number) {
  return {
    notes: changes >= 10 ? Math.floor(changes * 0.1) : 0,
    slips: changes >= 5 ? Math.max(1, Math.floor(changes * 0.15)) : 0,
  };
}

/** The path’s own check. One late note in a long study shouldn’t cost the
 * whole pass, but it’s still named so it can be worked on. */
export function checkStudy(
  spec: DrillInstance,
  events: NormalizedEvent[],
  study: Study
): Feedback {
  const grade = graderFor(spec.grading.graderId).grade(events, spec);
  const strict = checkTime(spec, events, study, grade);
  if (strict.result !== 'retry') return strict;
  const slips = grade.perEvent.filter((e) => e.status !== 'on-time');
  const wrong = slips.filter((e) => e.status !== 'early' && e.status !== 'late');
  const allowed = allowance(study.steps.length);
  // Joining the notes is the point of a legato study, so it has to be met.
  const joined = spec.grading.graderId !== 'legato' || grade.correct;
  if (
    !slips.length ||
    !joined ||
    wrong.length > allowed.notes ||
    slips.length > allowed.slips
  )
    return strict;
  const bpm = spec.expected.tempoBpm!;
  const slow = bpm < (study.bpm ?? 0);
  return {
    ...strict,
    result: slow ? 'practice' : 'pass',
    message:
      (slow
        ? 'Good at ' + bpm + ' bpm. Build up to ' + study.bpm + ' bpm to pass. '
        : 'A pass at ' + bpm + ' bpm. ') +
      'One to watch: ' +
      strict.message,
  };
}

export function checkNotes(
  study: Study,
  guided: boolean,
  corrections: number,
  lastMiss: number
): Feedback {
  if (corrections)
    return {
      result: guided ? 'practice' : 'retry',
      trouble: lastMiss,
      message:
        'You found every note. Try change ' +
        (lastMiss + 1) +
        ' again without a correction.',
    };
  if (guided || study.bpm)
    return {
      result: 'practice',
      message: study.bpm
        ? 'You have the notes. Try the count-in at ' + study.bpm + ' bpm.'
        : 'Now play the same phrase without the key lights.',
    };
  return { result: 'pass', message: 'You played the whole phrase independently.' };
}

export function keyboardFor(study: Study) {
  const keys = study.steps.flatMap((s) => s.keys);
  return keyboardRange(Math.min(...keys), Math.max(...keys));
}

export function keyboardRange(low: number, high: number) {
  // Full-score studies may be set to the written 88-key range.
  const bottom = low < 36 ? 21 : 36;
  const top = high > 96 ? 108 : 96;
  while (high - low < 16) {
    low = Math.max(bottom, low - 1);
    high = Math.min(top, high + 1);
  }
  if (names([low]).includes('♯')) low--;
  if (names([high]).includes('♯')) high++;
  const whites = Array.from({ length: high - low + 1 }, (_, i) => low + i).filter(
    (k) => !names([k]).includes('♯')
  );
  // Include neighbouring notes as well as the correct answers on ear tests.
  const letters = "awsedftgyhujkolp;'/zxcvbnm,.[1234567890-]=q";
  const bindings: Record<number, string> = {};
  // A four-octave ledger exercise exceeds the shortcut row. Keep every
  // white key reachable before assigning the remaining accidentals.
  const range = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  const order =
    range.length > letters.length
      ? [...whites, ...range.filter((k) => !whites.includes(k))]
      : range;
  order.forEach((k, i) => {
    if (letters[i]) bindings[k] = letters[i]!;
  });
  return { range: [low, high] as [number, number], whites: whites.length, bindings };
}
