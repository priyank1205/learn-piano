import type { NormalizedEvent } from '../midi.ts';
import { keyName } from '../theory.ts';
import { limits, type Size } from './range.ts';

type Input = Pick<
  NormalizedEvent,
  'portId' | 'channel' | 'pitch' | 'velocity' | 'type' | 'ts' | 'cc'
>;
export type Probe = {
  channel?: number;
  ends: number;
  soft?: number;
  touch?: boolean;
  down?: boolean;
  pedal?: boolean;
  issue?: string;
};
export function probe(old: Probe, e: Input, size: Size, port: string): Probe {
  if (e.portId !== port || (old.channel !== undefined && old.channel !== e.channel))
    return old;
  if (old.ends < 2) {
    if (e.type !== 'on') return old;
    const target = limits[size][old.ends]!;
    if (e.pitch !== target)
      return {
        ends: 0,
        issue:
          'Heard ' +
          keyName(e.pitch) +
          '. Check the size and reset transpose or octave shift. Start on the lowest key.',
      };
    return { channel: e.channel, ends: old.ends + 1 };
  }
  if (e.type === 'cc' && e.cc?.num === 64) {
    const down = e.cc.val >= 64;
    return { ...old, down, pedal: old.pedal || (!!old.down && !down) };
  }
  if (e.type === 'on' && e.pitch === 60)
    return {
      ...old,
      soft: e.velocity,
      touch: old.touch || (old.soft !== undefined && old.soft !== e.velocity),
    };
  return old;
}

export type Played = {
  at: number;
  channel?: number;
  first?: number;
  held?: number[];
  issue?: string;
};
export function follow(
  steps: readonly { keys: number[] }[],
  old: Played,
  e: Input,
  port: string
): Played {
  const step = steps[old.at];
  if (
    !step ||
    old.issue ||
    e.portId !== port ||
    e.type !== 'on' ||
    (old.channel !== undefined && e.channel !== old.channel)
  )
    return old;
  const first = old.first ?? e.ts;
  const held = old.held ?? [];
  const next = step.keys.filter((n) => !held.includes(n));
  if (!next.includes(e.pitch))
    return {
      ...old,
      issue:
        'Heard ' +
        keyName(e.pitch) +
        '. Look for ' +
        next.map(keyName).join(' + ') +
        ' at group ' +
        (old.at + 1) +
        '.',
    };
  if (e.ts - first > 150 || e.ts < first)
    return { ...old, issue: 'Play the keys in group ' + (old.at + 1) + ' together.' };
  return next.length === 1
    ? { at: old.at + 1, channel: e.channel }
    : { ...old, first, held: [...held, e.pitch], channel: e.channel };
}

/** Show only the affected keys. A melody sharing the bass pitch class
 * stays out of the instruction when its octave hasn't changed. */
export function octaveChange(before: number[], after: number[]) {
  const added = after.filter((k) => !before.includes(k));
  if (!added.length) return;
  const from = before.filter((k) =>
    added.some((n) => (n < 36 ? k === n + (n < 24 ? 24 : 12) : k === n - 12))
  );
  const to = after.filter((k) => added.includes(k) || from.includes(k));
  return (
    (from.length ? from.map(keyName).join(' + ') + ' → ' : 'Reach ') +
    to.map(keyName).join(' + ')
  );
}
