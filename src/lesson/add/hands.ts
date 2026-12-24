import { Key } from 'tonal';
import { weighKeys, countOf, type RawNote, type RawScore } from '../auto/raw.ts';
import type { Line, Source } from './source.ts';

// Decide which hand plays what.

export type Role = 'right' | 'left' | 'both' | 'none';
export type Roles = Record<string, Role>;

const middle = (line: Line) => {
  const all = line.notes.map((n) => n.pitch).sort((a, b) => a - b);
  return all[all.length >> 1] ?? 60;
};
/** A first guess, which the person can change. */
export function guessRoles(lines: readonly Line[]): Roles {
  const roles: Roles = Object.fromEntries(lines.map((l) => [l.id, 'none' as Role]));
  const named = (what: RegExp) => lines.find((l) => l.notes.length && what.test(l.name));
  const right = named(/\bright\b|\br\.?h\b|upper staff|treble/i);
  const left = named(/\bleft\b|\bl\.?h\b|lower staff|bass clef/i);
  if (right && left) return { ...roles, [right.id]: 'right', [left.id]: 'left' };
  const used = lines.filter((l) => l.notes.length);
  const piano = used.filter((l) => l.piano);
  const from = piano.length ? piano : used;
  const top = from.toSorted((a, b) => b.notes.length - a.notes.length).slice(0, 2);
  const [high, low] = top.sort((a, b) => middle(b) - middle(a));
  if (!high) return roles;
  // One line, or two that sit on top of each other, is a whole keyboard part.
  if (!low || low.notes.length < high.notes.length / 12)
    return { ...roles, [high.id]: 'both' };
  return { ...roles, [high.id]: 'right', [low.id]: 'left' };
}

type Bare = Omit<RawNote, 'hand'>;
/** Share one line of notes between two hands: each stays within reach, moves as
 * little as it can, and the dividing line drifts instead of jumping. */
export function splitHands(notes: readonly Bare[], point: number): RawNote[] {
  const groups: Bare[][] = [];
  for (const n of notes.toSorted((a, b) => a.at - b.at || a.pitch - b.pitch)) {
    const last = groups.at(-1);
    if (last && Math.abs(last[0]!.at - n.at) < 0.01) last.push(n);
    else groups.push([n]);
  }
  interface Path {
    cost: number;
    left?: number;
    right?: number;
    /** How many of this group go to the left hand. */
    cut: number;
    line: number;
    from?: Path;
  }
  let paths: Path[] = [{ cost: 0, cut: 0, line: point }];
  let before = groups[0]?.[0]?.at ?? 0;
  for (const g of groups) {
    const time = Math.max(0.5, g[0]!.at - before);
    before = g[0]!.at;
    const next: Path[] = [];
    for (let cut = 0; cut <= g.length; cut++) {
      const low = g.slice(0, cut).map((n) => n.pitch);
      const high = g.slice(cut).map((n) => n.pitch);
      const span = (all: number[]) => (all.length ? all.at(-1)! - all[0]! : 0);
      let own = 0;
      for (const side of [low, high]) {
        own += Math.max(0, span(side) - 12) * 1.5 + Math.max(0, side.length - 4) * 3;
      }
      const line = low.length
        ? high.length
          ? (low.at(-1)! + high[0]!) / 2
          : low.at(-1)! + 3
        : high[0]! - 3;
      own += Math.abs(line - point) * 0.045;
      const centre = (side: number[]) => (side[0]! + side.at(-1)!) / 2;
      let best: Path | undefined;
      for (const p of paths) {
        let cost = p.cost + own + Math.min(14, Math.abs(line - p.line)) * 0.09;
        const move = (to: number[], from?: number) =>
          to.length && from !== undefined
            ? Math.min(24, Math.max(0, Math.abs(centre(to) - from) - 3)) *
              (0.16 / Math.sqrt(time))
            : 0;
        cost += move(low, p.left) + move(high, p.right);
        if (!best || cost < best.cost)
          best = {
            cost,
            cut,
            line,
            left: low.length ? centre(low) : p.left,
            right: high.length ? centre(high) : p.right,
            from: p,
          };
      }
      next.push(best!);
    }
    // Keep the few ways that still look sensible.
    paths = next.sort((a, b) => a.cost - b.cost).slice(0, 12);
  }
  const out: RawNote[] = [];
  let path: Path | undefined = paths[0];
  for (let i = groups.length - 1; i >= 0 && path; i--) {
    for (const [k, n] of groups[i]!.entries())
      out.push({ ...n, hand: k < path.cut ? 'bass' : 'treble' });
    path = path.from;
  }
  return out.sort((a, b) => a.at - b.at || a.pitch - b.pitch);
}

/** The score a lesson is made from. */
export function toRaw(source: Source, roles: Roles, point = 60): RawScore {
  const notes = source.lines.flatMap((l): RawNote[] => {
    const role = roles[l.id] ?? 'none';
    if (role === 'none') return [];
    if (role === 'both') return splitHands(l.notes, point);
    return l.notes.map((n) => ({ ...n, hand: role === 'left' ? 'bass' : 'treble' }));
  });
  // Two lines can hold the same key. It is still one key.
  const seen = new Map<string, RawNote>();
  for (const n of notes) {
    const key = n.at.toFixed(3) + '/' + n.pitch + (n.small ? '/small' : '');
    const twin = seen.get(key);
    if (twin) twin.length = Math.max(twin.length, n.length);
    else seen.set(key, n);
  }
  const { meter, unit } = countOf(source.time);
  const all = [...seen.values()];
  return {
    time: source.time,
    meter,
    unit,
    tempo: Math.max(30, Math.min(240, Math.round(((source.tempo ?? 90) * 4) / unit))),
    ...(source.bars ? { bars: source.bars } : {}),
    ...(source.keys?.length ? { keys: checkKeys(source, all, meter * unit) } : {}),
    notes: all,
  };
}

/** Files often say major when they mean its relative minor. The notes know. */
function checkKeys(source: Source, notes: RawNote[], bar: number) {
  return source.keys!.map(([from, tonic, mode], i, keys) => {
    const to = keys[i + 1]?.[0] ?? Infinity;
    const here = notes.filter((n) => n.at >= (from - 1) * bar && n.at < (to - 1) * bar);
    if (here.length < 8) return [from, tonic, mode] as [number, string, string];
    const relatives = weighKeys(here).filter((k) => sameSignature(k, tonic, mode));
    const best = relatives[0];
    return [from, best?.tonic ?? tonic, best?.mode ?? mode] as [number, string, string];
  });
}
const signature = (tonic: string, mode: string) =>
  (mode === 'minor' ? Key.minorKey(tonic) : Key.majorKey(tonic)).alteration;
const sameSignature = (k: { tonic: string; mode: string }, tonic: string, mode: string) =>
  signature(k.tonic, k.mode) === signature(tonic, mode);
