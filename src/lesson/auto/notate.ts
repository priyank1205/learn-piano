import { Note } from 'tonal';
import type { Mark, Staff } from '../../reading/music.ts';
import type { Engraved } from '../score.ts';
import { suggest, type Strike } from './fingering.ts';
import { findKey, fold, near, spell, type RawNote, type RawScore } from './raw.ts';

// Write a score out: voices, note values, ties, rests and fingers. An edition
// is still better, but this is enough to read from, and always the right notes.

/** One strike of one hand, with its fingers and how hard it was to get to. */
export interface Hit extends Strike {
  at: number;
  /** When the last of its notes ends. */
  end: number;
  fingers: number[];
  effort: number;
  /** Where the thumb would rest, as a key. */
  seat: number;
}
export interface Written extends Engraved {
  hits: Record<Staff, Hit[]>;
}

const eps = 0.01;
const VALUES = [24, 16, 12, 8, 6, 4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25];
const tidy = (n: number) => Math.round(n * 3360) / 3360;
const groupBy = <T>(all: readonly T[], key: (item: T) => number) => {
  const out = new Map<number, T[]>();
  for (const item of all) {
    const k = key(item);
    const group = out.get(k);
    if (group) group.push(item);
    else out.set(k, [item]);
  }
  return out;
};
const dyadic = (n: number) => near(Math.round(n * 4) / 4, n);

/** One symbol or rest of one voice. */
interface Piece {
  at: number;
  end: number;
  notes: RawNote[];
}
interface Symbol extends Piece {
  tie: boolean;
  value?: number;
  tuplet?: number;
}

/** Let notes reach the next one, as they do in print. Players and files cut them short. */
function lengthen(notes: RawNote[], bar: number) {
  const starts = [...new Set(notes.map((n) => n.at))].sort((a, b) => a - b);
  return notes.map((n) => {
    const next = starts.find((s) => s > n.at + eps);
    let end = n.at + n.length;
    if (next !== undefined && end > next && end - next < 0.4) end = next;
    if (next !== undefined && end < next && next - end <= 0.4 * (next - n.at)) end = next;
    // Anything still off the grid ends at the nearest sensible place.
    if (!dyadic(end)) {
      const stop = (Math.floor(n.at / bar + 0.001) + 1) * bar;
      const spots = [...starts, stop, Math.round(end * 2) / 2].filter(
        (s) => s > n.at + eps
      );
      const close = spots.reduce((a, b) =>
        Math.abs(b - end) < Math.abs(a - end) ? b : a
      );
      if (Math.abs(close - end) < 0.9) end = close;
    }
    return { ...n, length: tidy(end - n.at) };
  });
}

/** Two lanes at most: whoever holds a note under another gets a voice of their own. */
function lanes(notes: RawNote[], hand: Staff) {
  const parts = new Map<string, Piece>();
  for (const n of notes) {
    const key = tidy(n.at) + '/' + tidy(n.length);
    const part = parts.get(key) ?? { at: n.at, end: n.at + n.length, notes: [] };
    part.notes.push(n);
    parts.set(key, part);
  }
  const all = [...parts.values()].sort((a, b) => a.at - b.at || b.end - a.end);
  const mean = (p: Piece) => p.notes.reduce((s, n) => s + n.pitch, 0) / p.notes.length;
  const over = (a: Piece, b: Piece) => a.at < b.end - eps && b.at < a.end - eps;
  const lone = !all.some((a, i) => all.some((b, j) => j > i && over(a, b)));
  if (lone) return [all];
  const out: [Piece[], Piece[]] = [[], []];
  let side = hand === 'treble' ? 0 : 1;
  for (const p of all) {
    const rivals = all.filter((o) => o !== p && over(o, p));
    if (rivals.length) {
      const above = rivals.reduce((s, o) => s + Math.sign(mean(p) - mean(o)), 0);
      side = above > 0 ? 0 : above < 0 ? 1 : side;
    } else {
      // Alone, it carries on in whichever voice it is nearer to.
      const [a, b] = out.map((l) => l.at(-1));
      if (a && b)
        side = Math.abs(mean(a) - mean(p)) <= Math.abs(mean(b) - mean(p)) ? 0 : 1;
    }
    let lane = out[side]!;
    const last = lane.at(-1);
    if (last && last.end > p.at + eps) {
      const other = out[1 - side]!;
      if (!other.length || other.at(-1)!.end <= p.at + eps) lane = other;
      else if (near(last.at, p.at)) {
        // Three lengths at once are written as one chord.
        last.notes.push(...p.notes);
        continue;
      } else last.end = p.at;
    }
    lane.push(p);
  }
  return out.filter((l) => l.length);
}

/** Where a beat is divided by something other than two, and by what. */
interface Group {
  from: number;
  to: number;
  parts: number;
  /** The written value of one part. */
  value: number;
}
function groups(cuts: number[], from: number, to: number, thirds: boolean): Group[] {
  const inside = cuts.filter((c) => c > from + eps && c < to - eps);
  if (inside.every(dyadic)) return [];
  const size = to - from;
  // Look inside each part of the beat first, where the parts can be told apart.
  const by = thirds ? 3 : 2;
  const seams = Array.from({ length: by - 1 }, (_, i) => from + ((i + 1) * size) / by);
  if (size > 0.9 && seams.every((s) => inside.some((c) => near(c, s))))
    return [from, ...seams].flatMap((s, i) => groups(cuts, s, seams[i] ?? to, false));
  for (const parts of [3, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 17, 18, 20, 22, 24, 48]) {
    const part = size / parts;
    const fits = (c: number) => {
      const at = (c - from) / part;
      return Math.abs(at - Math.round(at)) * part < 0.02;
    };
    if (parts % by === 0 && thirds && parts < 9) continue;
    if (!inside.every(fits)) continue;
    const power = Math.log2(part);
    const round = thirds && part >= 1 ? Math.floor : Math.ceil;
    return [{ from, to, parts, value: 2 ** round(power) }];
  }
  return [];
}
function divisions(pieces: Piece[], unit: number, bar: number) {
  const cuts = pieces.flatMap((p) => [p.at, p.end]);
  const out: Group[] = [];
  const window = unit === 2 ? 6 : unit;
  for (let from = 0; from < bar - eps;) {
    let to = Math.min(bar, from + window);
    // A slow triplet runs over the beat.
    while (
      to < bar - eps &&
      pieces.some(
        (p) => p.at < to - eps && p.end > to + eps && !(dyadic(p.at) && dyadic(p.end))
      )
    )
      to += window;
    out.push(...groups(cuts, from, to, unit % 3 === 0 || unit === 2));
    from = to;
  }
  return out;
}

/** Break a stretch of time into values that can be written, joined by ties. */
function cut(at: number, end: number, unit: number, found: Group[], rest: boolean) {
  const out: { at: number; end: number; value?: number; tuplet?: number }[] = [];
  while (end - at > 0.03) {
    const group = found.find((g) => at >= g.from - eps && at < g.to - eps);
    if (group) {
      const part = (group.to - group.from) / group.parts;
      const left = Math.round((Math.min(end, group.to) - at) / part);
      const take = [8, 6, 4, 3, 2, 1].find((n) => n <= left) ?? 1;
      const stop = Math.min(end, tidy(at + take * part));
      out.push({ at, end: stop, value: take * group.value, tuplet: group.parts });
      at = stop;
      continue;
    }
    const stop = Math.min(
      end,
      ...found.filter((g) => g.from > at + eps).map((g) => g.from)
    );
    const inside = at % unit;
    const onBeat = inside < eps || unit - inside < eps;
    let room = stop - at;
    if (!onBeat) {
      const beat = at - inside + unit;
      // A note may lean over one beat, the way a syncopation is written.
      const lean = !rest && near(inside, unit / 2) && near(room, unit) && unit % 3;
      if (!lean) room = Math.min(room, beat - at);
    } else if (rest) room = Math.min(room, unit);
    const value = VALUES.find((v) => v <= room + eps) ?? room;
    out.push({ at, end: tidy(at + value) });
    at = tidy(at + value);
  }
  return out;
}

function symbols(lane: Piece[], tied: Set<RawNote>, unit: number, bar: number) {
  const found = divisions(lane, unit, bar);
  return lane.flatMap((p) =>
    cut(p.at, p.end, unit, found, false).map((c, i): Symbol => ({
      ...c,
      notes: p.notes,
      tie: i > 0 || p.notes.every((n) => tied.has(n)),
    }))
  );
}

/** What each hand has to do, in order. */
export function strikesOf(notes: readonly RawNote[], hand: Staff): Hit[] {
  const mine = notes.filter((n) => n.hand === hand && !n.small);
  const starts = groupBy(mine, (n) => tidy(n.at));
  const out: Hit[] = [];
  for (const [at, all] of [...starts].sort((a, b) => a[0] - b[0])) {
    const keys = [...new Set(all.map((n) => n.pitch))].sort((a, b) => a - b);
    const held = mine.filter(
      (n) => n.at < at - eps && n.at + n.length > at + eps && !keys.includes(n.pitch)
    );
    const before = out.at(-1);
    const gap = before ? at - before.end : 0;
    const loose = gap > 0.5 ? 0.35 : 1;
    const printed = new Map(
      all.flatMap((n) => (n.finger ? [[n.pitch, n.finger] as const] : []))
    );
    const end = Math.max(...all.map((n) => n.at + n.length));
    out.push({
      at,
      end,
      keys,
      held: [...new Set(held.map((n) => n.pitch))],
      loose,
      printed,
      fingers: [],
      effort: 0,
      seat: 0,
    });
  }
  // A lone bass note before a chord well above it belongs to the little finger.
  if (hand === 'bass')
    for (const [i, e] of out.entries()) {
      const next = out[i + 1];
      if (e.keys.length === 1 && next && next.keys.length > 1 && !e.printed!.size)
        if (next.keys[0]! - e.keys[0]! >= 5) e.printed = new Map([[e.keys[0]!, 5]]);
    }
  for (const [i, s] of suggest(out, hand === 'bass').entries()) Object.assign(out[i]!, s);
  return out;
}

/** Hand a note over when one hand can’t hold it and the other is near. */
function share(notes: RawNote[]) {
  const all = notes.filter((n) => !n.small);
  const during = (hand: Staff, at: number) =>
    all.filter((n) => n.hand === hand && n.at <= at + eps && n.at + n.length > at + eps);
  for (const at of new Set(all.map((n) => n.at)))
    for (const hand of ['treble', 'bass'] as const) {
      const now = during(hand, at).sort((a, b) => a.pitch - b.pitch);
      if (now.length < 3 || now.at(-1)!.pitch - now[0]!.pitch <= 16) continue;
      const n = hand === 'treble' ? now[0]! : now.at(-1)!;
      const other = hand === 'treble' ? 'bass' : 'treble';
      const there = all.filter(
        (o) => o.hand === other && o.at < n.at + n.length && o.at + o.length > n.at
      );
      if (n.at === at && there.every((o) => Math.abs(o.pitch - n.pitch) <= 12))
        n.hand = other;
    }
}

export function notate(source: RawScore, compact = true): Written {
  const { time, meter, unit } = source;
  const bar = meter * unit;
  const { notes: folded, moved } = fold(source, compact);
  const staff = new Map(folded.map((n) => [n, n.hand]));
  share(folded);
  const notes = folded.sort((a, b) => a.at - b.at || a.pitch - b.pitch);
  const keys = source.keys ?? [[1, ...findKey(notes)]];
  const names = spell(notes, keys, bar);
  const start = Math.min(...notes.filter((n) => !n.small).map((n) => n.at));
  const first = start < -eps ? 0 : 1;
  const stop = Math.max(...notes.map((n) => n.at + Math.min(n.length, bar)));
  const last = Math.min(Math.ceil(stop / bar - 0.01), source.bars ?? Infinity);
  const bars = last - first + 1;
  const hits = { treble: strikesOf(notes, 'treble'), bass: strikesOf(notes, 'bass') };

  // Which finger each key gets, and whether it needs printing there.
  const finger = new Map<string, { digit: number; shown: boolean }>();
  for (const hand of ['treble', 'bass'] as const) {
    let last: number[] | undefined;
    for (const h of hits[hand]) {
      const sign = hand === 'bass' ? -1 : 1;
      const seats = h.keys.map((k, i) => {
        const all = notes.find(
          (n) => n.pitch === k && n.hand === hand && near(n.at, h.at)
        )!;
        const { letter, oct } = Note.get(names.get(all)!);
        return oct! * 7 + 'CDEFGAB'.indexOf(letter) - sign * h.fingers[i]!;
      });
      // Print a finger only where the hand moves, stretches or starts again.
      const shown = !last || h.loose < 0.5 || seats.some((s) => !last!.includes(s));
      last = seats;
      for (const [i, k] of h.keys.entries())
        finger.set(hand + tidy(h.at) + '/' + k, { digit: h.fingers[i]!, shown });
    }
  }

  const marks: Mark[][] = Array.from({ length: bars }, () => []);
  const clefs: Written['clefs'] = [];
  for (const side of ['treble', 'bass'] as const) {
    const mine = notes.filter((n) => staff.get(n) === side);
    const full = lengthen(
      mine.filter((n) => !n.small),
      bar
    );
    const origin = new Map(full.map((n, i) => [n, mine.filter((m) => !m.small)[i]!]));
    const small = mine.filter((n) => n.small);
    const parents = new Map<RawNote, RawNote>();
    let clef: Staff = side;
    let ringing = new Set<RawNote>();
    for (let b = 0; b < bars; b++) {
      const from = (b + first - 1) * bar;
      const tied = new Set<RawNote>();
      const here = full.flatMap((n) => {
        const a = Math.max(n.at, from);
        const z = Math.min(n.at + n.length, from + bar);
        if (z - a < 0.03) return [];
        const part: RawNote = { ...n, at: tidy(a - from), length: tidy(z - a) };
        origin.set(part, origin.get(n)!);
        parents.set(part, n);
        if (n.at < from - eps) {
          // A note cut short on the page doesn’t come back in the next bar.
          if (!ringing.has(n)) return [];
          tied.add(part);
        }
        return [part];
      });
      const out: Mark[] = [];
      const voices = lanes(here, side);
      const reach = new Map(
        voices.flat().flatMap((p) => p.notes.map((n) => [n, p.end] as const))
      );
      ringing = new Set(
        full.filter((n) =>
          here.some((h) => parents.get(h) === n && near(reach.get(h)!, bar))
        )
      );
      for (const [v, lane] of voices.entries())
        for (const s of symbols(lane, tied, unit, bar)) {
          const all = s.notes.toSorted((a, b) => a.pitch - b.pitch);
          const label = (n: RawNote) => names.get(origin.get(n)!)!;
          const held = s.tie ? [] : all.filter((n) => tied.has(n));
          const struck = s.tie ? [] : all.filter((n) => !tied.has(n));
          const digits = struck.map((n) => {
            const o = origin.get(n)!;
            return finger.get(o.hand + tidy(o.at) + '/' + n.pitch);
          });
          const hand = struck[0] && origin.get(struck[0])!.hand;
          const signs = [...new Set(struck.flatMap((n) => n.signs ?? []))];
          const grace = struck.length
            ? small.filter((g) => {
                const to = full.find((n) => n.at > g.at + eps && n.at - g.at < 2.2);
                return to && near(to.at, from + s.at) && (voices.length < 2 || v === 0);
              })
            : [];
          out.push({
            staff: side,
            bar: b,
            tick: s.at,
            length: tidy(s.end - s.at),
            names: all.map(label),
            tie: s.tie,
            ...(held.length ? { tied: held.map(label) } : {}),
            ...(s.tuplet ? { value: s.value, tuplet: s.tuplet } : {}),
            ...(voices.length > 1 ? { voice: v ? -1 : 1 } : {}),
            ...(digits.length && digits.every(Boolean)
              ? {
                  [digits.some((d) => d!.shown) ? 'fingers' : 'hint']: digits
                    .map((d) => d!.digit)
                    .join(''),
                }
              : {}),
            ...(signs.length ? { signs } : {}),
            ...(hand && hand !== side ? { hand } : {}),
            ...(grace.length
              ? {
                  grace: [...groupBy(grace, (g) => tidy(g.at)).values()].map((g) =>
                    g.map((n) => names.get(n)!)
                  ),
                }
              : {}),
          });
        }
      // Rests stand where nobody plays.
      const busy = out
        .map((m) => [m.tick, m.tick + m.length] as const)
        .sort((x, y) => x[0] - y[0]);
      const found = divisions(voices[0] ?? [], unit, bar);
      let at = 0;
      const rest = (to: number) => {
        if (to - at < 0.03) return;
        const all =
          near(at, 0) && near(to, bar)
            ? [{ at, end: to }]
            : cut(at, to, unit, found, true);
        for (const { at: tick, end, ...rest } of all)
          out.push({
            staff: side,
            bar: b,
            tick,
            length: tidy(end - tick),
            names: [],
            tie: false,
            ...rest,
          });
      };
      for (const [a, z] of busy) {
        rest(a);
        at = Math.max(at, z);
      }
      rest(bar);
      marks[b]!.push(...out.sort((x, y) => x.tick - y.tick));
      // Follow the hand when it leaves its usual clef for good.
      const ps = here.map((n) => n.pitch);
      if (ps.length) {
        const mean = ps.reduce((x, y) => x + y, 0) / ps.length;
        const wants: Staff =
          clef === 'treble'
            ? mean < 53 && Math.max(...ps) < 63
              ? 'bass'
              : 'treble'
            : mean > 67 && Math.min(...ps) > 57
              ? 'treble'
              : 'bass';
        if (wants !== clef)
          clefs.push([b + first, side === 'treble' ? 0 : 1, (clef = wants)]);
      }
    }
  }
  return { time, meter, unit, first, bars, keys, clefs, moved, marks, hits };
}
