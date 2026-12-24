import type { Written } from './notate.ts';
import { average, type BarFacts } from './measure.ts';

// Cut a piece into sections a person can learn in a sitting or two: where the
// music repeats, changes key, changes texture or comes to rest.

export interface Cut {
  from: number;
  to: number;
  /** An earlier section with the same music. */
  same?: Cut;
  /** Set when several sections come back in a row: the last of them. */
  through?: Cut;
  /** Bars that differ from that earlier section. */
  changed: number[];
}

const texture = (all: BarFacts[]) =>
  [
    average(all.map((f) => f.right.hits.length)),
    average(all.map((f) => f.left.hits.length)),
    average(all.map((f) => f.right.chords)) * 1.5,
    average(all.map((f) => f.left.chords)) * 1.5,
    average(all.flatMap((f) => f.right.hits.map((h) => h.seat))) / 4,
    average(all.flatMap((f) => f.left.hits.map((h) => h.seat))) / 4,
  ] as const;

/** Whether two bars are the same but for a note or two. */
function likeness(facts: BarFacts[]) {
  const sets = facts.map((f) => {
    return new Set(
      [f.right, f.left].flatMap((h, side) =>
        h.hits.flatMap((x, i) =>
          x.keys.map((k) => [side, f.times[side]![i], k].join('/'))
        )
      )
    );
  });
  const known = new Map<number, boolean>();
  return (a: number, b: number) => {
    const at = Math.min(a, b) * facts.length + Math.max(a, b);
    let is = known.get(at);
    if (is === undefined) {
      const [x, y] = [sets[a]!, sets[b]!];
      let both = 0;
      for (const k of x) if (y.has(k)) both++;
      is = x.size + y.size === 0 || both / (x.size + y.size - both) >= 0.65;
      known.set(at, is);
    }
    return is;
  };
}

/** How strongly a new section wants to start at each bar. */
function seams(facts: BarFacts[], score: Written, size: number) {
  const { keys, meter, unit } = score;
  const n = facts.length;
  const alike = likeness(facts);
  const same = (a: number, b: number) =>
    a >= 0 && b >= 0 && a < n && b < n && alike(a, b);
  return facts.map((f, i) => {
    if (!i) return 0;
    let want = 0;
    if (keys.some((k) => k[0] === f.bar)) want += 4;
    // Music that comes back starts a section, both times, and ends one.
    let starts = 0;
    let ends = 0;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      if (!same(i - 1, j - 1) && same(i, j) && same(i + 1, j + 1) && same(i + 2, j + 2))
        starts = Math.max(starts, same(i + 3, j + 3) ? 2.2 : 1);
      if (same(i - 1, j - 1) && same(i - 2, j - 2) && same(i - 3, j - 3) && !same(i, j))
        ends = Math.max(ends, same(i - 4, j - 4) ? 1.5 : 0.6);
    }
    want += starts + ends;
    const before = texture(facts.slice(Math.max(0, i - 3), i));
    const after = texture(facts.slice(i, i + 3));
    const shift = before.reduce(
      (sum, a, k) => sum + Math.abs(a - after[k]!) / (2 + Math.max(a, after[k]!) * 0.5),
      0
    );
    want += Math.min(2.4, shift);
    // A bar that comes to rest closes a phrase.
    const quiet = (g: BarFacts) => {
      const hits = [...g.right.hits, ...g.left.hits];
      const last = Math.max(0, ...hits.map((h) => h.at)) - (g.bar - 1) * meter * unit;
      return { still: 1 - last / (meter * unit), count: hits.length };
    };
    const was = quiet(facts[i - 1]!);
    const usual = average(
      facts.slice(Math.max(0, i - 4), i + 3).map((g) => quiet(g).count)
    );
    want += Math.max(0, was.still - 0.25) * 1.6;
    want += Math.max(0, Math.min(1, (usual - was.count) / Math.max(4, usual))) * 1.4;
    // Four-bar phrases are the commonest thing in this music.
    if (i % size === 0) want += 0.5;
    if (i % 4 === 0) want += 0.5;
    return want;
  });
}

/** Bars that play the same as bars heard before, as runs. */
function returns(facts: BarFacts[]) {
  const n = facts.length;
  const taken = new Array<boolean>(n).fill(false);
  const runs: { at: number; from: number; size: number }[] = [];
  const found: typeof runs = [];
  for (let at = 1; at < n; at++)
    for (let from = 0; from < at; from++) {
      if (facts[at]!.print !== facts[from]!.print) continue;
      if (from && facts[at - 1]!.print === facts[from - 1]!.print) continue;
      let size = 0;
      while (
        at + size < n &&
        from + size < at &&
        facts[at + size]!.print === facts[from + size]!.print
      )
        size++;
      const fresh = new Set(facts.slice(from, from + size).map((f) => f.print)).size;
      if (size >= 4 && fresh >= 3) found.push({ at, from, size });
    }
  for (const run of found.sort((a, b) => b.size - a.size || a.from - b.from)) {
    const span = (at: number) => Array.from({ length: run.size }, (_, i) => at + i);
    if (span(run.at).some((i) => taken[i]) || span(run.from).some((i) => taken[i]))
      continue;
    for (const i of span(run.at)) taken[i] = true;
    runs.push(run);
  }
  return runs.sort((a, b) => a.at - b.at);
}

export function cut(score: Written, facts: BarFacts[], tempo: number): Cut[] {
  const n = facts.length;
  const seconds = (score.meter * 60) / tempo;
  // Under half a minute of music, in whole phrases, and fewer bars when the
  // piece is short.
  const goal = Math.min(24 / seconds, n / (2 + n / 25));
  const size = [4, 8, 12, 16].reduce((a, b) =>
    Math.abs(Math.log(b / goal)) < Math.abs(Math.log(a / goal)) ? b : a
  );
  const want = seams(facts, score, size);
  const runs = returns(facts);
  const copy = new Map(
    runs.flatMap((r) => Array.from({ length: r.size }, (_, i) => [r.at + i, r.from + i]))
  );
  const forced = new Set(
    runs.filter((r) => r.size >= 6 || r.size >= size).flatMap((r) => [r.at, r.from])
  );
  const cost = (length: number, end: number) => {
    const off = Math.abs(length - size) / size;
    const odd = length % 4 === 0 ? 0 : length % 2 === 0 ? 0.5 : 0.9;
    const tiny = length < Math.min(4, size) ? 2.2 : length < size * 0.6 ? 0.9 : 0;
    return 1.2 + off * off * 2.2 + (end === n ? odd * 0.3 : odd) + tiny;
  };
  // The best way to cut, bar by bar.
  const best: { score: number; from: number }[] = [{ score: 0, from: -1 }];
  for (let to = 1; to <= n; to++) {
    let top = { score: -Infinity, from: 0 };
    for (let from = to - 1; from >= 0 && to - from <= size * 2.5; from--) {
      const value = best[from]!.score + (from ? want[from]! : 0) - cost(to - from, to);
      if (value > top.score) top = { score: value, from };
      // Nothing runs over a place where the music starts to repeat.
      if (forced.has(from)) break;
    }
    best.push(top);
  }
  let spans: [number, number][] = [];
  for (let to = n; to > 0; to = best[to]!.from) spans.push([best[to]!.from, to]);
  spans.reverse();
  // Music that returns is cut where it was cut the first time.
  const starts = new Set(spans.map(([from]) => from));
  for (const r of runs) {
    for (let i = 1; i < r.size; i++) {
      if (starts.has(r.from + i)) starts.add(r.at + i);
      else starts.delete(r.at + i);
    }
  }
  const edges = [...starts, n].sort((a, b) => a - b);
  spans = edges.slice(1).map((to, i) => [edges[i]!, to]);
  // A bar or two left over joins its neighbour, unless that would hide a repeat.
  const isCopy = ([from, to]: [number, number]) =>
    Array.from({ length: to - from }, (_, i) => from + i).every((i) => copy.has(i));
  for (let i = spans.length - 1; i >= 0; i--) {
    const [from, to] = spans[i]!;
    if (to - from > 2 || spans.length === 1) continue;
    const before = spans[i - 1];
    const after = spans[i + 1];
    if (before && (!after || !isCopy(before) || isCopy(after))) before[1] = to;
    else if (after) after[0] = from;
    spans.splice(i, 1);
  }
  const out: Cut[] = [];
  const fresh: Cut[] = [];
  for (const [from, to] of spans) {
    const length = to - from;
    let same: Cut | undefined;
    let changed: number[] = [];
    // The same music, or nearly, as something learned before.
    for (const c of fresh) {
      const start = c.from - 1;
      const other = c.to - c.from + 1;
      if (Math.abs(other - length) > Math.max(1, length * 0.25)) continue;
      const odd = Array.from({ length }, (_, i) => i).filter(
        (i) => i >= other || facts[from + i]!.print !== facts[start + i]!.print
      );
      if (odd.length <= length * 0.4 && (!same || odd.length < changed.length)) {
        same = c;
        changed = odd.map((i) => facts[from + i]!.bar);
      }
    }
    const before = out.at(-1);
    const due = before?.same && fresh[fresh.indexOf(before.through ?? before.same) + 1];
    // Sections that come back in the same order come back as one.
    if (same && !changed.length && !before?.changed.length && due === same) {
      before!.to = to;
      before!.through = same;
      continue;
    }
    const next: Cut = { from: from + 1, to, ...(same ? { same } : {}), changed };
    out.push(next);
    if (!same) fresh.push(next);
  }
  return out;
}
