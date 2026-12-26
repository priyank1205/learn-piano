import { use } from 'react';
import { Key } from 'tonal';
import { levels } from '../reading/levels.ts';
import type { Mark, Page, Staff } from '../reading/music.ts';
import type { PieceId } from './plan.ts';

// Engraved scores for the taught pieces, written by scripts/lessons/build.py
// from the public domain editions. Each line is a bar. A voice is a letter,
// upper case for the left hand, then tick/value:notes^fingers!signs.
const files = import.meta.glob<string>('./scores/*.txt', {
  query: '?raw',
  import: 'default',
});
interface Head {
  time: [number, number];
  meter: number;
  unit: number;
  first: number;
  bars: number;
  keys: [bar: number, tonic: string, mode: string][];
  clefs: [bar: number, side: 0 | 1, clef: Staff][];
  /** Bars with a note moved an octave to fit 61 keys. */
  moved: number[];
}
export interface Engraved extends Head {
  marks: Mark[][];
}
const TICK = 240; // To a sixteenth.
const token =
  /^([a-fA-F])(g?)([\d.]+)(?:\/(\d+)(?:x(\d+)\.(\d+))?)?:([^_!^]*)(?:([_^])(\d+))?(?:!(.+))?$/;

export function decode(text: string): Engraved {
  const [top, ...lines] = text.trim().split('\n');
  const head = JSON.parse(top!) as Head;
  const marks = lines.map((line, i) => {
    const words = line.split(' ').map((word) => token.exec(word)!);
    const lanes = new Set(words.filter((w) => !w[2]).map((w) => w[1]!));
    const upper = [...lanes].filter((l) => l >= 'a').length > 1;
    const lower = [...lanes].filter((l) => l < 'a').length > 1;
    let grace: string[][] | undefined;
    return words.flatMap((w): Mark[] => {
      const [, lane = '', small, tick, size, a, b, notes = '', mark, fingers, signs] = w;
      if (small) {
        grace = notes.split('.').map((n) => n.split('+'));
        return [];
      }
      const names = notes ? notes.split('+') : [];
      const value = Number(size) / TICK;
      const all = signs?.split(',') ?? [];
      const printed = all.filter((s) => s !== 'L' && s !== 'R');
      const bass = lane < 'a';
      const tied = names.filter((n) => n[0] === '~').map((n) => n.slice(1));
      const out: Mark = {
        staff: bass ? 'bass' : 'treble',
        bar: i,
        tick: Number(tick) / TICK,
        length: a ? (value * Number(a)) / Number(b) : value,
        names: names.map((n) => n.replace('~', '')),
        tie: tied.length > 0 && tied.length === names.length,
        ...(tied.length && tied.length < names.length ? { tied } : {}),
        ...(a ? { value, tuplet: Number(b) } : {}),
        ...((bass ? lower : upper) ? { voice: 'aAcCeE'.includes(lane) ? 1 : -1 } : {}),
        ...(fingers ? { [mark === '^' ? 'fingers' : 'hint']: fingers } : {}),
        ...(printed.length ? { signs: printed } : {}),
        ...(all.includes('L')
          ? { hand: 'bass' }
          : all.includes('R')
            ? { hand: 'treble' }
            : {}),
        ...(grace ? { grace } : {}),
      };
      grace = undefined;
      return [out];
    });
  });
  return { ...head, marks };
}

const loaded = new Map<PieceId, Engraved>();
// Keep both versions alive: changing instruments must never regenerate a
// learner’s saved lesson structure or overwrite the 61-key engraving.
const originals = new WeakMap<Engraved, Promise<Engraved>>();
export function writtenScore(id: PieceId, copy: Engraved) {
  let task = originals.get(copy);
  if (!task) {
    task = import('./written.ts').then((m) => m.original(id, copy));
    originals.set(copy, task);
    task.catch(() => originals.delete(copy));
  }
  return task;
}
export function useEdition(id: PieceId, compact: boolean) {
  const copy = useEngraved(id);
  return compact || !copy.moved.length ? copy : use(writtenScore(id, copy));
}
const pending = new Map<PieceId, Promise<void>>();
/** Get a score ready: an engraved one, or one the app writes out itself. */
export function load(id: PieceId) {
  let task = pending.get(id);
  if (!task) {
    const file = files['./scores/' + id + '.txt'];
    task = file
      ? file().then((text) => void loaded.set(id, decode(text)))
      : import('./auto/index.ts').then(async ({ write }) => {
          loaded.set(id, await write(id));
        });
    pending.set(id, task);
    // A score that failed to load can be tried again.
    task.catch(() => pending.delete(id));
  }
  return task;
}
/** Whether a score was engraved by hand, from a printed edition. */
export const isEngraved = (id: string) => Object.hasOwn(files, './scores/' + id + '.txt');
/** Use a score that is already in hand, such as a file just opened. */
export function hold(id: PieceId, score: Engraved) {
  loaded.set(id, score);
  pending.set(id, Promise.resolve());
}
export function drop(id: PieceId) {
  loaded.delete(id);
  pending.delete(id);
}
// Tests read every score synchronously.
if (import.meta.env.SSR)
  await Promise.all(Object.keys(files).map((f) => load(f.slice(9, -4) as PieceId)));
export const engraved = (id: PieceId) => loaded.get(id)!;
export function useEngraved(id: PieceId) {
  use(load(id));
  return engraved(id);
}

const accidental = (name: string) => name.replace(/b$/, '♭').replace('#', '♯');
/** Bars of a piece as a page the shared player can show, play and mark. */
export function pageOf(
  id: PieceId,
  from: number,
  to: number,
  title: string,
  score = engraved(id)
): Page {
  const { first, keys, meter, unit, time, clefs, marks } = score;
  const [, tonic, mode] = keys.findLast((k) => k[0] <= from) ??
    keys[0] ?? [0, 'C', 'major'];
  const clefOf = (side: 0 | 1) => (bar: number) =>
    clefs.findLast((c) => c[1] === side && c[0] <= bar)?.[2] ??
    (side ? 'bass' : 'treble');
  const span = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  return {
    seed: 0,
    level: {
      ...levels.find((l) => l.id === 'concert')!,
      title,
      bars: span.length,
      bpm: 0,
    },
    key: accidental(tonic) + ' ' + mode,
    signature: (mode === 'minor' ? Key.minorKey(tonic) : Key.majorKey(tonic)).alteration,
    staves: ['treble', 'bass'],
    meter,
    unit,
    time,
    first: from,
    clefs: { treble: span.map(clefOf(0)), bass: span.map(clefOf(1)) },
    marks: span.flatMap((bar, i) =>
      (marks[bar - first] ?? []).map((m) => ({ ...m, bar: i }))
    ),
    phrase: id + '/' + from + '-' + to,
  };
}
