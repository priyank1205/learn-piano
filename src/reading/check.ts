import { graded, type Signal } from '../teaching/diagnosis.ts';
import { timedSpecification } from '../curriculum/check.ts';
import { names } from '../curriculum/patterns.ts';
import { gradeSequence } from '../grade/sequence.ts';
import { evenLean, tendency, tendencyCue } from '../grade/tendency.ts';
import { pairNotes } from '../grade/legato.ts';
import { withTolerances, type EventGrade } from '../grade/types.ts';
import type { NormalizedEvent } from '../midi.ts';
import type { Settings } from '../store/types.ts';
import type { ReadingEvidence } from './levels.ts';
import { decorates, type Score } from './music.ts';

export interface Feedback {
  problem?: Signal;
  accuracy: number;
  pulse?: number;
  focus?: ReadingEvidence['focus'];
  trouble?: number;
  cue: string;
  clear: boolean;
  /** A whole written bar of attacks was missing despite a high average. */
  skippedBar?: boolean;
  /** Set when every note was off by about the same amount. */
  lean?: number;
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

/** Part of a chord is a different problem from a wrong note. Either the rest
 * came a moment later, or it never came. */
function partial(slip: EventGrade, perEvent: readonly EventGrade[], score: Score) {
  const rest = slip.expected.filter((p) => !slip.played.includes(p));
  if (!slip.played.length || !slip.played.every((p) => slip.expected.includes(p))) return;
  const later = perEvent.some(
    (e) =>
      e.status === 'extra' &&
      e.onsetTs !== null &&
      Math.abs(e.onsetTs - slip.onsetTs!) < 300 &&
      rest.every((p) => e.played.includes(p))
  );
  return later
    ? names(slip.expected, score.study) +
        ' came one after the other. Drop them at the same moment.'
    : names(rest, score.study) +
        ' was missing. Play it together with ' +
        names(slip.played, score.study) +
        '.';
}

/** The grader calls a note outside its window missing, and the late key an
 * extra. To a beginner at a slow tempo that reads as a wrong note. When the
 * right keys came less than halfway to the next note, say they were late. */
function settle(
  perEvent: readonly EventGrade[],
  score: Score,
  start: number,
  beat: number
) {
  const spare = perEvent.filter((e) => e.status === 'extra' && e.onsetTs !== null);
  const used = new Set<EventGrade>();
  const events = perEvent.map((e): EventGrade => {
    if (e.status !== 'missing') return e;
    const { at } = score.steps[e.index]!;
    const room = (n: number) => {
      const step = score.steps[e.index + n];
      return (Math.min(1, step ? Math.abs(step.at - at) : 1) / 2) * beat;
    };
    const error = (x: EventGrade) => x.onsetTs! - (start + at * beat);
    const found = spare.find(
      (x) =>
        !used.has(x) &&
        x.played.length === e.expected.length &&
        e.expected.every((p) => x.played.includes(p)) &&
        error(x) < room(1) &&
        error(x) > -room(-1)
    );
    if (!found) return e;
    used.add(found);
    const timingErrorMs = error(found);
    return {
      ...found,
      index: e.index,
      expected: e.expected,
      status: timingErrorMs < 0 ? 'early' : 'late',
      timingErrorMs,
    };
  });
  return events.filter((e) => !used.has(e));
}

/** Take out small notes and trills, which the page asks for but no beat counts.
 * The written note itself always stays in, the first time it is played. */
function counted(score: Score, events: NormalizedEvent[], start: number, beat: number) {
  if (!score.graces.length && !score.ornaments.length) return events;
  const skipped = new Set<number>();
  const used = new Set<string>();
  return events.filter((e) => {
    if (e.type !== 'on' && e.type !== 'off') return true;
    if (e.type === 'off') return !skipped.delete(e.pitch);
    const at = (e.ts - start) / beat;
    const step = score.steps.find(
      (s) => s.keys.includes(e.pitch) && Math.abs(s.at - at) * beat < 160
    );
    const key = step && step.at + '/' + e.pitch;
    if (key && !used.has(key)) {
      used.add(key);
      return true;
    }
    if (!decorates(score, e.pitch, at, 320 / beat)) return true;
    skipped.add(e.pitch);
    return false;
  });
}

export function timedFeedback(
  score: Score,
  bpm: number,
  start: number,
  raw: NormalizedEvent[],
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
  const beat = 60000 / bpm;
  const events = counted(score, raw, start, beat);
  const perEvent = settle(gradeSequence(events, spec).perEvent, score, start, beat);
  const hits = perEvent.filter(
    (e) => e.status === 'on-time' || e.status === 'early' || e.status === 'late'
  );
  // Wrong and missing events occupy their original slots. Extras add
  // another slot so a correction cannot erase the first attack.
  const accuracy = hits.length / perEvent.length;
  const pulse = hits.filter((e) => e.status === 'on-time').length / perEvent.length;
  const errors = perEvent.filter((e) => e.status !== 'on-time');
  if (accuracy >= 0.9 && pulse >= 0.85 && errors.some((e) => e.status === 'missing')) {
    const heard = new Set(
      perEvent
        .filter((e) => e.index >= 0 && e.onsetTs !== null)
        .map((e) => barOf(score, e.index))
    );
    const skipped = errors.find(
      (e) => e.status === 'missing' && !heard.has(barOf(score, e.index))
    );
    if (skipped)
      return {
        accuracy,
        pulse,
        clear: false,
        focus: 'notes',
        skippedBar: true,
        problem: {
          at: skipped.index,
          kind: 'pulse',
          evidence: 'A whole bar went by without a note registering.',
        },
        trouble: skipped.index,
        cue: 'A whole bar went by. Practise its first change, then keep the beat through it.',
      };
  }
  const slip =
    errors.find(
      (e) => accuracy < 0.9 && ['wrong', 'missing', 'extra'].includes(e.status)
    ) ?? errors[0];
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
          problem: {
            at: event.index,
            kind: 'length',
            evidence:
              names([note.pitch], score.study) +
              (short ? ' ended early.' : ' continued past its written length.'),
          },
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
  const lean = timing ? evenLean(perEvent) : undefined;
  const cue = timing
    ? expected +
      ' came ' +
      Math.round(Math.abs(slip.timingErrorMs!)) +
      ' ms ' +
      slip.status +
      '. ' +
      (habit
        ? tendencyCue(habit, lean)
        : score.steps.every((s) => Number.isInteger(s.at))
          ? 'Count the beats aloud as you play.'
          : 'Count “one and two and” aloud as you play.')
    : slip.status === 'extra'
      ? 'An extra ' + playedNames + ' sounded. Keep going without going back.'
      : slip.status === 'missing'
        ? 'Look ahead to ' + expected + ' before the beat.'
        : (partial(slip, perEvent, score) ??
          'You played ' + playedNames + '. Look for ' + expected + ' here.');
  return {
    accuracy,
    pulse,
    problem: graded(slip, lean, trouble),
    focus: timing ? 'pulse' : 'notes',
    trouble,
    clear,
    cue,
    lean,
  };
}
