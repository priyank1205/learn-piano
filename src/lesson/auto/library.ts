import { courses, type CourseId } from '../../song/course/plan.ts';
import { barsFor } from '../../song/course/music.ts';
import facts from './signatures.json';
import { type KeyChange, type RawNote, type RawScore } from './raw.ts';

// Library scores hold pitches and times and nothing else. signatures.json adds
// the time and key signatures of the editions they came from.
const signatures: Record<string, string[]> = facts;
const TICKS = 384;

// The grids of written rhythms, in ticks, with how far off a time may be.
const plain = [
  [32, 2],
  [24, 2],
  [16, 1.2],
] as const;
const uneven = [9, 5, 10, 7, 14, 32, 11, 13, 18].map((n) => [TICKS / n, 0.9] as const);
const snap = (at: number, grids: readonly (readonly [number, number])[]) => {
  for (const [size, slack] of grids) {
    const to = Math.round(at / size) * size;
    if (Math.abs(to - at) <= slack) return to;
  }
  return undefined;
};

/** How plain a time is: a beat, half a beat, a third, a quarter, or none. */
const plainness = (at: number) => {
  const inside = ((at % TICKS) + TICKS) % TICKS;
  for (const [size, cost] of [
    [TICKS, 0],
    [TICKS / 2, 0.6],
    [TICKS / 3, 0.8],
    [TICKS / 4, 1.2],
    [TICKS / 6, 1.6],
    [TICKS / 8, 2.4],
  ] as const)
    if (Math.abs(inside - Math.round(inside / size) * size) <= 2) return cost;
  return 4;
};
/** Some editions push whole passages late by the length of a small note. This
 * finds how late each bar runs. */
function drift(bars: number[][], options: number[]) {
  type Path = { cost: number; by: number; from?: Path };
  let paths: Path[] = [0, ...options].map((by) => ({ cost: 0, by }));
  for (const row of bars) {
    const starts = [...new Set(row.filter((_, i) => i % 3 === 0))];
    paths = paths.map(({ by }) => {
      const here = starts.reduce((sum, at) => sum + plainness(at - by), 0);
      const from = paths
        .map((p) => ({ p, cost: p.cost + (p.by === by ? 0 : 7) }))
        .sort((a, b) => a.cost - b.cost)[0]!;
      return { cost: from.cost + here + (by ? 1 : 0), by, from: from.p };
    });
  }
  const out: number[] = [];
  for (
    let at: Path | undefined = paths.sort((a, b) => a.cost - b.cost)[0];
    at?.from;
    at = at.from
  )
    out.push(at.by);
  return out.reverse();
}

/** The odd amounts that notes are most often late by. */
function lateness(bars: number[][]) {
  const all = new Map<number, number>();
  for (const at of bars.flatMap((row) => row.filter((_, i) => i % 3 === 0))) {
    const by = ((at % 96) + 96) % 96;
    if (snap(by, plain) === undefined) all.set(by, (all.get(by) ?? 0) + 1);
  }
  const top = [...all].sort((a, b) => b[1] - a[1]).slice(0, 6);
  return top.map(([by]) => by);
}

type Tick = { at: number; length: number; pitch: number; hand: 'treble' | 'bass' };
/** Put every note on the grid it was written on. What fits none is a small note. */
function straighten(all: Tick[], unit: number): (Tick & { small?: boolean })[] {
  const out: (Tick & { small?: boolean })[] = [];
  for (const hand of ['treble', 'bass'] as const) {
    const mine = all.filter((n) => n.hand === hand).sort((a, b) => a.at - b.at);
    const starts = [...new Set(mine.map((n) => n.at))];
    const to = new Map<number, number>();
    for (const at of starts) {
      const easy = snap(at, plain);
      if (easy !== undefined) to.set(at, easy);
    }
    const inRun = (i: number) => {
      const round = starts.slice(Math.max(0, i - 3), i + 4);
      const gaps = round.slice(1).map((s, j) => s - round[j]!);
      const usual = gaps.toSorted((a, b) => a - b)[gaps.length >> 1] ?? 0;
      return gaps.filter((g) => Math.abs(g - usual) <= 2).length >= (usual < 40 ? 4 : 3);
    };
    for (const [i, at] of starts.entries()) {
      // Fives and sevens count only when there is a run of them.
      if (!to.has(at)) {
        if (inRun(i)) to.set(at, snap(at, uneven) ?? at);
      } else if (((starts[i + 1] ?? Infinity) - at) * unit < 0.3 * TICKS && !inRun(i))
        // Something this short on its own is a small note, wherever it falls.
        to.delete(at);
    }
    const landing = (at: number) => starts.find((s) => s > at && to.has(s));
    for (const n of mine) {
      const at = to.get(n.at);
      const next = landing(n.at);
      if (at === undefined && next !== undefined && next - n.at < 200) {
        out.push({ ...n, at: to.get(next)! - (next - n.at), small: true });
        continue;
      }
      // A small note takes its time from the note before. Give it back.
      let end = n.at + n.length;
      const cut = starts.find((s) => Math.abs(s - end) <= 1 && !to.has(s));
      const after = cut === undefined ? undefined : landing(cut);
      if (after !== undefined && after - end < 200) end = to.get(after)!;
      else end = to.get(end) ?? end;
      out.push({ ...n, at: at ?? n.at, length: Math.max(12, end - (at ?? n.at)) });
    }
  }
  return out;
}

export function fromLibrary(id: CourseId): RawScore {
  const course = courses[id];
  const known = signatures[id.replace('mutopia-', '')];
  const { meter } = course;
  const keys = known?.slice(1).map((k): KeyChange => {
    const [bar, tonic, mode] = k.split(' ');
    return [Number(bar), tonic!, mode!];
  });
  // Both hands can run late together, or one of them by an odd amount.
  const shift = (rows: number[][], late: number[]) =>
    rows.map((row, b) => row.map((v, i) => (i % 3 ? v : v - late[b]!)));
  const scale = id === 'fur-elise' ? TICKS / 192 : 1;
  const source = barsFor(id).map((row) =>
    row.map((v, i) => (i % 3 === 2 ? v : v * scale))
  );
  const both = shift(source, drift(source, [96]));
  const hands = [1, -1].map((sign) => {
    const mine = both.map((row) =>
      row.filter((_, i) => row[i - (i % 3) + 2]! * sign > 0)
    );
    return shift(mine, drift(mine, lateness(mine)));
  });
  const rows = both.map((_, b) => [...hands[0]![b]!, ...hands[1]![b]!]);
  const ticks = rows.flatMap((row, bar) =>
    Array.from({ length: row.length / 3 }, (_, i): Tick => {
      const [at, length, pitch] = row.slice(i * 3, i * 3 + 3) as [number, number, number];
      return {
        at: bar * meter * TICKS + at,
        length,
        pitch: Math.abs(pitch),
        hand: pitch < 0 ? 'bass' : 'treble',
      };
    })
  );
  // Without a source to say so, beats that split in three are compound time.
  const share = (size: number) =>
    ticks.filter((n) => n.at % TICKS && n.at % size === 0).length;
  const compound = !known && share(TICKS / 3) > 3 * share(TICKS / 4);
  const time: [number, number] = known
    ? (known[0]!.split('/').map(Number) as [number, number])
    : compound
      ? [meter * 3, 8]
      : [meter, 4];
  const unit = (time[0] * 16) / time[1] / meter;
  return {
    time,
    meter,
    unit,
    tempo: course.tempo,
    bars: course.bars,
    keys: keys?.length ? keys : undefined,
    notes: straighten(ticks, unit).map((n): RawNote => ({
      ...n,
      at: (n.at / TICKS) * unit,
      length: (n.length / TICKS) * unit,
    })),
  };
}
