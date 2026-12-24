// A finger for every note of one hand: a beam search over comfortable spans,
// in the manner of Parncutt et al. (1997). It is the same model as
// scripts/lessons/fingering.py, so a score you add gets the fingers a set
// piece would. Fingers printed in the score are kept.

import { scaleFingers } from './scales.ts';

/** Semitones between two right-hand fingers, low one first: least practical,
 * least comfortable, least relaxed, most relaxed, most comfortable, most practical. */
const SPAN: Record<number, readonly [number, number, number, number, number, number]> = {
  12: [-5, -3, 1, 5, 8, 10],
  13: [-4, -2, 3, 7, 10, 12],
  14: [-3, -1, 5, 9, 12, 14],
  15: [-1, 1, 7, 11, 13, 15],
  23: [1, 1, 1, 2, 3, 5],
  24: [1, 1, 3, 4, 5, 7],
  25: [2, 2, 5, 6, 8, 10],
  34: [1, 1, 1, 2, 2, 4],
  35: [1, 1, 3, 4, 5, 7],
  45: [1, 1, 1, 2, 3, 5],
};
/** Where each finger rests, in semitones above the thumb. */
export const REST = [0, 0, 2.2, 4.2, 5.8, 7.8];
const cost = {
  relaxed: 0.6,
  comfort: 1.6,
  practical: 4,
  impossible: 9,
  thumbBlack: 1.4,
  fiveBlack: 0.6,
  weak: 0.25,
  same: 5.5,
  swap: 2.2,
  back: 1.6,
  shift: 0.22,
  cross: 0.3,
  crossBlack: 1.8,
  trio: 0.6,
  jump: 6,
  /** Leaving the fingering everyone learns for a scale. */
  scale: 2.5,
};

export interface Strike {
  /** New keys, low to high. */
  keys: number[];
  /** Keys still down from before. */
  held: number[];
  /** How joined it is to the strike before: 1 for legato, less after a gap. */
  loose: number;
  /** Fingers printed in the score, by key. */
  printed?: ReadonlyMap<number, number>;
}

export const black = (p: number) => [1, 3, 6, 8, 10].includes(((p % 12) + 12) % 12);

/** Discomfort of d semitones between two fingers, the lower-numbered one first. */
function stretch(a: number, b: number, d: number, chord: boolean) {
  const [p, q, r, hr, hc, hp] = SPAN[a * 10 + b]!;
  const lp = chord ? Math.max(p, 1) : p;
  const lc = chord ? Math.max(q, 1) : q;
  const lr = chord ? Math.max(r, 1) : r;
  let c = 0;
  if (d < lr) c += cost.relaxed * (lr - Math.max(d, lc));
  if (d > hr) c += cost.relaxed * (Math.min(d, hc) - hr);
  if (d < lc) c += cost.comfort * (lc - Math.max(d, lp));
  if (d > hc) c += cost.comfort * (Math.min(d, hp) - hc);
  if (d < lp) c += cost.impossible + cost.practical * Math.min(4, lp - d);
  if (d > hp) c += cost.practical * (d - hp);
  return c;
}
const between = (p: number, a: number, q: number, b: number) =>
  stretch(Math.min(a, b), Math.max(a, b), b < a ? p - q : q - p, true);

const combos = Array.from({ length: 6 }, (_, n) => {
  const out: number[][] = [];
  const add = (from: number, sofar: number[]) => {
    if (sofar.length === n) out.push(sofar);
    else for (let f = from; f <= 5; f++) add(f + 1, [...sofar, f]);
  };
  add(1, []);
  return out;
});
interface Shape {
  keys: number[];
  fingers: number[];
  cost: number;
  /** Where the hand sits, for this shape. */
  seat: number;
}
/** Every way to lay fingers on a chord. */
function place(keys: number[]): Shape[] {
  const n = keys.length;
  const options =
    n <= 5 ? combos[n]! : [[...Array.from({ length: n - 4 }, () => 1), 2, 3, 4, 5]];
  return options.map((fingers) => {
    let c = 0;
    for (let i = 0; i < n; i++) {
      const f = fingers[i]!;
      if (f === 1 && black(keys[i]!)) c += cost.thumbBlack * (n > 1 ? 0.5 : 1);
      if (f === 5 && black(keys[i]!)) c += cost.fiveBlack * (n > 1 ? 0.4 : 1);
      if (f >= 4 && n === 1) c += cost.weak;
      for (let j = i + 1; j < n; j++)
        if (f !== fingers[j])
          c +=
            stretch(f, fingers[j]!, keys[j]! - keys[i]!, true) * (j === i + 1 ? 1 : 0.5);
    }
    const seat = keys.reduce((sum, k, i) => sum + k - REST[fingers[i]!]!, 0) / n;
    return { keys, fingers, cost: c, seat };
  });
}

/** The cost of going from one shape to the next. */
export function travel(a: Shape, b: Shape, loose: number) {
  let c = 0;
  for (let i = 0; i < a.keys.length; i++)
    for (let j = 0; j < b.keys.length; j++) {
      const q = a.keys[i]!;
      const g = a.fingers[i]!;
      const p = b.keys[j]!;
      const f = b.fingers[j]!;
      if (p === q) c += f === g ? 0 : cost.swap * (loose < 1 ? 0.5 : 1);
      else if (f === g) c += cost.same + 0.15 * Math.min(Math.abs(p - q), 12);
      else {
        const d = g < f ? p - q : q - p;
        let x: number;
        if (d < 0 && (f === 1 || g === 1)) {
          // The thumb passes under, or a finger over it.
          const thumb = f === 1 ? p : q;
          const other = f === 1 ? q : p;
          x =
            cost.cross * (1 + 0.25 * Math.max(0, -d - 2)) +
            (black(thumb) && !black(other) ? cost.crossBlack : 0) +
            (f === 5 || g === 5 ? cost.comfort * 2 : 0) +
            (-d <= 4 ? 0 : 2.5) +
            // Further than that it is a jump, whatever the finger.
            1.2 * Math.max(0, -d - 6);
        } else x = stretch(Math.min(f, g), Math.max(f, g), d, false);
        c += Math.min(x, cost.jump + 0.1 * Math.abs(p - q));
      }
    }
  const pairs = a.keys.length * b.keys.length;
  return (
    (c / pairs) * (pairs > 1 ? 1.6 : 1) * loose +
    cost.shift * Math.min(14, Math.abs(a.seat - b.seat)) * Math.max(loose, 0.5)
  );
}

interface Path {
  cost: number;
  from?: Path;
  shape?: Shape;
  /** Which finger is on each key that is down. */
  down: ReadonlyMap<number, number>;
}
/** Fingers for each strike, matched to its keys, and what each one costs. */
export function suggest(events: readonly Strike[], left = false, beam = 60) {
  const sign = left ? -1 : 1;
  let paths: Path[] = [{ cost: 0, down: new Map() }];
  const usual = scaleFingers(
    events.map((e) => (e.keys.length === 1 ? e.keys[0] : undefined)),
    left
  );
  for (const [n, e] of events.entries()) {
    const scale = usual.get(n);
    const keys = e.keys.map((k) => sign * k).sort((a, b) => a - b);
    const held = e.held.map((k) => sign * k);
    const shapes = place(keys);
    const printed = [...(e.printed ?? [])].map(([k, f]) => [sign * k, f] as const);
    const next: Path[] = [];
    // What a shape costs after another doesn’t depend on the rest of the path.
    const moves = new Map<Shape, number[]>();
    for (const path of paths) {
      const last = path.shape;
      const before = path.from?.shape;
      const keep = held.filter((k) => path.down.has(k));
      let steps = last && moves.get(last);
      if (last && !steps) {
        steps = shapes.map((s) => travel(last, s, e.loose));
        moves.set(last, steps);
      }
      for (const [i, shape] of shapes.entries()) {
        let x = path.cost + shape.cost + (steps?.[i] ?? 0);
        if (scale && shape.fingers[0] !== scale) x += cost.scale;
        for (const [k, f] of printed)
          if (shape.fingers[shape.keys.indexOf(k)] !== f) x += 40;
        for (const q of keep) {
          const b = path.down.get(q)!;
          for (const [j, p] of shape.keys.entries()) {
            const a = shape.fingers[j]!;
            x += a === b ? 7 : Math.min(12, between(p, a, q, b));
          }
        }
        if (
          last &&
          before &&
          shape.keys.length === 1 &&
          last.keys.length === 1 &&
          before.keys.length === 1
        ) {
          const [p, q, r] = [shape.keys[0]!, last.keys[0]!, before.keys[0]!];
          const [a, b, g] = [shape.fingers[0]!, last.fingers[0]!, before.fingers[0]!];
          if (p === r && a !== g) x += cost.back * e.loose;
          if (p !== r && a === g && p !== q) x += 0.8 * e.loose;
          if (a !== b && b !== g && a !== g && a + b + g === 12) x += cost.trio;
        }
        const down = new Map(keep.map((k) => [k, path.down.get(k)!]));
        for (const [j, k] of shape.keys.entries()) down.set(k, shape.fingers[j]!);
        next.push({ cost: x, from: path, shape, down });
      }
    }
    next.sort((a, b) => a.cost - b.cost);
    // Two paths that look the same from here on are one path.
    const seen = new Set<string>();
    paths = [];
    for (const n of next) {
      const key =
        n.shape!.fingers.join('') +
        '/' +
        (n.from?.shape?.fingers.join('') ?? '') +
        '/' +
        [...n.down].join(';');
      if (seen.has(key)) continue;
      seen.add(key);
      paths.push(n);
      if (paths.length >= beam) break;
    }
  }
  const out: { fingers: number[]; effort: number; seat: number }[] = [];
  for (let at: Path | undefined = paths[0]; at?.shape; at = at.from) {
    const { shape } = at;
    const fingers = left ? shape.fingers.toReversed() : [...shape.fingers];
    out.push({ fingers, effort: at.cost - at.from!.cost, seat: sign * shape.seat });
  }
  return out.reverse();
}
