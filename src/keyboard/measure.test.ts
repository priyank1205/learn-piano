import { expect, it } from 'vitest';
import {
  beatMs,
  check,
  inOrder,
  keysOf,
  lateOne,
  place,
  read,
  shiftFor,
  soundDelay,
  windowMs,
} from './measure.ts';

const START = 50_000;
/** A repeatable wobble, so a failure can be run again. */
function random(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}
/** Bell-shaped, because that is how people tap. */
function tapper(
  delay: number,
  wobble: number,
  seed: number,
  beats: number = check.beats
) {
  const r = random(seed);
  const bell = () => Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r());
  return Array.from(
    { length: beats },
    (_, i) => START + i * beatMs + delay + bell() * wobble
  );
}
const heard = (times: number[]) => read(place(times, START, check.beats));

it('finds the delay behind ordinary, wobbly tapping', () => {
  // A quarter of the wobble is what sixteen taps leave behind.
  for (const delay of [0, 35, 90, 160, 220, 290])
    for (let seed = 1; seed <= 40; seed++) {
      const r = heard(tapper(delay, 25, seed));
      expect(Math.abs(r.ms - delay), delay + '/' + seed).toBeLessThan(30);
      if (delay >= 90) expect(r.outcome).toBe('allow');
    }
});

it('leaves close playing alone and allows for tapping a touch early', () => {
  expect(heard(tapper(5, 4, 3))).toMatchObject({ outcome: 'fair' });
  expect(shiftFor(heard(tapper(5, 4, 3)))).toBe(0);
  const early = heard(tapper(-35, 6, 3));
  expect(early.outcome).toBe('allow');
  expect(shiftFor(early)).toBeLessThan(-25);
  // Nothing can sound before it is played, so don’t blame the equipment.
  expect(heard(tapper(-110, 8, 3)).outcome).toBe('ahead');
});

it('never turns unsteady tapping into a correction', () => {
  expect(heard(tapper(80, 25, 5).slice(0, 9)).outcome).toBe('few');
  expect(heard([]).outcome).toBe('few');
  let wrong = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const r = heard(tapper(0, 110, seed));
    if (shiftFor(r)) wrong++;
  }
  expect(wrong).toBeLessThan(9);
  const speeding = tapper(0, 5, 2).map((t, i) => t - i * 12);
  expect(heard(speeding)).toMatchObject({ outcome: 'drift' });
  expect(shiftFor(heard(speeding))).toBe(0);
});

it('counts a bounced key once and shrugs off a stray tap', () => {
  const times = tapper(90, 6, 4);
  const r = heard([...times, times[3]! + 210, times[9]! - 180]);
  expect(r.taps).toHaveLength(check.beats);
  expect(Math.abs(r.ms - 90)).toBeLessThan(8);
});

it('names the note played late on purpose, and only that one', () => {
  for (const by of [130, 200, 330, 450])
    for (let odd = 0; odd < check.trick; odd++) {
      const times = tapper(0, 18, odd + 7, check.trick);
      times[odd] = START + odd * beatMs + by;
      expect(lateOne(inOrder(times, START, check.trick))?.beat, by + '/' + odd).toBe(odd);
    }
  expect(lateOne(inOrder(tapper(0, 12, 9, check.trick), START, check.trick))).toBe(
    undefined
  );
  expect(lateOne([])).toBeUndefined();
});

it('marks taps the way a tune at this speed would', () => {
  expect(windowMs).toBe(120);
});

it('spots a transposed keyboard and an end key that was missed', () => {
  expect(keysOf(36, 96)).toEqual({ count: 61, moved: 0, whole: true });
  expect(keysOf(38, 98).moved).toBe(2);
  expect(keysOf(24, 84).moved).toBe(-12);
  expect(keysOf(21, 108)).toEqual({ count: 88, moved: 0, whole: true });
  expect(keysOf(36, 95).whole).toBe(false);
});

it('counts a hidden headphone delay as part of the wait for sound', () => {
  expect(soundDelay(22, 0)).toBe(22);
  expect(soundDelay(22, 170)).toBe(192);
  expect(soundDelay(null, 170)).toBeNull();
});
