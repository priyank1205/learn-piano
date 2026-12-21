import type { Lesson } from './course.ts';
import type { Exercise, Guide } from './music.ts';
import { names } from '../curriculum/patterns.ts';

export type Practice = {
  name: string;
  cue: string;
  music: Exercise;
  origin: number[];
  cycle?: boolean;
};
type Picked = { at: number; keys: number[]; fingers: Guide; source: number };

// Preserve the exact written timing within a hand. Empty beats between
// attacks stay in the example, including rests in the repetition studies.
function adapt(
  ex: Exercise,
  items: Picked[],
  hand = ex.hand
): Pick<Practice, 'music' | 'origin'> {
  const first = items[0]!.at;
  const steps = items.map(({ at, keys }) => ({ at: at - first, keys }));
  const last = steps.at(-1)!.at;
  return {
    origin: items.map((i) => i.source),
    music: {
      ...ex,
      hand,
      steps,
      fingers: items.map((s) => s.fingers),
      beats: Math.floor(last + 1e-6) + 1,
    },
  };
}

export function toolsFor(lesson: Lesson, point: number): Practice[] {
  const ex = lesson.exercise;
  const items = ex.steps.map((step, source) => ({
    ...step,
    source,
    fingers: ex.fingers[source]!,
  }));
  const options: Practice[] = [];
  const pivot = Math.min(Math.max(1, point), items.length - 1);
  const note = names(items[pivot]!.keys, ex);
  const pair = items.slice(pivot - 1, pivot + 1);
  options.push({
    name: pair.some((s) => s.keys.length > 1) ? 'Two-shape loop' : 'Two-note loop',
    cue: 'Play into ' + note + '. Let go in the gap, then make the same move again.',
    ...adapt(ex, [
      ...pair,
      ...pair.map((s) => ({ ...s, at: s.at + Math.ceil(pair[1]!.at - pair[0]!.at) + 1 })),
    ]),
  });
  const chain = items.slice(Math.max(0, pivot - 4), pivot + 1);
  let time = 0;
  const joined: Picked[] = [];
  for (const length of new Set([2, 3, chain.length])) {
    const segment = chain.slice(-length);
    joined.push(...segment.map((s) => ({ ...s, at: time + s.at - segment[0]!.at })));
    time = Math.ceil(joined.at(-1)!.at) + 1;
  }
  if (chain.length > 2)
    options.push({
      name: 'Build backwards',
      cue:
        'Start with the ending. Add earlier notes and land on ' +
        names(chain.at(-1)!.keys, ex) +
        ' each time.',
      ...adapt(ex, joined),
    });
  if (typeof ex.subdivision === 'object') {
    const beat = Math.min(ex.beats - 2, Math.floor(items[pivot]!.at));
    const cycle = items.filter((s) => s.at >= beat && s.at <= beat + 1);
    options.push({
      name: 'One beat together',
      cue: 'Start on both hands and stop on the next shared beat. Hear the rhythm once before you join in.',
      ...adapt(ex, cycle),
      cycle: true,
    });
  }
  if (ex.hand === 'Both') {
    for (const side of ['left', 'right'] as const) {
      const half = items.flatMap((s) => {
        const digits = s.fingers[side];
        if (!digits) return [];
        const keys =
          side === 'left' ? s.keys.slice(0, digits.length) : s.keys.slice(-digits.length);
        return [{ ...s, keys, fingers: { [side]: digits } }];
      });
      if (half.length >= 2)
        options.push({
          name: side === 'left' ? 'Left alone' : 'Right alone',
          cue: 'Play this part alone. Tap the missing rhythm lightly on your knee before putting the hands back together.',
          ...adapt(ex, half, side === 'left' ? 'Left' : 'Right'),
        });
    }
  } else if (items.some((s) => s.keys.length > 1)) {
    const side = ex.hand === 'Left' ? 'left' : 'right';
    for (const i of [0, -1]) {
      const voice = items.map((s) => ({
        ...s,
        keys: [s.keys.at(i)!],
        fingers: { [side]: s.fingers[side]!.at(i)! },
      }));
      options.push({
        name: i ? 'Upper voice' : 'Lower voice',
        cue: 'Use the same fingers you’ll need in the full shapes. Sing the line before adding the other notes.',
        ...adapt(ex, voice),
      });
    }
  }
  if (lesson.id === 'octave-line') {
    for (const hand of ['Right', 'Left'] as const) {
      const octave = items.map((s) => ({
        ...s,
        fingers: hand === 'Right' ? { right: '15' } : { left: '51' },
      }));
      options.push({
        name: hand + ' octaves',
        cue: 'Only if an octave feels easy. Play one pair, release fully and stop if it feels tight. Use both hands for the full study.',
        ...adapt(ex, octave, hand),
      });
    }
  }
  // Keep each pair's span and all long rests. Never swing a polyrhythm.
  if (typeof ex.subdivision === 'number') {
    const gap = Math.min(...items.slice(1).map((s, i) => s.at - items[i]!.at));
    for (const sign of [1, -1]) {
      let second = false;
      const varied = items.map((s, i) => {
        if (!i || s.at - items[i - 1]!.at > gap + 0.00001) second = false;
        else second = !second;
        const next = items[i + 1];
        return second && next && Math.abs(next.at - s.at - gap) < 0.00001
          ? { ...s, at: s.at + sign * gap * 0.5 }
          : s;
      });
      if (varied.some((s, i) => s.at !== items[i]!.at))
        options.push({
          name: sign === 1 ? 'Long then short' : 'Short then long',
          cue:
            sign === 1
              ? 'Give the first note three slots and the second one slot. Keep the next pair on time.'
              : 'Give the first note one slot and the next three. Return to even notes in the full pattern.',
          ...adapt(ex, varied),
        });
    }
  }
  return options;
}
