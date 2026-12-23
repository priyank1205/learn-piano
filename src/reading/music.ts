import { Key, Note, Scale } from 'tonal';
import { pitch, type Study } from '../curriculum/patterns.ts';
import type { Level } from './levels.ts';

export type Staff = 'treble' | 'bass';
export type Mark = {
  staff: Staff;
  bar: number;
  tick: number;
  length: number;
  names: string[];
  tie: boolean;
  /** Printed fingering, lowest note first. */
  fingers?: string;
};
export type Page = {
  seed: number;
  level: Level;
  key: string;
  signature: number;
  staves: Staff[];
  meter: number;
  unit: number;
  marks: Mark[];
  phrase: string;
};
export type Part = Staff | 'both';

// Sixteenth-note units keep beams, rests, ties and the two staves on
// the same integral grid. In compound time one click spans six units.
const quarters = [4, 4, 4, 4];
const pairs = [
  [2, 2, 4, 4, 4],
  [4, 2, 2, 4, 2, 2],
  [2, 2, 2, 2, 4, 4],
  [4, 4, 2, 2, 4],
];
const long = [
  [8, 4, 4],
  [4, 4, 8],
  [8, 8],
];
const dotted = [
  [6, 2, 4, 4],
  [4, 4, 6, 2],
  [6, 2, 6, 2],
];
const runs = [
  [1, 1, 1, 1, 4, 2, 2, 4],
  [4, 1, 1, 1, 1, 4, 2, 2],
  [2, 2, 4, 1, 1, 1, 1, 4],
];
const six = [
  [2, 2, 2, 2, 2, 2],
  [6, 2, 2, 2],
  [2, 2, 2, 6],
  [4, 2, 2, 2, 2],
];

function randomFrom(seed: number) {
  return <T>(choices: readonly T[]): T => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return choices[Math.floor((seed / 2 ** 32) * choices.length)]!;
  };
}

export function compose(level: Level, seed: number, intro = false): Page {
  const { id, bars } = level;
  const pick = randomFrom(seed);
  const ensemble = [
    'together',
    'broken',
    'dotted',
    'tie',
    'compound',
    'minor',
    'runs',
    'concert',
  ].includes(id);
  const exchange = ['switch', 'ledger'].includes(id);
  // Once both clefs have been introduced, rhythm and harmony also
  // appear in the bass. The opening demonstration stays in treble.
  const bassSolo =
    !intro && level.bpm > 0 && !ensemble && !exchange && pick([true, false]);
  const staves: Staff[] =
    ensemble || exchange
      ? ['treble', 'bass']
      : bassSolo || ['bass', 'low'].includes(id)
        ? ['bass']
        : ['treble'];
  const complex = ['minor', 'runs', 'concert'].includes(id);
  const minor = id === 'minor' || (id === 'concert' && pick([true, false]));
  const tonic = minor
    ? pick(['A', 'E', 'D', 'G', 'C'])
    : id === 'flat'
      ? 'F'
      : id === 'keys'
        ? pick(['G', 'D', 'Bb'])
        : complex
          ? pick(['D', 'A', 'E', 'Bb', 'Eb', 'Ab'])
          : ensemble && id !== 'together'
            ? pick(['C', 'F', 'G'])
            : 'C';
  const signature = minor
    ? Key.minorKey(tonic).alteration
    : Key.majorKey(tonic).alteration;
  const key = tonic.replace('b', '♭') + (minor ? ' minor' : ' major');
  const meter = id === 'waltz' ? 3 : id === 'compound' ? 2 : 4;
  const unit = meter === 2 ? 6 : 4;
  const span = meter * unit;
  const octave =
    bassSolo && tonic === 'F'
      ? 2
      : (['G', 'A', 'Ab', 'Bb'].includes(tonic) ? 3 : 4) - Number(bassSolo);
  const ladder = [-2, -1, 0, 1, 2].flatMap(
    (delta) => Scale.get(tonic + (octave + delta) + (minor ? ' minor' : ' major')).notes
  );
  const scale = (degree: number, raised = false) => {
    const name = ladder[degree + 14]!;
    return raised ? Note.transpose(name, '1A') : name;
  };
  const marks: Mark[] = [];
  // An octave-spanning library of short contours. Cadences resolve the
  // dominant to the tonic and the opening figure returns in a new harmony.
  const progression = pick([
    [0, 3, 1, 4],
    [0, 5, 3, 4],
    [0, 1, 5, 4],
    [0, 3, 0, 4],
  ]);
  const figures = [
    [0, 1, 2, 1, 2, 4, 3, 2],
    [2, 1, 0, 2, 4, 3, 2, 0],
    [4, 3, 2, 1, 0, 1, 2, 0],
    [0, 2, 4, 2, 3, 2, 1, 0],
    [2, 3, 4, 3, 2, 1, 0, 2],
    [4, 2, 0, 1, 2, 3, 4, 3],
  ];
  const theme = pick(figures);
  const opening = pick([0, 1]);
  let position = intro ? 0 : pick([0, 1, 2]);
  for (let bar = 0; bar < bars; bar++) {
    const final = bar === bars - 1;
    const dominant = bar === bars - 2;
    const root = final ? 0 : dominant ? 4 : progression[bar % 4]!;
    const lower = root >= 3 ? root - 14 : root - 7;
    const figure = bar % 4 === 0 ? theme : pick(figures);
    const tied = (id === 'tie' && bar % 2 === 0) || (id === 'concert' && bar % 4 === 2);
    const rhythm = () => {
      if (id === 'hold') return final ? [16] : pick(long);
      if (id === 'rest')
        return pick([
          [4, -4, 4, 4],
          [4, 4, -4, 4],
          [8, -4, 4],
        ]);
      if (id === 'waltz')
        return final
          ? [12]
          : pick([
              [4, 4, 4],
              [8, 4],
              [4, 8],
            ]);
      if (id === 'pairs' || id === 'broken') return pick(pairs);
      if (id === 'stack' || id === 'together') return pick([...long, quarters]);
      if (id === 'compound') return final ? [6, 6] : pick(six);
      if (id === 'dotted') return pick(dotted);
      if (tied) return [2, 2, 4, 4, 4];
      if (id === 'tie' || id === 'minor') return pick([...pairs, ...dotted]);
      if (id === 'runs' || id === 'concert')
        return bar % 2 === 0 || final ? pick([...pairs, ...dotted]) : pick(runs);
      return quarters;
    };
    const upper = ensemble && final && meter === 4 ? pick(long) : rhythm();
    const bassPattern = () => {
      if (final) return meter === 2 ? [6, 6] : [16];
      if (id === 'together') return bar % 2 ? [8, 8] : [16];
      if (id === 'compound') return bar % 2 ? [2, 2, 2, 6] : [6, 6];
      if (complex) return pick([...pairs, ...long, quarters, [4, -4, 4, 4]]);
      return quarters;
    };
    for (const staff of staves) {
      const bass = staff === 'bass';
      const silent = exchange && (bar + opening) % 2 !== Number(bass);
      const accompaniment = bass && ensemble;
      const rhythm = silent ? [-span] : accompaniment ? bassPattern() : upper;
      const bassLine = complex
        ? pick(figures)
        : pick([
            [0, 4, 2, 4],
            [0, 2, 4, 2],
          ]);
      let tick = 0;
      for (const [i, value] of rhythm.entries()) {
        const length = Math.abs(value);
        const tie = tied && !bass && i === 2;
        const add = (...names: string[]) =>
          marks.push({ staff, bar, tick, length, names, tie });
        if (value < 0) add();
        else if (tie) add(...marks.at(-1)!.names);
        else if (accompaniment) {
          const degree =
            lower + (final && i === rhythm.length - 1 ? 0 : i === 0 ? 0 : bassLine[i]!);
          if (id === 'concert' && length >= 4 && i === 0)
            add(scale(lower), scale(lower + 4));
          else add(scale(degree, minor && root === 4 && degree === lower + 2));
        } else if (ensemble) {
          const offset = length === 1 ? tick % 4 : figure[i]!;
          // Resolve the leading tone upwards in the same register.
          const degree = final
            ? i === 1 && rhythm.length === 3
              ? 5
              : 7
            : dominant && i === rhythm.length - 1
              ? 6
              : root + offset;
          if (id === 'concert' && length >= 4 && i === 0 && !dominant && !final)
            add(scale(root), scale(root + 2), scale(root + 4));
          else add(scale(degree, minor && degree === 6 && root === 4));
        } else if (id === 'alter') {
          const note = scale(pick([0, 1, 3, 4, 5]));
          if (i === 1) add(Note.transpose(marks.at(-1)!.names[0]!, '1A'));
          else if (i === 2) add(marks.at(-2)!.names[0]!);
          else add(note);
        } else if (id === 'stack') {
          const bottom = pick([0, 1, 2, 3, 4]);
          add(
            ...(i % 2
              ? [0, 2, 4]
              : pick([
                  [0, 2],
                  [0, 4],
                ])
            ).map((d) => scale(bottom + d))
          );
        } else if (id === 'ledger') {
          add(scale((bass ? -14 : 11) + (i === 0 ? (bass ? 0 : 3) : pick([0, 1, 2, 3]))));
        } else if (id === 'flat' || id === 'keys') {
          const degrees = Scale.get(tonic + octave + ' major').notes;
          add(i === 0 ? pick(degrees.filter((n) => Note.get(n).acc)) : pick(degrees));
        } else {
          const small = id === 'middle' || id === 'steps' || id === 'bass';
          const width = id === 'middle' ? 2 : small ? 4 : 6;
          if (i === 0 && (bar === 0 || exchange))
            position = pick(Array.from({ length: width + 1 }, (_, n) => n));
          else {
            const repeated = marks.at(-1)?.names[0] === marks.at(-2)?.names[0];
            const shift = small ? (repeated ? [-1, 1] : [-1, 1, 0]) : [-2, -1, 1, 2];
            position += pick(
              shift.filter((d) => position + d >= 0 && position + d <= width)
            );
          }
          if (intro && bar === 0) {
            if (id === 'middle') position = [0, 1, 2, 1][i]!;
            if (id === 'steps') position = 4 - i;
            if (id === 'skips') position = [0, 2, 4, 2][i]!;
            if (id === 'bass') position = [2, 3, 2, 1][i]!;
            if (id === 'low') position = [0, 2, 3, 5][i]!;
          }
          add(scale((bass && !bassSolo ? (id === 'bass' ? -6 : -7) : 0) + position));
        }
        tick += length;
      }
    }
  }
  const phrase = marks
    .map((m) => m.names.join('+') + '/' + m.length + (m.tie ? 't' : ''))
    .join(' ');
  return { seed, level, key, signature, staves, meter, unit, marks, phrase };
}

// Avoid repeats even when different seeds produce the same notation.
export function newPage(level: Level, seen: Set<string>, intro = false) {
  let seed = Math.floor(Math.random() * 2 ** 32);
  let page = compose(level, seed, intro);
  for (let i = 0; i < 100 && seen.has(page.phrase); i++) page = compose(level, ++seed);
  return page;
}

export function arrangement(page: Page, part: Part = 'both', onlyBar?: number) {
  const { unit, meter, level } = page;
  const start = onlyBar ?? 0;
  const bars = onlyBar === undefined ? level.bars : 1;
  const marks = page.marks.filter(
    (m) =>
      (part === 'both' || m.staff === part) &&
      (onlyBar === undefined || m.bar === onlyBar)
  );
  const sounds = marks
    .filter((m) => !m.tie)
    .flatMap((m) => {
      const tie = marks.find(
        (n) =>
          n.staff === m.staff && n.bar === m.bar && n.tick === m.tick + m.length && n.tie
      );
      return m.names.map((name) => ({
        name,
        pitch: pitch(name),
        at: (m.bar - start) * meter + m.tick / unit,
        duration: (m.length + (tie?.length ?? 0)) / unit,
      }));
    })
    .sort((a, b) => a.at - b.at || a.pitch - b.pitch);
  const steps = Array.from(new Set(sounds.map((n) => n.at))).map((at) => ({
    at,
    keys: sounds.filter((n) => n.at === at).map((n) => n.pitch),
    continuing: sounds
      .filter((n) => n.at < at && n.at + n.duration > at + 0.001)
      .map((n) => n.pitch),
  }));
  const study: Study = {
    title: level.title,
    steps,
    beats: bars * meter,
    meter,
    bpm: level.bpm || undefined,
    flat: page.signature < 0,
    spelling: Object.fromEntries(sounds.map((n) => [n.pitch, n.name])),
  };
  return { page, part, marks, sounds, steps, study, bars, start };
}
export type Score = ReturnType<typeof arrangement>;
export function example(score: Score, bpm: number) {
  const beat = 60 / bpm;
  return score.sounds.map((n) => ({
    pitch: n.pitch,
    at: n.at * beat,
    duration: n.duration * beat * 0.94,
  }));
}
