import { timingWindowMs } from '../grade/types.ts';
import { median, percentile } from '../stats.ts';

/** The timing half of the keyboard check, with no sound or screen in it. */

export const check = { bpm: 90, countIn: 4, beats: 16, trick: 8 } as const;
export const beatMs = 60000 / check.bpm;
/** The same allowance a tune at this speed gives. */
export const windowMs = timingWindowMs(beatMs);

/** One tap, by the click it belongs to. Late is positive. */
export interface Tap {
  beat: number;
  ms: number;
}

/** Match taps to clicks. Headphones can be late by more than a third of a beat,
 * so look at where the taps fall as a group before deciding whose click is whose. */
export function place(times: readonly number[], start: number, beats: number): Tap[] {
  const at = times.map((t) => (t - start) / beatMs);
  const [x, y] = at.reduce(
    ([x, y], b) => [x + Math.cos(2 * Math.PI * b), y + Math.sin(2 * Math.PI * b)],
    [0, 0]
  );
  const lean = Math.atan2(y, x) / (2 * Math.PI);
  const taps = new Map<number, Tap>();
  for (const b of at) {
    const beat = Math.round(b - lean);
    const tap = { beat, ms: (b - beat) * beatMs };
    const twin = taps.get(beat);
    // A key that bounced, or two fingers. Keep the one that fits the rest.
    const off = (t: Tap) => Math.abs(t.ms - lean * beatMs);
    if (beat >= 0 && beat < beats && (!twin || off(tap) < off(twin))) taps.set(beat, tap);
  }
  return [...taps.values()].sort((a, b) => a.beat - b.beat);
}

/** With exactly one tap for each click, the order says which is which. A tap
 * held back on purpose can then be as late as it likes. */
export function inOrder(times: readonly number[], start: number, beats: number): Tap[] {
  const taps = [...times]
    .sort((a, b) => a - b)
    .map((t, beat) => ({ beat, ms: t - start - beat * beatMs }));
  return times.length === beats && taps.every((t) => Math.abs(t.ms) < beatMs * 0.8)
    ? taps
    : place(times, start, beats);
}

export type Outcome =
  /** Too few taps to say anything. */
  | 'few'
  /** The taps wander too much to blame the equipment for any of it. */
  | 'uneven'
  /** The taps ran away from the click or fell behind it. */
  | 'drift'
  /** On the click. Nothing to change. */
  | 'fair'
  /** Evenly late, or a touch early. The app can allow for that. */
  | 'allow'
  /** Further ahead than equipment can explain. */
  | 'ahead';

export interface Reading {
  outcome: Outcome;
  /** The middle of the taps, against the click. */
  ms: number;
  /** How wide the middle half of the taps is. */
  spread: number;
  taps: Tap[];
}

/** Below this nobody could hear or feel the difference. */
const CLOSE_MS = 20;
const SPREAD_MS = 90;
const DRIFT_MS = 60;
/** People tap a little before a click they expect. More than this is hurrying. */
const EARLY_MS = 60;

export function read(taps: Tap[], beats: number = check.beats): Reading {
  if (taps.length < beats * 0.75) return { outcome: 'few', ms: 0, spread: 0, taps };
  const all = taps.map((t) => t.ms);
  const ms = median(all);
  const spread = percentile(all, 0.75) - percentile(all, 0.25);
  const half = taps.length >> 1;
  const moved =
    median(taps.slice(half).map((t) => t.ms)) -
    median(taps.slice(0, half).map((t) => t.ms));
  const outcome: Outcome =
    Math.abs(moved) > DRIFT_MS
      ? 'drift'
      : spread > SPREAD_MS
        ? 'uneven'
        : Math.abs(ms) <= CLOSE_MS
          ? 'fair'
          : ms < -EARLY_MS
            ? 'ahead'
            : 'allow';
  return { outcome, ms, spread, taps };
}

/** What to take off every note from now on. */
export const shiftFor = ({ outcome, ms }: Reading) =>
  outcome === 'allow' || outcome === 'ahead' ? Math.round(ms / 5) * 5 : 0;

/** The tap played late on purpose: the one furthest behind the others. */
export function lateOne(taps: readonly Tap[]): Tap | undefined {
  const last = taps.reduce<Tap | undefined>(
    (a, b) => (a && a.ms >= b.ms ? a : b),
    undefined
  );
  if (!last) return;
  const rest = taps.filter((t) => t !== last).map((t) => t.ms);
  return rest.length >= 3 && last.ms - median(rest) >= CLOSE_MS * 2.5 ? last : undefined;
}

/** What the lowest and highest keys say about the keyboard. */
export function keysOf(low: number, high: number) {
  const count = high - low + 1;
  // A 61-key keyboard starts on C2. Transpose and octave buttons move all of it.
  const moved = count === 61 ? low - 36 : count === 88 ? low - 21 : 0;
  return {
    count,
    moved,
    whole: count === 61 || count === 49 || count === 76 || count === 88,
  };
}

export interface KeyboardCheck {
  at: number;
  /** Taken off every note the app hears. */
  shiftMs: number;
  spreadMs: number;
  /** From pressing a key to hearing it, if the app could tell. */
  delayMs: number | null;
  low?: number;
  high?: number;
  /** The pianist said the app found the late note. */
  agreed?: boolean;
}

/** Slow enough to feel. Nothing the app does can hide this one. */
export const SLOW_SOUND_MS = 60;
/** The app can only see the delay the Mac reports. A wireless headset often
 * leaves some out, and it shows up as evenly late taps instead. */
export const soundDelay = (reported: number | null, shiftMs: number) =>
  reported === null ? null : Math.round(reported + (shiftMs > 40 ? shiftMs : 0));

/** What the check changed, in a few words. */
export const allowed = (shift: number) =>
  shift > 0
    ? 'Taking ' + shift + ' ms off every note'
    : shift < 0
      ? 'Allowing for notes ' + -shift + ' ms early'
      : 'Nothing to correct';
