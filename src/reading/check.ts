import { timedSpecification } from '../curriculum/check.ts';
import { names } from '../curriculum/patterns.ts';
import { gradeSequence } from '../grade/sequence.ts';
import { tendency, tendencyCue } from '../grade/tendency.ts';
import { pairNotes } from '../grade/legato.ts';
import { withTolerances } from '../grade/types.ts';
import type { NormalizedEvent } from '../midi.ts';
import type { Settings } from '../store/types.ts';
import type { ReadingEvidence } from './levels.ts';
import type { Score } from './music.ts';

export interface Feedback {
  accuracy: number;
  pulse?: number;
  focus?: ReadingEvidence['focus'];
  trouble?: number;
  cue: string;
  clear: boolean;
}
export const barOf = (score: Score, index: number) =>
  score.start + Math.floor(score.steps[index]!.at / score.page.meter);

export function passesRead(
  score: Score,
  feedback: Feedback,
  source: {
    fresh: boolean;
    preview: boolean;
    silent: boolean;
    bpm?: number;
  }
) {
  const target = score.page.level.bpm;
  return (
    source.fresh &&
    !source.preview &&
    !source.silent &&
    feedback.clear &&
    score.part === 'both' &&
    score.bars === score.page.level.bars &&
    (!target || ((source.bpm ?? 0) >= target && feedback.pulse !== undefined))
  );
}

export function notesFeedback(score: Score, misses: Set<number>): Feedback {
  const trouble = misses.values().next().value;
  return {
    accuracy: 1 - misses.size / score.steps.length,
    clear: !misses.size,
    trouble,
    focus: misses.size ? 'notes' : undefined,
    cue:
      trouble === undefined
        ? 'You found every note on your first try.'
        : 'Look again at ' +
          names(score.steps[trouble]!.keys, score.study) +
          (trouble === 0
            ? '. Find that starting position before you play.'
            : '. Trace the move from the note before it.'),
  };
}

export function timedFeedback(
  score: Score,
  bpm: number,
  start: number,
  events: NormalizedEvent[],
  settings: Pick<Settings, 'splitPoint' | 'legatoBandMs'>
): Feedback {
  const spec = timedSpecification(
    score.study,
    'reading/' + score.page.level.id,
    'sight-reading',
    bpm,
    start,
    settings
  );
  const { perEvent } = gradeSequence(events, spec);
  const hits = perEvent.filter(
    (e) => e.status === 'on-time' || e.status === 'early' || e.status === 'late'
  );
  // Wrong and missing events occupy their original slots. Extras add
  // another slot so a correction cannot erase the first attack.
  const accuracy = hits.length / perEvent.length;
  const pulse = hits.filter((e) => e.status === 'on-time').length / perEvent.length;
  const errors = perEvent.filter((e) => e.status !== 'on-time');
  const slip =
    errors.find(
      (e) => accuracy < 0.9 && ['wrong', 'missing', 'extra'].includes(e.status)
    ) ?? errors[0];
  const beat = 60000 / bpm;
  const at = (ts: number) => (ts - start) / beat;
  const tolerances = withTolerances(spec.grading.tolerances);
  // Check the written long values and the silence before the next attack
  // against key releases. Ignore the tail after the last written beat.
  const played = pairNotes(events);
  for (const event of hits) {
    const step = score.steps[event.index]!;
    for (const note of score.sounds.filter((n) => n.at === step.at)) {
      const actual = played.find(
        (n) =>
          n.pitch === note.pitch &&
          n.onTs >= event.onsetTs! &&
          n.onTs <= event.onsetTs! + tolerances.chordClusterMs
      );
      if (!actual) continue;
      const end = note.at + note.duration;
      const off = actual.offTs === null ? score.study.beats : at(actual.offTs);
      const short = note.duration >= 1.5 && off < end - 0.35;
      const long = off > end + 0.45;
      if ((short || long) && accuracy >= 0.9 && pulse >= 0.85)
        return {
          accuracy,
          pulse,
          focus: 'holds',
          trouble: event.index,
          clear: false,
          cue:
            (short ? 'Keep holding ' : 'Lift ') +
            names([note.pitch], score.study) +
            (short
              ? ' for the full ' + note.duration + ' beats.'
              : ' at the end of its written value.'),
        };
    }
  }
  const clear = accuracy >= 0.9 && pulse >= 0.85;
  if (!slip) return { accuracy, pulse, clear, cue: 'Every change landed on the beat.' };
  const timing = slip.status === 'early' || slip.status === 'late';
  const trouble =
    slip.index === -1
      ? Math.max(
          0,
          score.steps.findLastIndex((s) => s.at <= at(slip.onsetTs!))
        )
      : slip.index;
  const playedNames = names(slip.played, score.study);
  const expected = names(slip.expected, score.study);
  const habit = timing ? tendency(perEvent) : undefined;
  const cue = timing
    ? expected +
      ' came ' +
      Math.round(Math.abs(slip.timingErrorMs!)) +
      ' ms ' +
      slip.status +
      '. ' +
      (habit ? tendencyCue(habit) : 'Count the subdivisions aloud.')
    : slip.status === 'extra'
      ? 'An extra ' + playedNames + ' sounded. Keep going without going back.'
      : slip.status === 'missing'
        ? 'Look ahead to ' + expected + ' before the beat.'
        : 'You played ' + playedNames + '. Look for ' + expected + ' here.';
  return { accuracy, pulse, focus: timing ? 'pulse' : 'notes', trouble, clear, cue };
}
