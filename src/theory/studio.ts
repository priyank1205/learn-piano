import { Chord, Key, Note } from 'tonal';
import { cell, chord, pc, scale, up, type Cell } from './music.ts';
import { circle } from './tonality.ts';

export type Draft = {
  key: string;
  chords: number[];
  tune: number[];
  tempo: number;
};
export const opening: Draft = {
  key: 'C',
  chords: [0, 4, 5, 3],
  tune: [3, 5, 2, 5, 3, 1, 4, 3],
  tempo: 86,
};
export const recipes = [
  { name: 'Pop loop', chords: [0, 4, 5, 3] },
  { name: 'Come home', chords: [0, 3, 4, 0] },
  { name: 'Borrowed colour', chords: [0, 3, 7, 0] },
  { name: 'Turnaround', chords: [0, 8, 9, 10] },
];
export const numerals = [
  'I',
  'ii',
  'iii',
  'IV',
  'V',
  'vi',
  'vii°',
  'iv',
  'ii7',
  'V7',
  'Imaj7',
  'V7/V',
];
export const functions = [
  'Home. The tonic can begin or settle a phrase.',
  'A preparation. Try moving to V next.',
  'A softer connection. It shares two notes with I.',
  'A step away from home. Try V or a return to I.',
  'The dominant. Try I for a landing or vi for a surprise.',
  'The relative minor. Listen for two notes shared with I.',
  'A diminished chord. The bass wants to move up a half step to home.',
  'Borrowed from parallel minor. Listen for the lowered sixth falling to degree 5.',
  'Prepares the dominant. Follow it with V7 for a jazz turnaround.',
  'The third and seventh pull toward the root and third of I.',
  'A tonic chord with the leading note added for colour.',
  'This secondary dominant points toward V. Try a V chord next.',
];
export function arrangement(draft: Draft) {
  const key = circle.includes(draft.key) ? draft.key : 'C';
  const info = Key.majorKey(key);
  const melody = [...scale(key + '4'), key + '5'];
  const symbols = [
    ...info.triads,
    info.scale[3] + 'm',
    info.chords[1]!,
    info.chords[4]!,
    info.chords[0]!,
    info.scale[1] + '7',
  ];
  const options = symbols.map((symbol, i) => {
    const c = Chord.get(symbol);
    const name = c.tonic! + '2';
    const root = Note.midi(name)! < 36 ? up(name, '8P') : name;
    // Keep harmony under even the lowest melody note and out of the
    // bottom octave when there is room to lift the voicing.
    const higher = chord(up(root, '8P'), c.aliases[0]!);
    const pitches =
      Note.midi(higher.at(-1)!)! < Note.midi(melody[0]!)!
        ? higher
        : chord(root, c.aliases[0]!);
    return { symbol, tones: pitches, roman: numerals[i]!, tip: functions[i]! };
  });
  const bars = draft.chords.map((idx, i) => {
    const harmony = options[idx]!;
    const tune = draft.tune.slice(2 * i, 2 * i + 2).map((n) => melody[n - 1]);
    const inside = tune.map((n) => !!n && harmony.tones.some((t) => pc(t) === pc(n)));
    const cells: Cell[] = tune.map((n, j) => {
      const c = cell([...(j ? [] : harmony.tones), ...(n ? [n] : [])], harmony.roman, 2);
      return c;
    });
    return { ...harmony, tune, inside, cells };
  });
  return { bars, melody, options, cells: bars.flatMap((b) => b.cells) };
}

export function validDraft(d: Draft | undefined): d is Draft {
  return (
    !!d &&
    circle.includes(d.key) &&
    Array.isArray(d.chords) &&
    d.chords.length === 4 &&
    d.chords.every((i) => Number.isInteger(i) && i >= 0 && i < numerals.length) &&
    Array.isArray(d.tune) &&
    d.tune.length === 8 &&
    d.tune.every((n) => Number.isInteger(n) && n >= 0 && n <= 8) &&
    d.tempo >= 50 &&
    d.tempo <= 140
  );
}
