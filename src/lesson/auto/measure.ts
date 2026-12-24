import { Key, Note } from 'tonal';
import type { Staff } from '../../reading/music.ts';
import type { Hit, Written } from './notate.ts';

// What makes a bar hard, measured from the notes and the fingers.

export type Hand = 'right' | 'left';
export const staffOf = { right: 'treble', left: 'bass' } as const;
export const hands: Hand[] = ['right', 'left'];

/** One hand in one bar. */
export interface HandBar {
  hits: Hit[];
  /** Strikes a second over the quickest four, at full speed. */
  rate: number;
  /** Where the thumb passes under or a finger crosses over in quick notes. */
  turns: Hit[];
  /** The widest move against the time there is for it. */
  leap?: { from: Hit; to: Hit; keys: number; seconds: number; weight: number };
  /** Chords of three notes or more, and how quickly they change. */
  chords: number;
  chordRate: number;
  /** The widest chord, in half steps. */
  reach: number;
  /** Notes played while another finger of the same hand holds a key down. */
  under: number;
  /** Quick strikes on a key just played. */
  again: number;
  /** How hard the hand works, from the fingering model. */
  strain: number;
}
export interface BarFacts {
  bar: number;
  right: HandBar;
  left: HandBar;
  /** The hands divide a beat differently, such as three against two. */
  cross?: [right: number, left: number];
  /** Strikes that fall between those of the other hand. */
  weave: number;
  /** Notes with a sharp, flat or natural the key signature doesn’t have. */
  altered: string[];
  small: number;
  /** The whole bar, in one number. */
  hard: number;
  /** When each strike of the right and left hand falls inside the bar. */
  times: [right: number[], left: number[]];
  /** Two bars with the same print are the same music. */
  print: string;
}

const top = (h: Hit) => h.keys.at(-1)!;
function measureHand(
  hits: Hit[],
  after: Hit | undefined,
  beat: number,
  unit: number
): HandBar {
  const time = (from: Hit, to: Hit) => ((to.at - from.at) / unit) * beat;
  const line = after ? [...hits, after] : hits;
  let rate = 0;
  const turns: Hit[] = [];
  let again = 0;
  let leap: HandBar['leap'];
  for (const [i, to] of line.entries()) {
    const back = line[i - 3];
    if (back) rate = Math.max(rate, 3 / time(back, to));
    const from = line[i - 1];
    if (!from) continue;
    const seconds = time(from, to);
    if (from.keys.length === 1 && to.keys.length === 1 && seconds < 0.6) {
      const step = to.keys[0]! - from.keys[0]!;
      const turn = to.fingers[0]! - from.fingers[0]!;
      const right = from.seat <= from.keys[0]!;
      if (step && turn && step > 0 === (right ? turn < 0 : turn > 0)) turns.push(to);
      if (!step && seconds < 0.3) again++;
    }
    const keys = Math.round(Math.abs(to.seat - from.seat));
    // The hand has to leave one place before it can reach the next.
    const weight =
      keys < 6 ? 0 : (keys / 12) * Math.min(3, 0.55 / Math.max(0.12, seconds));
    if (weight > (leap?.weight ?? 0)) leap = { from, to, keys, seconds, weight };
  }
  if (!rate && line.length > 1)
    rate = Math.min(3, (line.length - 1) / time(line[0]!, line.at(-1)!));
  const chords = hits.filter((h) => h.keys.length >= 3);
  const changes = chords.filter(
    (h, i) => i && h.keys.join() !== chords[i - 1]!.keys.join()
  );
  const span = hits.length > 1 ? time(hits[0]!, line.at(-1)!) : beat;
  return {
    hits,
    rate,
    turns,
    again,
    ...(leap ? { leap } : {}),
    chords: chords.length,
    chordRate: changes.length / Math.max(span, beat),
    reach: Math.max(0, ...hits.map((h) => top(h) - h.keys[0]!)),
    under: hits.filter((h) => h.held.length).length,
    strain: hits.reduce((n, h) => n + Math.min(12, h.effort), 0) / Math.max(span, beat),
  };
}

/** How a hand divides one beat: into halves, thirds and so on. */
function division(hits: Hit[], from: number, unit: number) {
  const inside = hits
    .filter((h) => h.at > from + 0.01 && h.at < from + unit - 0.01)
    .map((h) => (h.at - from) / unit);
  if (!inside.length) return 1;
  return [2, 3, 4, 5, 6, 7, 8, 9].find((n) =>
    inside.every((x) => Math.abs(x * n - Math.round(x * n)) < 0.02)
  );
}

export function measure(score: Written, tempo: number): BarFacts[] {
  const { meter, unit, first, bars, hits, marks, keys } = score;
  const bar = meter * unit;
  const beat = 60 / tempo;
  return Array.from({ length: bars }, (_, i): BarFacts => {
    const number = i + first;
    const from = (number - 1) * bar;
    const [right, left] = (['treble', 'bass'] as const).map((staff: Staff) => {
      const all = hits[staff];
      const mine = all.filter((h) => h.at >= from - 0.01 && h.at < from + bar - 0.01);
      const next = all.find((h) => h.at >= from + bar - 0.01);
      const near = next && next.at < from + bar + unit ? next : undefined;
      return measureHand(mine, near, beat, unit);
    }) as [HandBar, HandBar];
    let cross: BarFacts['cross'];
    for (let b = 0; b < meter && !cross; b++) {
      const r = division(right.hits, from + b * unit, unit);
      const l = division(left.hits, from + b * unit, unit);
      if (r && l && r > 1 && l > 1 && r % l && l % r) cross = [r, l];
    }
    const lefts = new Set(left.hits.map((h) => Math.round(h.at * 100)));
    const shared = right.hits.filter((h) => lefts.has(Math.round(h.at * 100))).length;
    const between = Math.min(right.hits.length, left.hits.length) - shared;
    const seconds = meter * beat;
    const key = keys.findLast((k) => k[0] <= number) ?? keys[0]!;
    const scale = new Set(
      key[2] === 'minor' ? Key.minorKey(key[1]).natural.scale : Key.majorKey(key[1]).scale
    );
    const altered = marks[i]!.flatMap((m) => (m.tie ? [] : m.names)).filter(
      (n) => !scale.has(Note.pitchClass(n))
    );
    const work = (h: HandBar) =>
      h.rate * 0.75 +
      h.turns.length * 0.15 +
      h.strain * 0.1 +
      (h.leap?.weight ?? 0) * 0.7 +
      h.chordRate * 0.5 +
      Math.max(0, h.reach - 12) * 0.12 +
      (h.under / Math.max(1, h.hits.length)) * 0.6;
    const times = [right, left].map((h) =>
      h.hits.map((x) => Math.round((x.at - from) * 50))
    ) as BarFacts['times'];
    const pair = [work(right), work(left)].sort((a, b) => b - a) as [number, number];
    const weave = Math.max(0, between) / seconds;
    const together =
      right.hits.length && left.hits.length ? weave * 0.2 + (cross ? 1.4 : 0) : 0;
    return {
      bar: number,
      right,
      left,
      ...(cross ? { cross } : {}),
      weave,
      altered,
      small: marks[i]!.reduce(
        (n, m) => n + (m.grace?.length ?? 0) + (m.signs?.length ?? 0),
        0
      ),
      hard: pair[0] + pair[1] * 0.45 + together + Math.min(6, altered.length) * 0.12,
      times,
      print: JSON.stringify(
        [right, left].map((h, k) => h.hits.map((x, n) => [times[k]![n], x.keys]))
      ),
    };
  });
}

export const average = (all: number[]) =>
  all.reduce((a, b) => a + b, 0) / Math.max(1, all.length);
export const middle = (all: number[], at = 0.5) =>
  all.toSorted((a, b) => a - b)[Math.min(all.length - 1, Math.floor(all.length * at))] ??
  0;
