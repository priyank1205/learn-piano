import { Chord, Key, Note } from 'tonal';
import { levels } from '../reading/levels.ts';
import { arrangement, type Mark, type Page, type Part } from '../reading/music.ts';
import type { ClipNote } from '../audio/index.ts';

export type Style =
  | 'roots' // One low note for each chord
  | 'held' // The whole chord, held
  | 'waltz' // Low note, then two light chords
  | 'oom' // Low note, chord, low note, chord
  | 'walk' // Three single notes, one to a beat
  | 'rolling' // Two notes to a beat, up and back
  | 'alberti'; // Low, high, middle, high

export interface Source {
  title: string;
  key: string;
  meter: '2/4' | '3/4' | '4/4' | '6/8' | '3/8';
  bpm: number;
  /** Bars are split by |. A note is a name and a length, so G4q. is a dotted
   * quarter. R rests. ^ adds fingers. A quarter needs no letter. */
  right?: string;
  left?: string;
  /** Chords for each bar. They supply the left hand, or the app’s own part. */
  chords: string;
  style?: Style;
}

const lengths: Record<string, number> = {
  w: 16,
  'h.': 12,
  h: 8,
  'q.': 6,
  q: 4,
  'e.': 3,
  e: 2,
  s: 1,
  t: 0.5,
};
const token =
  /^(R|[A-G][#b]?\d(?:\+[A-G][#b]?\d)*)(w|h\.|h|q\.|q|e\.|e|s|t)?(?:\^([1-5]+))?$/;

const split = (text: string) => text.split('|').map((bar) => bar.trim());

function measure(meter: Source['meter']) {
  if (meter === '3/8') return { meter: 3, unit: 2, span: 6 };
  return meter === '6/8'
    ? { meter: 2, unit: 6, span: 12 }
    : { meter: Number(meter[0]), unit: 4, span: Number(meter[0]) * 4 };
}

function marksOf(text: string, staff: Mark['staff'], span: number, title: string) {
  return split(text).flatMap((bar, i) => {
    let tick = 0;
    const marks = bar.split(/\s+/).map((word): Mark => {
      const [, notes, size, fingers] = token.exec(word) ?? [];
      if (!notes) throw new Error(title + ': can’t read ' + word);
      const length = lengths[size ?? 'q']!;
      const mark: Mark = {
        staff,
        bar: i,
        tick,
        length,
        names: notes === 'R' ? [] : notes.split('+'),
        tie: false,
        ...(fingers ? { fingers } : {}),
      };
      tick += length;
      return mark;
    });
    if (tick !== span)
      throw new Error(title + ': bar ' + (i + 1) + ' has ' + tick + ' of ' + span);
    return marks;
  });
}

/** Each chord with the ticks it fills. Two chords share a bar evenly, except
 * in three, where the first takes two beats. */
export function changes(source: Source) {
  const { span } = measure(source.meter);
  return split(source.chords).flatMap((bar, i) => {
    const names = bar.split(/\s+/);
    const sizes =
      names.length === 1
        ? [span]
        : source.meter === '3/4'
          ? [8, 4]
          : names.map(() => span / names.length);
    return names.map((name, j) => ({
      name,
      bar: i,
      tick: j * sizes[0]!,
      length: sizes[j]!,
    }));
  });
}

// Three notes under one hand. A seventh chord leaves out its fifth.
function tones(name: string) {
  const { notes, empty } = Chord.get(name);
  if (empty) throw new Error('Unknown chord ' + name);
  return notes.length > 3 ? [notes[0]!, notes[1]!, notes[3]!] : notes;
}
function stack(pcs: string[], bass: number, octave: number) {
  let name = pcs[bass]! + octave;
  const out = [name];
  for (let i = 1; i < pcs.length; i++) {
    const pc = pcs[(bass + i) % pcs.length]!;
    let next = pc + Note.get(name).oct!;
    if (Note.midi(next)! <= Note.midi(name)!) next = pc + (Note.get(name).oct! + 1);
    out.push((name = next));
  }
  return out;
}

const pitches = (names: string[]) => names.map((n) => Note.midi(n)!);
/** The nearest shape for every chord, so the hand moves as little as it can. */
export function voicings(names: string[], low: number, high: number) {
  let last: number[] | undefined;
  return names.map((name) => {
    if (name === '-') return [];
    const pcs = tones(name);
    const shapes = pcs
      .flatMap((_, i) => [1, 2, 3, 4, 5].map((octave) => stack(pcs, i, octave)))
      .filter((s) => pitches(s)[0]! >= low && pitches(s).at(-1)! <= high);
    const cost = (s: string[]) =>
      last
        ? pitches(s).reduce((sum, p, i) => sum + Math.abs(p - last![i]!), 0)
        : // Open on the root.
          (Note.pitchClass(s[0]!) === pcs[0] ? 0 : 100) + pitches(s)[0]! - low;
    const best = shapes.sort((a, b) => cost(a) - cost(b))[0];
    if (!best) throw new Error('No shape for ' + name);
    last = pitches(best);
    return best;
  });
}
function basses(names: string[], low: number, high: number) {
  let last: number | undefined;
  return names.map((name) => {
    if (name === '-') return '';
    const pc = tones(name)[0]!;
    const near = [1, 2, 3, 4]
      .map((octave) => pc + octave)
      .filter((n) => Note.midi(n)! >= low && Note.midi(n)! <= high)
      .sort(
        (a, b) =>
          Math.abs(Note.midi(a)! - (last ?? 48)) - Math.abs(Note.midi(b)! - (last ?? 48))
      )[0]!;
    last = Note.midi(near)!;
    return near;
  });
}

// The left-hand fingers that usually fit a close shape.
function fingersFor(shape: string[]) {
  const [a, b, c] = pitches(shape) as [number, number, number];
  // A shape with two neighbours at the bottom, such as B♭ C E.
  if (b - a <= 2) return '542';
  return b - a > c - b ? '521' : '531';
}

const step = (name: string) => Note.get(name).step! + Note.get(name).oct! * 7;
/** Single roots sit under one hand, counted up from the little finger. */
const rootFinger = (root: string, roots: string[]) => {
  const lowest = Math.min(...roots.filter(Boolean).map(step));
  return String(Math.max(1, 5 - (step(root) - lowest)));
};

function accompany(source: Source, style: Style): Mark[] {
  const { span, unit } = measure(source.meter);
  const all = changes(source);
  const names = all.map((c) => c.name);
  const shapes = voicings(names, 41, 59);
  const roots = basses(names, 41, 55);
  return all.flatMap(({ bar, tick, length }, i) => {
    const shape = shapes[i]!;
    const mark = (at: number, size: number, notes: string[], fingers?: string): Mark => ({
      staff: 'bass',
      bar,
      tick: tick + at,
      length: size,
      names: notes,
      tie: false,
      ...(fingers ? { fingers } : {}),
    });
    if (!shape.length) return [mark(0, length, [])];
    if (style === 'roots') {
      const root = roots[i]!;
      const first = roots.indexOf(root) === i;
      return [mark(0, length, [root], first ? rootFinger(root, roots) : undefined)];
    }
    const fresh = shape.join() !== shapes[i - 1]?.join();
    const fingers = fresh ? fingersFor(shape) : undefined;
    // A change that lasts one beat is played as a plain chord.
    if (style === 'held' || length <= unit) return [mark(0, length, shape, fingers)];
    const [a, b, c] = shape as [string, string, string];
    if (style === 'waltz' || style === 'oom')
      return Array.from({ length: length / unit }, (_, j) =>
        style === 'waltz' ? (j ? [b, c] : [a]) : j % 2 ? [b, c] : [a]
      ).map((notes, j) =>
        mark(
          j * unit,
          unit,
          notes,
          fingers && j < 2 ? (j ? fingers.slice(1) : fingers[0]) : undefined
        )
      );
    const order = {
      walk: [a, b, c],
      rolling: [a, b, c, b],
      alberti: [a, c, b, c],
    }[style];
    const size = style === 'walk' && span === 12 && unit === 4 ? 4 : 2;
    const pattern = style === 'rolling' && length === 12 ? [a, b, c, b, c, b] : order;
    return Array.from({ length: length / size }, (_, j) => {
      const note = pattern[j % pattern.length]!;
      const first = fingers && j < 3 && pattern.indexOf(note) === j;
      return mark(
        j * size,
        size,
        [note],
        first ? fingers[shape.indexOf(note)] : undefined
      );
    });
  });
}

/** The same printed page the reading course uses, so one set of notation,
 * playback and grading code serves both. */
export function pageOf(source: Source): Page {
  const { title, key, bpm } = source;
  const { meter, unit, span } = measure(source.meter);
  const [tonic, mode = 'major'] = key.split(' ') as [string, string?];
  const right = source.right ? marksOf(source.right, 'treble', span, title) : [];
  const left = source.left
    ? marksOf(source.left, 'bass', span, title)
    : source.style
      ? accompany(source, source.style)
      : [];
  const marks = [...right, ...left];
  const bars = Math.max(...marks.map((m) => m.bar)) + 1;
  const signature =
    mode === 'minor'
      ? Key.minorKey(tonic).alteration
      : Key.majorKey(mode === 'dorian' ? Note.transpose(tonic, '-2M') : tonic).alteration;
  return {
    seed: 0,
    level: { ...levels.find((l) => l.id === 'concert')!, title, bars, bpm },
    key: tonic.replace('b', '♭').replace('#', '♯') + ' ' + mode,
    signature,
    staves: [
      ...(right.length ? (['treble'] as const) : []),
      ...(left.length ? (['bass'] as const) : []),
    ],
    meter,
    unit,
    marks,
    phrase: title,
  };
}

/** What the app plays underneath a tune for one hand: a low note on the first
 * beat, then the chord. It sits below a right-hand tune and above a left. */
export function backing(source: Source, page: Page, bpm: number): ClipNote[] {
  const all = changes(source);
  const names = all.map((c) => c.name);
  const above = !page.staves.includes('treble');
  const shapes = above ? voicings(names, 62, 79) : voicings(names, 45, 59);
  const roots = above ? [] : basses(names, 36, 47);
  const beat = 60 / bpm;
  return all.flatMap(({ bar, tick, length }, i) => {
    const shape = shapes[i]!;
    if (!shape.length) return [];
    const at = bar * page.meter + tick / page.unit;
    const beats = length / page.unit;
    const low: ClipNote[] = above
      ? []
      : [
          {
            pitch: Note.midi(roots[i]!)!,
            at: at * beat,
            duration: beats * beat * 0.95,
            gain: 0.5,
          },
        ];
    const from = above ? 0 : Math.min(1, beats - 1);
    return [
      ...low,
      ...pitches(shape).map((pitch) => ({
        pitch,
        at: (at + from) * beat,
        duration: (beats - from) * beat * 0.95,
        gain: 0.32,
      })),
    ];
  });
}

export const scoreOf = (page: Page, part: Part = 'both', bar?: number) =>
  arrangement(page, part, bar);
