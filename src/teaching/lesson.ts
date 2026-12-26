import { Note } from 'tonal';
import type { ClipNote } from '../audio/index.ts';
import { names, type Study } from '../curriculum/patterns.ts';
import type { Score } from '../reading/music.ts';

export type Preferences = {
  previous?: {
    ts: number;
    title: string;
    label: string;
    outcome: import('./returns.ts').Outcome;
  }[];
  checks?: import('./returns.ts').Check[];
  automatic?: boolean;
  places?: Record<string, { phrase: string; index: number }>;
};
export type Detail = { finger?: string; hint?: string; held?: number[]; label?: string };
export interface Lesson {
  forGroup?: (
    start: number,
    end: number
  ) => Pick<Lesson, 'why' | 'action' | 'listen' | 'apply'>;
  title: string;
  why: string;
  action: string;
  listen: string;
  apply: string;
  notes: ClipNote[];
  compare?: { title: string; notes: ClipNote[]; cue: string };
  study?: Study;
  staff?: Score;
  bpm?: number;
  showStaff?: boolean;
  joined?: boolean;
  details?: Detail[];
  focus?: number;
  prior?: boolean;
  separate?: boolean;
}
export type Step = Detail & { at: number; keys: number[] };
export function attacks(notes: ClipNote[], details: Detail[] = []): Step[] {
  const groups = new Map<number, Set<number>>();
  for (const note of notes) {
    const at = Math.round(note.at * 10000) / 10000;
    if (!groups.has(at)) groups.set(at, new Set());
    groups.get(at)!.add(note.pitch);
  }
  return [...groups]
    .sort(([a], [b]) => a - b)
    .map(([at, keys], i) => ({
      at,
      keys: [...keys].sort((a, b) => a - b),
      ...details[i],
    }));
}

export function source(
  lesson: Lesson,
  place?: NonNullable<Preferences['places']>[string]
) {
  const steps = attacks(lesson.notes, lesson.details);
  // Regenerated examples and different hand selections must never share a bookmark.
  const unit = steps[1] ? steps[1].at - steps[0]!.at : 1;
  const phrase = steps
    .map((s) => s.keys.join('.') + '@' + Math.round(((s.at - steps[0]!.at) * 100) / unit))
    .join('/');
  const saved = place?.phrase === phrase ? place.index : undefined;
  const focus = Math.max(
    0,
    Math.min(
      steps.length - 1,
      (lesson.prior ? saved : undefined) ?? lesson.focus ?? saved ?? 0
    )
  );
  return { steps, phrase, focus, saved };
}
export function excerpt(
  notes: ClipNote[],
  steps: Step[],
  start: number,
  end: number,
  rate = 1
) {
  const from = steps[start]!.at;
  const until = steps[end]?.at ?? Infinity;
  return notes
    .filter((n) => n.at >= from - 0.0001 && n.at < until - 0.0001)
    .map((n) => ({
      ...n,
      at: Math.max(0, n.at - from) / rate,
      duration: Math.min(n.duration, until - n.at) / rate,
    }));
}
export function landmark(key: number) {
  const pc = Note.get(Note.fromMidiSharps(key)).pc;
  const spot: Record<string, string> = {
    C: 'the white key just left of two black keys',
    D: 'the white key between two black keys',
    E: 'the white key just right of two black keys',
    F: 'the white key just left of three black keys',
    G: 'the white key between the first two of three black keys',
    A: 'the white key between the last two of three black keys',
    B: 'the white key just right of three black keys',
    'C#': 'the first black key in a pair',
    'D#': 'the second black key in a pair',
    'F#': 'the first black key in a group of three',
    'G#': 'the middle black key in a group of three',
    'A#': 'the last black key in a group of three',
  };
  return spot[pc]!;
}
export function correction(wrong: number, keys: number[], study?: Study) {
  const target = keys.reduce((a, b) =>
    Math.abs(b - wrong) < Math.abs(a - wrong) ? b : a
  );
  const distance = Math.abs(target - wrong);
  const direction = target > wrong ? 'right' : 'left';
  const name = names([target], study);
  const whites =
    distance === 2 &&
    !Note.get(Note.fromMidi(wrong)).alt &&
    !Note.get(Note.fromMidi(target)).alt;
  const move = whites
    ? 'Move one white key ' + direction + ' to '
    : distance === 12
      ? 'Go one octave ' + direction + ' to '
      : distance === 1
        ? 'Move one key ' + direction + ' to '
        : distance <= 4
          ? 'Count ' + distance + ' keys ' + direction + ', including black keys, to '
          : 'Look ' + direction + ' for ';
  return (
    'You played ' +
    names([wrong], study) +
    '. ' +
    move +
    name +
    ', ' +
    landmark(target) +
    '.'
  );
}
export function describe(step: Step, previous?: Step, study?: Study) {
  const { keys } = step;
  const name = (p: number[]) => names(p, study);
  if (step.hint) return step.hint;
  if (!previous)
    return keys.length > 1
      ? 'Find the outside notes first, ' +
          name([keys[0]!, keys.at(-1)!]) +
          '. Sound the whole shape together.'
      : 'Find ' +
          name(keys) +
          (keys[0] === 60 ? ' (middle C)' : '') +
          ', ' +
          landmark(keys[0]!) +
          '.';
  const same = keys.filter((k) => previous.keys.includes(k)),
    added = keys.filter((k) => !same.includes(k));
  if (!added.length && keys.length === previous.keys.length)
    return (
      'Let the ' +
      (keys.length === 1 ? 'key rise' : 'keys rise') +
      ' before you play ' +
      name(keys) +
      ' again. Keep your fingertips close.'
    );
  if (same.length && added.length)
    return (
      'Stay over ' +
      name(same) +
      '. Find ' +
      name(added) +
      ', then play the whole shape together.'
    );
  if (keys.length > 1)
    return (
      'Land the bottom note, ' +
      name([keys[0]!]) +
      ', in your mind first. Add the upper notes in one sound.'
    );
  if (same.length) return 'Let the other notes go. Play ' + name(keys) + ' again.';
  const delta = keys[0]! - previous.keys.at(-1)!;
  if (previous.keys.length > 1)
    return 'Let the shape go. Find ' + name(keys) + ', ' + landmark(keys[0]!) + '.';
  const dir = delta > 0 ? 'right' : 'left';
  if (Math.abs(delta) === 1)
    return 'Move to the very next key on the ' + dir + '. There’s no key in between.';
  if (Math.abs(delta) <= 4)
    return 'Look ' + dir + ' for ' + name(keys) + '. It’s ' + landmark(keys[0]!) + '.';
  return (
    'Look ' + dir + ' to ' + name(keys) + ' before moving. Land silently once, then play.'
  );
}

// Give one descriptive observation. Untimed practice has no tempo goal. Compare
// neighbouring durations relative to the learner's own pace, allowing written rests.
export function listenBack(
  steps: Step[],
  played: ClipNote[],
  lesson: Lesson,
  midi: boolean
) {
  if (
    steps.length !== played.length ||
    steps.some((s, i) => s.keys.length !== 1 || s.keys[0] !== played[i]?.pitch)
  )
    return;
  if (lesson.joined && midi) {
    const gap = played.findIndex(
      (n, i) => i > 0 && n.at - played[i - 1]!.at - played[i - 1]!.duration > 0.09
    );
    if (gap > 0)
      return {
        kind: 'release' as const,
        at: gap,
        tip:
          'There was a little silence before ' +
          names(steps[gap]!.keys, lesson.study) +
          '. Let the previous key rise as this one goes down. Try the pair without pedal.',
      };
  }
  if (steps.length < 4) return;
  const ratios = steps
    .slice(1)
    .map((step, i) => (played[i + 1]!.at - played[i]!.at) / (step.at - steps[i]!.at));
  const typical = [...ratios].sort((a, b) => a - b)[Math.floor(ratios.length / 2)]!;
  const longest = Math.max(...ratios);
  const at = ratios.indexOf(longest) + 1;
  if (
    typical > 0 &&
    longest > 1.8 * typical &&
    played[at]!.at - played[at - 1]!.at > 0.55
  ) {
    return {
      kind: 'pulse' as const,
      at,
      tip:
        'You took extra time before ' +
        names(steps[at]!.keys, lesson.study) +
        '. If that pause was unplanned, look at the landing while the previous note sounds.',
    };
  }
}

// Contrasts keep the musical material fixed and change one audible feature.
export function contrast(notes: ClipNote[], joined = false): Lesson['compare'] {
  const steps = attacks(notes);
  if (joined)
    return {
      title: 'With space',
      notes: notes.map((n) => ({ ...n, duration: n.duration * 0.45 })),
      cue: 'Hear the little silence between the notes. Now play the joined version again.',
    };
  if (steps.length && steps.every((s) => s.keys.length > 1)) {
    const bass = new Map(steps.map((s) => [s.at, s.keys[0]]));
    return {
      title: 'Bottom line',
      notes: notes.filter((n) => bass.get(Math.round(n.at * 10000) / 10000) === n.pitch),
      cue: 'Sing the lowest line as you listen to the full chords again.',
    };
  }
}

// The three listening aids deliberately isolate a single feature. No synthetic
// playback is ever sent through the user's MIDI subscription.
export function rhythmOnly(steps: Step[], rate: number): ClipNote[] {
  return steps.map((s, i) => ({
    pitch: 60,
    at: (s.at - steps[0]!.at) / rate,
    duration: Math.min(0.2, (((steps[i + 1]?.at ?? s.at + 1) - s.at) * 0.6) / rate),
  }));
}
export function unpack(keys: number[]): ClipNote[] {
  const single = keys.map((pitch, i) => ({ pitch, at: i * 0.55, duration: 0.48 }));
  return [
    ...single,
    ...keys.map((pitch) => ({ pitch, at: keys.length * 0.55 + 0.25, duration: 1.1 })),
  ];
}
export function handoff(steps: Step[], point: number, lesson: Lesson) {
  const current = steps[point]!,
    prev = steps[point - 1];
  const name = (keys: number[]) => names(keys, lesson.study);
  if (current.keys.length > 1) {
    const same = prev?.keys.filter((k) => current.keys.includes(k));
    if (same?.length && same.length < current.keys.length)
      return (
        'Keep your fingers above ' +
        name(same) +
        '. Fit the other notes around them and listen for one clean attack.'
      );
    return (
      'Play ' +
      name(current.keys) +
      ' from the bottom up. Let go, then land all the notes together.'
    );
  }
  if (prev?.keys.length === 1) {
    if (prev.keys[0] === current.keys[0])
      return (
        'Let ' +
        name(current.keys) +
        ' rise completely between the two sounds. Count the space as carefully as the notes.'
      );
    return (
      'Find ' +
      name(current.keys) +
      ' silently. Go back to ' +
      name(prev.keys) +
      ' and play the pair in one motion.'
    );
  }
  return describe(current, prev, lesson.study);
}
