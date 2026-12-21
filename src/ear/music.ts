import { Chord, Note, Scale } from 'tonal';
import type { ClipNote } from '../audio/index.ts';
import { CORE_INTERVALS } from '../drills/earId.ts';
import { stableHash } from '../drills/hash.ts';
import { intervalName, INTERVAL_NAMES } from '../theory.ts';
import { names, pitch, type Study } from '../curriculum/patterns.ts';
import { piece } from '../song/catalog.ts';
import type { Lesson } from './lessons.ts';

export type Part = 'full' | 'melody' | 'left';
type Sound = { at: number; duration: number; pitch: number; part: Exclude<Part, 'full'> };
const note = (
  name: string,
  at: number,
  duration = 1,
  part: Sound['part'] = 'melody'
): Sound => ({ pitch: pitch(name), at, duration, part });
const raised = (name: string, interval: string) => Note.transpose(name, interval);
function chord(root: string, type = 'M', inversion = 0) {
  const stack = Chord.get(type).intervals.map((distance) => raised(root, distance));
  for (let i = 0; i < inversion; i++) stack.push(raised(stack.shift()!, '8P'));
  return stack;
}
const block = (stack: string[], at: number, duration: number) =>
  stack.map((name) => note(name, at, duration, 'left'));
function random(seed: number) {
  return <T>(values: readonly T[]) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return values[Math.floor((seed / 2 ** 32) * values.length)]!;
  };
}

const white = ['C4', 'D4', 'E4', 'F4', 'G4'];
const colours = {
  M: 'major',
  m: 'minor',
  dim: 'diminished',
  aug: 'augmented',
  maj7: 'major seventh',
  m7: 'minor seventh',
  '7': 'dominant seventh',
  m7b5: 'half-diminished seventh',
  dim7: 'diminished seventh',
};
const solfege = ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti'];
const numerals = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
const qualities = ['M', 'm', 'm', 'M', 'M', 'm', 'dim'];
const loops = [
  [0, 4, 5, 3],
  [0, 5, 3, 4],
  [5, 3, 0, 4],
  [0, 3, 4, 0],
  [3, 4, 2, 5],
  [1, 4, 0, 0],
  [0, 2, 3, 4],
  [5, 4, 3, 0],
];
// The register follows the root, keeping the melody above the triads.
// I, IV and V are also the shapes used in the final song.
function keyOf(home: string) {
  const scale = Scale.get(home + ' major').notes;
  const lower = scale.map((n, i) => raised(n, i < 3 ? '-8P' : '-15P'));
  return { scale, lower, triad: (i: number) => chord(lower[i]!, qualities[i]) };
}
function accompaniment(home: string, pattern: number[], broken: boolean) {
  const { triad } = keyOf(home);
  return pattern.flatMap((degree, bar) => {
    const tones = triad(degree);
    return broken
      ? [0, 2, 1, 2].map((index, beat) => note(tones[index]!, 4 * bar + beat, 1, 'left'))
      : block(tones, 4 * bar, 4);
  });
}
function twinkle(home: string) {
  const { scale } = keyOf(home);
  const opening = [
    [0, 0, 4, 4],
    [5, 5, 4],
    [3, 3, 2, 2],
    [1, 1, 0],
  ];
  const bridge = [
    [4, 4, 3, 3],
    [2, 2, 1],
  ];
  // Two beats per melody note gives each pair a bar of its own.
  const melody = [...opening, ...bridge, ...bridge, ...opening].flatMap((line, i) =>
    line.map((degree, j) =>
      note(scale[degree]!, i * 8 + j * 2, line.length === 3 && j === 2 ? 4 : 2)
    )
  );
  const chords = [0, 0, 3, 0, 3, 0, 4, 0];
  const middle = [0, 3, 0, 4];
  return [
    ...melody,
    ...accompaniment(home, [...chords, ...middle, ...middle, ...chords], true),
  ];
}

const homes = [
  'C4',
  'Db4',
  'D4',
  'Eb4',
  'E4',
  'F4',
  'F#4',
  'G4',
  'Ab3',
  'A3',
  'Bb3',
  'B3',
];

// The same harmonic material can be heard as a single voice, a chord
// progression or an entire arrangement. Keep the fifth out of the
// left-hand shells so every voicing fits within a seventh.
function unfamiliar(id: Lesson['id'], pick: ReturnType<typeof random>) {
  const home = pick(homes);
  const minor = id === 'minor' || pick([true, false]);
  const scale = Scale.get(home + (minor ? ' harmonic minor' : ' major')).notes;
  const anchor = 'Home · ' + home + (minor ? ' minor' : ' major');
  const progression = minor
    ? pick([
        [0, 3, 4, 0],
        [5, 3, 4, 0],
        [3, 0, 4, 0],
      ])
    : pick([
        [0, 1, 4, 0],
        [5, 1, 4, 0],
        [3, 1, 4, 0],
        [0, 3, 4, 0],
      ]);
  const qualities = minor
    ? ['m7', '', '', 'm7', '7', 'maj7']
    : ['maj7', 'm7', '', 'maj7', '7', 'm7'];
  const tones = (degree: number) =>
    chord(raised(scale[degree]!, '-8P'), qualities[degree]);
  if (id === 'minor') {
    const reference = [0, 4, 0].flatMap((degree, i) =>
      block(tones(degree).slice(0, 3), i - 4, 1)
    );
    // End with the leading note below the tonic, in the same register
    // as the opening note. Reference chords precede the response grid.
    const degrees = [0, pick([1, 2]), 2, pick([3, 4]), pick([2, 3]), 1, 6, 0];
    const answer = degrees.map((d, i) =>
      note(d === 6 ? raised(scale[d]!, '-8P') : scale[d]!, i, 1)
    );
    return {
      prompt: [...reference, ...answer],
      answer,
      anchor,
      reveal: 'Harmonic minor · ' + degrees.map((d) => d + 1).join('  '),
      beats: 8,
    };
  }
  const harmony: Sound[] = [];
  const melody: Sound[] = [];
  const symbols: string[] = [];
  for (const [bar, degree] of progression.entries()) {
    const at = bar * 4;
    const stack = tones(degree);
    const [root, third, fifth, seventh] = stack as [string, string, string, string];
    const name = Note.get(scale[degree]!).pc;
    if (id === 'inside') {
      harmony.push(...block([root, raised(root, '8P')], at, 4));
      const pair = pick([
        [third, fifth],
        [fifth, third],
      ]);
      melody.push(...pair.map((n, i) => note(n, at + 2 * i, 2)));
      symbols.push(name + (qualities[degree] === 'm7' ? 'm' : ''));
      continue;
    }
    symbols.push(name + qualities[degree]);
    harmony.push(...block([root, third, seventh], at, 4));
    // Variations on two short motifs. An offbeat attack carries
    // through a numbered beat, then resolves onto a chord tone.
    const high = (n: string) => raised(n, '8P');
    const shape =
      bar === 3
        ? [third, third, root]
        : pick([
            [third, fifth, third],
            [root, third, fifth],
            [fifth, third, root],
          ]);
    const rhythm = pick([
      [0.5, 1.5, 2],
      [1.5, 1, 1.5],
      [1, 1.5, 1.5],
    ]);
    let onset = at;
    for (const [j, n] of shape.entries()) {
      melody.push(note(high(n), onset, rhythm[j]!));
      onset += rhythm[j]!;
    }
  }
  const prompt = [...harmony, ...melody];
  const answer = id === 'changes' ? harmony : id === 'arrange' ? prompt : melody;
  return { prompt, answer, anchor, reveal: symbols.join('  →  '), beats: 16 };
}

export function generate(lesson: Lesson, seed: number) {
  const { id } = lesson;
  const pick = random(seed);
  let prompt: Sound[] = [];
  let answer: Sound[];
  let beats = 4;
  let anchor: string;
  let reveal: string;
  let bpm = lesson.bpm ?? 84;
  // Every prompt in a lesson has the same keyboard extent. Cropping a
  // keyboard around an unknown pitch gives the answer away.
  let range: [number, number];
  if (['minor', 'inside', 'changes', 'offbeat', 'arrange'].includes(id)) {
    ({ prompt, answer, anchor, reveal, beats } = unfamiliar(id, pick));
    range =
      id === 'minor'
        ? [53, 76]
        : id === 'inside'
          ? [43, 76]
          : id === 'changes'
            ? [43, 79]
            : id === 'offbeat'
              ? [53, 84]
              : [43, 84];
  } else if (id === 'direction' || id === 'skip') {
    const start = pick(white);
    const sign = pick([1, -1]);
    const span = id === 'direction' ? 1 : pick([1, 2]);
    const ladder = ['A3', 'B3', ...white, 'A4', 'B4'];
    const end = ladder[ladder.indexOf(start) + sign * span]!;
    anchor = 'Start · ' + start;
    reveal =
      (span === 1 ? 'One white key' : 'Two white keys') +
      (sign > 0 ? ' higher' : ' lower');
    prompt = [note(start, 0), note(end, 1)];
    answer = [note(end, 0)];
    range = [53, 72];
  } else if (id === 'distance' || id === 'interval' || id === 'pair') {
    const start = pick(['C4', 'D4', 'Eb4', 'E4', 'F4', 'G4', 'Ab4', 'A4', 'Bb4']);
    const interval = pick(
      id === 'distance' ? CORE_INTERVALS : Object.keys(INTERVAL_NAMES)
    );
    const down = id === 'interval' && pick([false, true]);
    const end = raised(start, down ? '-' + interval.slice(1) + interval[0] : interval);
    prompt =
      id === 'pair'
        ? [note(start, 0, 2), note(end, 0, 2)]
        : [note(start, 0), note(end, 1)];
    answer = [note(end, 0)];
    anchor = (id === 'pair' ? 'Lower note · ' : 'Start · ') + start;
    reveal = intervalName(interval) + (down ? ' down' : ' up');
    range = [48, 84];
  } else if (id === 'pulse') {
    const lengths = pick([
      [1, 1, 1, 1],
      [0.5, 0.5, 1, 1, 1],
      [1, 0.5, 0.5, 1, 1],
      [1, 1, 0.5, 0.5, 1],
      [2, 1, 1],
      [1, 2, 1],
      [1, 1, 2],
      [0.5, 0.5, 1, 0.5, 0.5, 1],
    ]);
    let time = 0;
    answer = lengths.map((d) => {
      const n = note('C4', time, d * 0.7);
      time += d;
      return n;
    });
    reveal = answer.map((n) => (n.at % 1 ? '&' : n.at + 1)).join('  ');
    anchor = 'One key · C4';
    range = [53, 72];
  } else if (['third', 'triad', 'inversion', 'seventh'].includes(id)) {
    const root = pick(['C4', 'D4', 'E4', 'F4', 'G4', 'A3', 'Bb3', 'Eb4']);
    const type = pick<keyof typeof colours>(
      id === 'third' || id === 'inversion'
        ? ['M', 'm']
        : id === 'seventh'
          ? ['maj7', '7', 'm7', 'm7b5', 'dim7']
          : ['M', 'm', 'dim', 'aug']
    );
    const inv = id === 'inversion' ? pick([0, 1, 2]) : 0;
    const tones = chord(root, type, inv);
    prompt = block(tones, 0, 2);
    answer = id === 'third' ? [note(tones[1]!, 0)] : prompt;
    anchor = (id === 'inversion' ? 'Root · ' : 'Bottom · ') + root;
    reveal =
      Note.get(root).pc +
      ' ' +
      colours[type] +
      (id === 'inversion'
        ? ' · ' + ['root position', 'first inversion', 'second inversion'][inv]
        : '');
    range = [53, 84];
  } else if (['echo', 'home', 'pentatonic', 'line', 'melody', 'move'].includes(id)) {
    const home =
      id === 'echo' || id === 'move' ? 'C4' : pick(['C4', 'D4', 'F4', 'G4', 'A3', 'Bb3']);
    const { scale, triad } = keyOf(home);
    if (id === 'home' || id === 'line') {
      const reference = [
        ...block(triad(0), -4, 1),
        ...block(triad(4), -3, 1),
        ...block(triad(0), -2, 1),
      ];
      prompt = [...reference, note(home, -4, 3)];
    }
    anchor = 'Home · ' + home;
    if (id === 'home') {
      const degree = pick([0, 1, 2, 3, 4, 5, 6]);
      answer = [note(scale[degree]!, 0)];
      reveal = 'Step ' + (degree + 1) + ' · ' + solfege[degree];
    } else {
      const rhythm =
        id === 'echo'
          ? [1, 1, 1]
          : id === 'pentatonic'
            ? [1, 0.5, 0.5, 1, 1]
            : id === 'melody'
              ? pick([
                  [1, 1, 0.5, 0.5, 1, 1, 1, 2],
                  [1, 0.5, 0.5, 2, 0.5, 0.5, 1, 2],
                  [0.5, 0.5, 1, 1, 1, 2, 1, 1],
                ])
              : id === 'move'
                ? [1, 1, 1, 1]
                : [1, 1, 0.5, 0.5, 1, 1, 1, 2];
      const allowed =
        id === 'echo'
          ? [0, 1, 2, 3, 4]
          : id === 'pentatonic'
            ? [0, 1, 2, 4, 5]
            : [0, 1, 2, 3, 4, 5, 6];
      const degrees: number[] = [];
      let time = 0;
      for (const [i, d] of rhythm.entries()) {
        const previous = degrees.at(-1);
        const degree =
          i === 0
            ? id === 'echo'
              ? pick([0, 1, 2])
              : 0
            : i === rhythm.length - 1 && rhythm.length > 5
              ? 0
              : pick(
                  allowed.filter((n) => n !== previous && Math.abs(n - previous!) <= 3)
                );
        degrees.push(degree);
        prompt.push(note(scale[degree]!, time, d));
        time += d;
      }
      beats = Math.ceil(time / 4) * 4;
      const destination = id === 'move' ? pick(['D4', 'F4', 'G4', 'A3', 'Eb4']) : home;
      const target = keyOf(destination).scale;
      answer = prompt
        .filter((n) => n.part === 'melody' && n.at >= 0)
        .map((n, i) => ({ ...n, pitch: pitch(target[degrees[i]!]!) }));
      if (id === 'echo') anchor = 'First note · ' + names([answer[0]!.pitch]);
      if (id === 'move') anchor = 'C4 → ' + destination;
      reveal = 'Scale steps · ' + degrees.map((d) => d + 1).join('  ');
    }
    if (id === 'home') prompt.push(...answer);
    range = id === 'echo' ? [53, 72] : [53, 84];
  } else if (id === 'song' || id === 'transpose' || id === 'snow') {
    const home = id === 'song' ? 'C4' : pick(['D4', 'F4', 'G4']);
    anchor = 'Home · ' + home;
    if (id === 'snow') {
      const root = pick(['C4', 'D4', 'F4']);
      const { scale } = keyOf(root);
      const original = piece('first-snow');
      const cScale = keyOf('C4').scale.map(pitch);
      const melody = original.bars.flatMap((bar, i) => {
        let at = i * 4;
        return bar.right.map(([p, d]) => {
          const sound = note(scale[cScale.indexOf(p)]!, at, d);
          at += d;
          return sound;
        });
      });
      answer = [
        ...melody,
        ...accompaniment(
          root,
          original.bars.map((bar) => (bar.left === 48 ? 0 : 4)),
          false
        ),
      ];
      anchor = 'Home · ' + root;
      reveal = 'First Snow · I  V  I  V  I  V  V  I';
      beats = 32;
    } else {
      answer = twinkle(home);
      reveal = 'Twinkle · ' + Note.get(home).pc + ' major';
      beats = 96;
      bpm = 108;
    }
    range = [41, 84];
  } else {
    const home = pick(['C4', 'D4', 'F4', 'G4']);
    const { lower, scale, triad } = keyOf(home);
    const progression = pick(loops).slice(0, id === 'duet' || id === 'top' ? 2 : 4);
    const secondary = id === 'colour' ? pick([1, 4, 5]) : undefined;
    if (secondary !== undefined) {
      progression[0] = 0;
      progression[2] = secondary;
      progression[3] = 0;
    }
    const melody: Sound[] = [];
    const bass: Sound[] = [];
    const harmony: Sound[] = [];
    const symbols: string[] = [];
    for (const [i, degree] of progression.entries()) {
      const secondaryBar = i === 1 && secondary !== undefined;
      const tones = secondaryBar
        ? chord(raised(lower[secondary]!, '5P'), 'M')
        : triad(degree);
      symbols.push(secondaryBar ? 'V/' + numerals[secondary] : numerals[degree]!);
      harmony.push(...block(tones, i * 4, 4));
      bass.push(note(tones[0]!, i * 4, 4, 'left'));
      const shape = pick([
        [0, 1, 2],
        [2, 1, 0],
        [0, 2, 1],
        [2, 0, 2],
      ]);
      const rhythm = pick([
        [1, 1, 2],
        [2, 1, 1],
      ]);
      let at = i * 4;
      for (const [j, offset] of shape.entries()) {
        const n = secondaryBar
          ? raised(tones[offset % 2]!, '8P')
          : scale[(degree + offset) % 7]!;
        melody.push(note(n, at, rhythm[j]!));
        at += rhythm[j]!;
      }
    }
    const duo = id === 'duet' || id === 'ensemble';
    prompt = [...(duo ? bass : harmony), ...melody];
    answer = id === 'bass' ? bass : id === 'top' ? melody : duo ? prompt : harmony;
    beats = progression.length * 4;
    anchor = 'Home · ' + home;
    reveal = symbols.join('   →   ');
    range = [41, 84];
    bpm = lesson.bpm ?? 100;
  }
  if (!prompt.length) prompt = answer;
  const fingerprint = stableHash(
    JSON.stringify([id, anchor, answer.map((n) => [n.at, n.pitch])])
  );
  return {
    lesson,
    seed,
    prompt,
    answer,
    anchor: anchor.replace('b', '♭'),
    reveal,
    range,
    beats,
    bpm,
    fingerprint,
  };
}
export type Challenge = ReturnType<typeof generate>;

export function draw(
  lesson: Lesson,
  passed: Set<string>,
  recent?: string,
  first = false
) {
  const seed = Math.floor(Math.random() * 2 ** 32);
  let item = generate(lesson, seed);
  if (lesson.id === 'song') return item;
  const reviewing = passed.size >= lesson.goal;
  for (let i = 0; i < 120; i++) {
    if (
      (!first || lesson.id !== 'direction' || item.anchor.endsWith('C4')) &&
      (reviewing || !passed.has(item.fingerprint)) &&
      (item.fingerprint !== recent || (!reviewing && i >= 16))
    )
      return item;
    item = generate(lesson, (seed + Math.imul(i + 1, 2654435761)) >>> 0);
  }
  return item;
}

export function excerpt(item: Challenge, part: Part = 'full', bar?: number) {
  const start = bar === undefined ? 0 : bar * 4;
  const beats = bar === undefined ? item.beats : Math.min(8, item.beats - start);
  const slice = (all: Sound[]) =>
    all
      .filter(
        (n) =>
          (bar === undefined || (n.at >= start && n.at < start + beats)) &&
          (part === 'full' || n.part === part)
      )
      .map((n) => ({ ...n, at: n.at - start }));
  const answer = slice(item.answer);
  const prompt = slice(item.prompt);
  const steps = Array.from(new Set(answer.map((n) => n.at)))
    .sort((a, b) => a - b)
    .map((at) => ({
      at,
      keys: answer
        .filter((n) => n.at === at)
        .map((n) => n.pitch)
        .sort((a, b) => a - b),
      continuing: answer
        .filter((n) => n.at < at && n.at + n.duration > at)
        .map((n) => n.pitch),
    }));
  const study: Study = {
    title: item.lesson.title,
    steps,
    meter: 4,
    beats,
    bpm: item.lesson.bpm,
    flat: item.anchor.includes('♭'),
  };
  return { item, answer, prompt, steps, study, part, bar };
}
export type Exercise = ReturnType<typeof excerpt>;
export function clip(sounds: Sound[], bpm: number): ClipNote[] {
  const first = Math.min(...sounds.map((n) => n.at));
  return sounds.map((n) => ({
    pitch: n.pitch,
    at: ((n.at - first) * 60) / bpm,
    duration: (n.duration * 0.85 * 60) / bpm,
    gain: n.part === 'left' ? 0.68 : 0.9,
  }));
}
export function isolate(exercise: Exercise, index: number, bpm: number) {
  const step = exercise.steps[index]!;
  const at = exercise.steps[Math.max(0, index - 1)]!.at;
  return clip(
    exercise.answer.filter((n) => n.at >= at && n.at <= step.at),
    bpm * 0.65
  );
}
