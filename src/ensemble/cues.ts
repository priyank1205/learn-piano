import { timingWindowMs } from '../grade/types.ts';
import type { Exercise } from './course.ts';

// A silent visual coordination exercise. All times share the DOM/MIDI clock.
// The pointer reaches its target on the cue. The preceding flight is the preparation.
export const instructions: Record<Exercise, string> = {
  join: 'Meet the gold dots as they land. Let the first two grey dots show the pace.',
  exchange:
    'Take turns with the other player. Tap only on gold. Keep the pulse through their turn.',
  rest: 'Count through the long rest. Join the gold dots without adding a sound in the gap.',
  follow: 'Watch the arc as the pace stretches and settles. Meet each gold landing.',
  recover:
    'Let the other players carry on through the gap. Come back on the next gold landing.',
  cut: 'Press and hold on gold. Release on the mint lift. Do it twice, even if the second hold is longer.',
};
type Action = 'press' | 'lift';
type Beat = { at: number; action?: Action; label: string };
export type Target = Beat & { action: Action };
export type Contact = { at: number; action: Action };
export type Input = 'screen' | 'space' | 'midi';
export const paces = { slow: 54, steady: 72, brisk: 90 };
export type Pace = keyof typeof paces;
export function pattern(kind: Exercise, pace: Pace, variation = 0) {
  const step = 60_000 / paces[pace];
  const alternate = variation % 2 === 1;
  const actions: Record<Exercise, number[]> = {
    join: [2, 3, 4, 5],
    exchange: [2, 3, 6, 7],
    rest: [2, 3, 7, 8],
    follow: [2, 3, 4, 5, 6],
    recover: [2, 3, alternate ? 8 : 7, alternate ? 9 : 8],
    cut: [2, -4, 6, -8],
  };
  const turns = actions[kind];
  const last = Math.abs(turns.at(-1)!);
  let at = 0;
  const beats: Beat[] = [];
  for (let i = 0; i <= last; i++) {
    const action = turns.includes(i) ? 'press' : turns.includes(-i) ? 'lift' : undefined;
    const factor =
      kind === 'follow'
        ? (alternate ? [1, 1, 1, 1.6, 1.16, 1, 1] : [1, 1, 1, 1, 1.46, 1.22, 1])[i]!
        : kind === 'cut' && i === (alternate ? 4 : 8)
          ? 1.65
          : 1;
    at += step * factor;
    const label =
      i < 2
        ? 'Watch'
        : action === 'lift'
          ? 'Release'
          : action === 'press'
            ? kind === 'cut'
              ? 'Hold'
              : 'Tap'
            : kind === 'cut'
              ? i === 5
                ? 'Wait'
                : 'Keep holding'
              : kind === 'exchange'
                ? 'Their turn'
                : kind === 'recover'
                  ? 'Listen'
                  : 'Rest';
    beats.push({ at, action, label });
  }
  const targets = beats.filter((b): b is Target => !!b.action);
  return {
    beats,
    targets,
    end: at + step * 0.65,
    window: timingWindowMs(step),
    kind,
    pace,
  };
}
export type Pattern = ReturnType<typeof pattern>;
export function flight(run: Pattern, at: number) {
  const i = run.beats.findIndex((b) => b.at > at);
  const index = i < 0 ? run.beats.length - 1 : i;
  const beat = run.beats[index]!;
  const previous = run.beats[index - 1]?.at ?? 0;
  return {
    beat,
    index,
    fraction: Math.max(0, Math.min(1, (at - previous) / (beat.at - previous))),
  };
}
export type Reading = {
  input: Input;
  pace: Pace;
  kind: Exercise;
  variation: number;
  offsets: (number | null)[];
  extra: number;
  window: number;
};
export function measure(
  run: Pattern,
  events: Contact[],
  input: Input,
  variation: number
): Reading {
  const queue = events
    .filter(
      (e) =>
        Number.isFinite(e.at) &&
        e.at >= 0 &&
        e.at <= run.end &&
        (e.action === 'press' || run.kind === 'cut')
    )
    .sort((a, b) => a.at - b.at);
  const offsets = run.targets.map((t) => {
    // Keep separate windows for estimates and for a clean hit. A stray early
    // stroke must never steal the next entrance.
    let best = -1,
      distance = run.window * 2;
    queue.forEach((e, i) => {
      const d = Math.abs(e.at - t.at);
      if (e.action === t.action && d < distance) {
        best = i;
        distance = d;
      }
    });
    return best < 0 ? null : Math.round(queue.splice(best, 1)[0]!.at - t.at);
  });
  return {
    offsets,
    extra: queue.length,
    input,
    pace: run.pace,
    kind: run.kind,
    window: run.window,
    variation,
  };
}
export function assessment(v: Reading) {
  const hits = v.offsets.filter((n) => n !== null && Math.abs(n) <= v.window).length;
  const missed = v.offsets.findIndex((n) => n === null || Math.abs(n) > v.window);
  const offset = v.offsets[missed];
  const clean = hits === v.offsets.length && v.extra === 0;
  const action = v.kind === 'cut' && missed % 2 === 1 ? 'release' : 'entry';
  const tip = v.extra
    ? 'Leave the grey dots silent. Watch the next gold dot all the way down.'
    : clean
      ? 'Take that same preparation to the piano. Watch for the gesture that comes before the sound.'
      : offset == null
        ? 'Cue ' +
          (missed + 1) +
          ' went by. Follow the whole arc before your ' +
          action +
          '. Try a slower pace.'
        : offset < 0
          ? 'Your ' + action + ' came early. Let the dot finish its fall before you move.'
          : 'Your ' +
            action +
            ' came late. Prepare as the dot rises and move with the fall.';
  return { hits, clean, tip };
}
