import type { NormalizedEvent } from '../midi.ts';
import type { Score } from '../reading/music.ts';
import type { Skill } from './course.ts';

// Describe *only* matched key strikes. Don't use these observations to decide
// whether the pianist communicated a feeling, or whether a voice was audible.
type Tone = { bar: number; level?: number; ms?: number };
export interface Profile {
  count: number;
  bars: Tone[];
  spread?: number;
  edge?: number;
  gap?: number;
  pedal?: { presses: number; lifts: number; down: boolean };
}
export type Observation = { issue: string } | { profile: Profile; port: string };
function median(v: number[]) {
  if (!v.length) return;
  const xs = v.toSorted((a, b) => a - b);
  return Math.round(
    (xs[Math.floor((xs.length - 1) / 2)]! + xs[Math.floor(xs.length / 2)]!) / 2
  );
}
export function observe(score: Score, messages: readonly NormalizedEvent[]): Observation {
  const notes = messages.filter((m) => m.type === 'on');
  const first = notes[0];
  if (!first)
    return {
      issue: 'No played notes reached the app. Check MIDI or use your ears instead.',
    };
  if (notes.some((n) => n.portId !== first.portId || n.channel !== first.channel))
    return { issue: 'Several inputs played together. Try one keyboard and one channel.' };
  const events = messages.filter(
    (m) => m.portId === first.portId && m.channel === first.channel
  );
  const reliable =
    !events.some((m) => m.tsSynthetic) &&
    events.every((e, i) => Number.isFinite(e.ts) && (!i || e.ts >= events[i - 1]!.ts));
  const velocities = notes.map((m) => m.velocity);
  const spread = Math.max(...velocities) - Math.min(...velocities);
  const varied = notes.length >= 4 && spread >= 6 && new Set(velocities).size >= 3;
  const edges: number[] = [],
    gaps: number[] = [];
  const groups: NormalizedEvent[][] = [];
  let index = 0;
  const bars: Tone[] = [];
  for (const s of score.steps) {
    const group = notes.slice(index, index + s.keys.length);
    const bar = score.page.first! + Math.floor(s.at / score.study.meter);
    if (
      group.length !== s.keys.length ||
      !s.keys.every((k) => group.some((n) => n.pitch === k)) ||
      (reliable && group.at(-1)!.ts - group[0]!.ts > 180)
    )
      return {
        issue:
          'Couldn’t match the score at bar ' +
          bar +
          '. Try the written pitches together or keep this as a listening take.',
      };
    index += group.length;
    groups.push(group);
    if (varied && reliable && group.length > 1 && group.at(-1)!.ts - group[0]!.ts <= 80) {
      const chord = group.toSorted((a, b) => a.pitch - b.pitch);
      edges.push(chord.at(-1)!.velocity - chord[0]!.velocity);
    }
  }
  if (index !== notes.length || !groups.length)
    return { issue: 'Extra notes after the phrase. Try just the marked bars.' };
  const releases = new Map<NormalizedEvent, number>();
  const held = new Map<number, NormalizedEvent>();
  let presses = 0,
    lifts = 0,
    down = false;
  for (const e of events) {
    if (e.type === 'on') held.set(e.pitch, e);
    if (e.type === 'off') {
      const start = held.get(e.pitch);
      if (start) releases.set(start, e.ts);
      held.delete(e.pitch);
    }
    if (e.type === 'cc' && e.cc?.num === 64) {
      const next = e.cc.val >= 64;
      if (next !== down) {
        if (next) presses++;
        else lifts++;
        down = next;
      }
    }
  }
  for (let i = 0; i < score.bars; i++) {
    const at = score.steps.findIndex((s) => Math.floor(s.at / score.study.meter) === i);
    if (at < 0) continue;
    const next = score.steps.findIndex((s) => Math.floor(s.at / score.study.meter) > i);
    const levels = groups
      .slice(at, next < 0 ? undefined : next)
      .flatMap((g) => g.map((n) => n.velocity));
    bars.push({
      bar: score.page.first! + i,
      level: varied ? median(levels) : undefined,
      ms:
        reliable && next > at
          ? Math.round(groups[next]![0]!.ts - groups[at]![0]!.ts)
          : undefined,
    });
  }
  if (reliable)
    groups.forEach((g, i) => {
      const next = groups[i + 1];
      if (g.length !== 1 || next?.length !== 1 || g[0]!.pitch === next[0]!.pitch) return;
      const end = releases.get(g[0]!);
      if (end !== undefined) gaps.push(next[0]!.ts - end);
    });
  return {
    port: first.portId,
    profile: {
      count: notes.length,
      bars,
      spread: varied ? spread : undefined,
      edge: edges.length >= 2 ? median(edges) : undefined,
      gap: gaps.length >= 2 ? median(gaps) : undefined,
      pedal: presses ? { presses, lifts, down } : undefined,
    },
  };
}
export function clue(p: Profile, skill: Skill) {
  if (skill === 'pedal') {
    const pedal = p.pedal;
    return !pedal
      ? 'No sustain presses received. Judge the changes by ear.'
      : pedal.presses +
          ' sustain presses · ' +
          pedal.lifts +
          ' lifts. ' +
          (pedal.down ? 'The last signal was down. ' : '') +
          'Listen for lingering bass. Pedal depth isn’t measured.';
  }
  if (skill === 'time') {
    const spans = p.bars.filter((b) => b.ms !== undefined);
    if (!spans.length) return 'Timing unavailable. Tap along with the recording.';
    const longest = spans.toSorted((a, b) => b.ms! - a.ms!)[0]!;
    return (
      'Longest space between bar entries · ' +
      (longest.ms! / 1000).toFixed(2) +
      ' s from bar ' +
      longest.bar +
      '. Did the pulse return where you intended?'
    );
  }
  if (skill === 'touch' && p.gap !== undefined) {
    return (
      'Typical join between single notes · ' +
      (p.gap === 0
        ? 'keys met exactly'
        : Math.abs(p.gap) + ' ms of ' + (p.gap < 0 ? 'overlap' : 'space')) +
      '. Pedal may carry sound beyond the key release.'
    );
  }
  if (p.spread === undefined)
    return 'Little or no velocity variation. Use the acoustic sound to judge touch and balance.';
  if (skill === 'voice')
    return p.edge === undefined
      ? 'No reliable chord comparison. Sing the intended voice over your recording.'
      : 'In matched chords the top key was typically ' +
          (p.edge === 0
            ? 'level with'
            : Math.abs(p.edge) + ' velocity units ' + (p.edge > 0 ? 'above' : 'below')) +
          ' the bottom key. Listen for the inside voices separately.';
  return (
    'Key velocity spanned ' +
    p.spread +
    ' MIDI units. Listen for how the phrase travels through the strongest attacks.'
  );
}
export function compare(a: Profile, b: Profile, skill: Skill) {
  if (skill === 'pedal' && a.pedal && b.pedal)
    return (
      'Pedal lifts · ' +
      a.pedal.lifts +
      ' → ' +
      b.pedal.lifts +
      '. Did the change clear the old harmony?'
    );
  if (skill === 'voice' && a.edge !== undefined && b.edge !== undefined)
    return (
      'Top minus bottom key velocity · ' +
      a.edge +
      ' → ' +
      b.edge +
      '. Which line did you actually hear?'
    );
  if (skill === 'touch' && a.gap !== undefined && b.gap !== undefined)
    return (
      'Typical key gap · ' +
      a.gap +
      ' → ' +
      b.gap +
      ' ms. Negative values mean an overlap.'
    );
  if (skill === 'colour' || skill === 'time' || skill === 'touch') {
    const key = skill === 'time' ? 'ms' : 'level';
    const changes = a.bars
      .flatMap((x) => {
        const y = b.bars.find((z) => z.bar === x.bar);
        const from = x[key],
          to = y?.[key];
        return from === undefined || to === undefined ? [] : [{ bar: x.bar, from, to }];
      })
      .sort((x, y) => Math.abs(y.to - y.from) - Math.abs(x.to - x.from));
    const max = changes[0];
    if (max)
      return max.from === max.to
        ? 'The bar measurements stayed alike. What sounded different?'
        : 'Largest change · bar ' +
            max.bar +
            ' · ' +
            max.from +
            ' → ' +
            max.to +
            (key === 'ms' ? ' ms to the next entry.' : ' median key velocity.');
  }
}
