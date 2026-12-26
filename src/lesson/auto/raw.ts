import { Key, Midi, Note } from 'tonal';
import type { Staff } from '../../reading/music.ts';

// The least a score needs before the app can write it out and teach it. The
// library, a MusicXML file and a MIDI file all arrive here in the same shape.

/** Lengths are in sixteenths. Bar 1 starts at 0, so a pickup is below it. */
export interface RawNote {
  at: number;
  length: number;
  pitch: number;
  hand: Staff;
  /** Spelling and finger, when the source gives them. */
  name?: string;
  finger?: number;
  signs?: string[];
  /** A small note, played just before the beat and not counted. */
  small?: boolean;
}
export type KeyChange = [bar: number, tonic: string, mode: string];
export interface RawScore {
  /** As printed. */
  time: [number, number];
  /** Beats in a bar, and sixteenths in a beat. */
  meter: number;
  unit: number;
  /** Beats a minute. */
  tempo: number;
  /** Missing when the source doesn’t say. */
  keys?: KeyChange[];
  /** How many bars there are, when known. A last note can ring for longer. */
  bars?: number;
  notes: RawNote[];
}

export const LOW = 36;
export const HIGH = 96;
export const near = (a: number, b: number) => Math.abs(a - b) < 0.004;

/** How a time signature is counted: 6/8 is two beats, 3/8 is three. */
export function countOf([top, bottom]: [number, number]) {
  const compound = top % 3 === 0 && top > 3 && bottom >= 8;
  const sixteenths = (top * 16) / bottom;
  const meter = compound ? top / 3 : top;
  return { meter, unit: sixteenths / meter };
}

// Krumhansl and Kessler’s ratings of how well each note fits a key.
const major = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const minor = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
function match(a: number[], b: number[]) {
  const mean = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length;
  const [m, n] = [mean(a), mean(b)];
  let top = 0;
  let p = 0;
  let q = 0;
  for (const [i, x] of a.entries()) {
    const y = b[i]! - n;
    top += (x - m) * y;
    p += (x - m) ** 2;
    q += y * y;
  }
  return p ? top / Math.sqrt(p * q) : 0;
}
const alteration = (tonic: string, mode: string) =>
  (mode === 'minor' ? Key.minorKey(tonic) : Key.majorKey(tonic)).alteration;
/** The most likely key, spelled with the fewest sharps or flats. */
export function findKey(notes: readonly RawNote[]): [tonic: string, mode: string] {
  const { tonic, mode } = weighKeys(notes)[0]!;
  return [tonic, mode];
}
/** Every key, the likeliest first. */
export function weighKeys(notes: readonly Pick<RawNote, 'at' | 'length' | 'pitch'>[]) {
  const weight = Array.from({ length: 12 }, () => 0);
  for (const n of notes) weight[n.pitch % 12]! += Math.min(n.length, 16);
  // The last bass note is home more often than not.
  const last = notes.reduce((a, b) => Math.max(a, b.at), 0);
  const home = Math.min(...notes.filter((n) => n.at > last - 1).map((n) => n.pitch));
  const all: { score: number; tonic: string; mode: string }[] = [];
  for (const [mode, shape] of [
    ['major', major],
    ['minor', minor],
  ] as const)
    for (let pc = 0; pc < 12; pc++) {
      const turned = weight.map((_, i) => shape[(i - pc + 12) % 12]!);
      const score = match(weight, turned) + (home % 12 === pc ? 0.08 : 0);
      const sharp = Note.pitchClass(Midi.midiToNoteName(60 + pc, { sharps: true }));
      const flat = Note.pitchClass(Midi.midiToNoteName(60 + pc));
      const tonic =
        Math.abs(alteration(sharp, mode)) < Math.abs(alteration(flat, mode))
          ? sharp
          : flat;
      all.push({ score, tonic, mode });
    }
  return all.sort((a, b) => b.score - a.score);
}

/** Every reasonable name for a key, with its place on the circle of fifths. */
const spellings = new Map<number, { name: string; fifths: number }[]>();
function spellingsOf(pitch: number) {
  let all = spellings.get(pitch);
  if (!all) {
    const base = [
      Midi.midiToNoteName(pitch),
      Midi.midiToNoteName(pitch, { sharps: true }),
    ];
    const names = new Set(
      base.flatMap((n) => {
        const { letter, oct } = Note.get(n);
        const step = 'CDEFGAB'.indexOf(letter);
        return [n, ...[-1, 1].map((by) => near7(step + by, oct!, pitch))];
      })
    );
    all = [...names].flatMap((name) => {
      const n = Note.get(name);
      return n.midi === pitch && n.acc.length < 3
        ? [{ name, fifths: n.coord![0] as number }]
        : [];
    });
    spellings.set(pitch, all);
  }
  return all;
}
/** The note on a letter that sounds as this pitch, however it has to be raised. */
function near7(step: number, oct: number, pitch: number) {
  const letter = 'CDEFGAB'[(step + 7) % 7]!;
  const o = oct + Math.floor(step / 7);
  const by = pitch - Note.midi(letter + o)!;
  return letter + (by < 0 ? 'b'.repeat(-by) : '#'.repeat(by)) + o;
}

/** Name every note. Notes keep close company on the circle of fifths, and a
 * note that slides a half step usually changes letter when it does. */
export function spell(notes: readonly RawNote[], keys: KeyChange[], bar: number) {
  const names = new Map<RawNote, string>();
  const order = notes.toSorted((a, b) => a.at - b.at || a.pitch - b.pitch);
  const following = new Map<RawNote, RawNote>();
  for (const hand of ['treble', 'bass']) {
    const mine = order.filter((n) => n.hand === hand);
    for (const [i, n] of mine.entries()) {
      const next = mine
        .slice(i + 1, i + 8)
        .find((o) => o.at > n.at + 0.01 && Math.abs(o.pitch - n.pitch) <= 2);
      if (next) following.set(n, next);
    }
  }
  let centre = 0;
  let recent: number[] = [];
  let now: KeyChange | undefined;
  for (const n of order) {
    const at = Math.floor(n.at / bar + 0.001) + 1;
    const key = keys.findLast((k) => k[0] <= at) ?? keys[0]!;
    if (key !== now) {
      now = key;
      centre = Note.get(key[1]).coord![0]! + (key[2] === 'minor' ? 0.6 : 2.4);
      recent = [];
    }
    const middle = recent.length
      ? recent.reduce((a, b) => a + b, 0) / recent.length
      : centre;
    const pull = Math.min(0.4, recent.length / 40);
    const home = centre * (1 - pull) + middle * pull;
    const slide = following.get(n);
    const best = spellingsOf(n.pitch)
      .map(({ name, fifths }) => {
        let cost = Math.abs(fifths - home) + (Note.get(name).acc.length > 1 ? 2.5 : 0);
        if (slide && Math.abs(slide.pitch - n.pitch) === 1) {
          // Raised notes lean up and lowered notes lean down.
          const { acc } = Note.get(name);
          const up = slide.pitch > n.pitch;
          if (acc.startsWith('#') && up) cost -= 1.6;
          if (acc.startsWith('b') && !up) cost -= 1.1;
        }
        return { name, fifths, cost };
      })
      .sort((a, b) => a.cost - b.cost)[0]!;
    names.set(n, n.name ?? best.name);
    recent.push(best.fifths);
    if (recent.length > 24) recent.shift();
  }
  return names;
}

/** Move what a 61-key keyboard can’t reach by an octave, and say where. */
export function fold(score: RawScore, compact = true) {
  const bar = score.meter * score.unit;
  const moved = new Set<number>();
  const notes: RawNote[] = [];
  const struck = new Set<string>();
  for (const n of score.notes) {
    let { pitch, name } = n;
    while (pitch < (compact ? LOW : 21)) pitch += 12;
    while (pitch > (compact ? HIGH : 108)) pitch -= 12;
    if (pitch !== n.pitch) {
      if (!n.small) moved.add(Math.floor(n.at / bar + 0.001) + 1);
      if (name) name = Note.transpose(name, pitch > n.pitch ? '8P' : '-8P');
      if (name && Note.midi(name) !== pitch) name = undefined;
    }
    const key = Math.round(n.at * 960) + '/' + pitch + (n.small ? 's' : '');
    if (struck.has(key)) continue;
    struck.add(key);
    notes.push({ ...n, pitch, name });
  }
  // A key can’t be struck again while it is down.
  const next = new Map<number, number>();
  for (const n of notes.toSorted((a, b) => b.at - a.at)) {
    if (n.small) continue;
    n.length = Math.min(n.length, (next.get(n.pitch) ?? Infinity) - n.at);
    next.set(n.pitch, n.at);
  }
  return { ...score, notes, moved: [...moved].sort((a, b) => a - b) };
}
