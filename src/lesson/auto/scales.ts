import { Note, Scale } from 'tonal';

// Scales have fingerings everyone learns, chosen so the same fingers land on
// the same notes every octave. A run that is a scale should use them.

/** The usual finger for each step, right hand then left. The first and last
 * notes of a run are free: they can take whichever finger is handy. */
const major: Record<string, readonly [string, string]> = {
  C: ['1231234', '1432132'],
  G: ['1231234', '1432132'],
  D: ['1231234', '1432132'],
  A: ['1231234', '1432132'],
  E: ['1231234', '1432132'],
  B: ['1231234', '1321432'],
  F: ['1234123', '1432132'],
  Bb: ['4123123', '3214321'],
  Eb: ['3123412', '3214321'],
  Ab: ['3412312', '3214321'],
  Db: ['2312341', '3214321'],
  Gb: ['2341231', '4321321'],
};
const minor: Record<string, readonly [string, string]> = {
  C: ['1231234', '1432132'],
  G: ['1231234', '1432132'],
  D: ['1231234', '1432132'],
  A: ['1231234', '1432132'],
  E: ['1231234', '1432132'],
  B: ['1231234', '1321432'],
  F: ['1234123', '1432132'],
  Bb: ['4123123', '2132143'],
  Eb: ['3123412', '2143213'],
  'C#': ['3412312', '3214321'],
  'F#': ['3412312', '4321321'],
};
interface Usual {
  tonic: number;
  /** Each step of the scale as a number of half steps from C, in order. */
  steps: number[];
  fingers: readonly [string, string];
}
const all: Usual[] = [
  ...Object.entries(major).map(([tonic, fingers]) => ({ tonic, fingers, kind: 'major' })),
  ...['harmonic minor', 'melodic minor', 'minor'].flatMap((kind) =>
    Object.entries(minor).map(([tonic, fingers]) => ({ tonic, fingers, kind }))
  ),
].map(({ tonic, fingers, kind }) => ({
  tonic: Note.chroma(tonic)!,
  steps: Scale.get(tonic + ' ' + kind).notes.map((n) => Note.chroma(n)!),
  fingers,
}));

const SHORTEST = 7;
/** The usual finger for every note inside a scale run. `keys` holds the pitch
 * of each strike that is a single note, and undefined for anything else. */
export function scaleFingers(keys: readonly (number | undefined)[], left: boolean) {
  const out = new Map<number, number>();
  let from = 0;
  while (from < keys.length - 1) {
    const way = Math.sign((keys[from + 1] ?? NaN) - (keys[from] ?? NaN));
    let to = from;
    while (
      to + 1 < keys.length &&
      way &&
      way * (keys[to + 1]! - keys[to]!) > 0 &&
      way * (keys[to + 1]! - keys[to]!) <= 3
    )
      to++;
    if (to - from + 1 >= SHORTEST) {
      const run = keys.slice(from, to + 1).map((k) => k! % 12);
      const ends = [run[0], run.at(-1)];
      const scale = all.find(
        ({ tonic, steps }) =>
          ends.includes(tonic) &&
          run.every((k, i) => {
            const at = steps.indexOf(k);
            return at >= 0 && (!i || at === (steps.indexOf(run[i - 1]!) + way + 7) % 7);
          })
      );
      if (scale)
        for (let i = 1; i < run.length - 1; i++)
          out.set(
            from + i,
            Number(scale.fingers[left ? 1 : 0][scale.steps.indexOf(run[i]!)])
          );
    }
    from = Math.max(to, from + 1);
  }
  return out;
}
