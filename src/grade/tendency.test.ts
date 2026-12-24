import { expect, it } from 'vitest';
import type { EventGrade } from './types.ts';
import { evenLean, tendency, tendencyCue } from './tendency.ts';

const grade = (errors: (number | null)[], gap = 500) =>
  errors.map(
    (error, index) =>
      ({
        index,
        status: error === null ? 'missing' : Math.abs(error) > 80 ? 'late' : 'on-time',
        expected: [60],
        played: [],
        onsetTs: error === null ? null : 1000 + index * gap + error,
        timingErrorMs: error,
      }) as unknown as EventGrade
  );

it('separates a steady lean from a changing speed', () => {
  expect(tendency(grade([60, 70, 55, 65, 60, 62]))).toEqual({ kind: 'behind', ms: 62 });
  expect(tendency(grade([-40, -45, -38, -42, -41, -40]))?.kind).toBe('ahead');
  expect(tendency(grade([0, -20, -45, -60, -85, -100]))?.kind).toBe('rushing');
  expect(tendency(grade([0, 22, 40, 65, 80, 105]))?.kind).toBe('dragging');
});

it('stays quiet about uneven playing, small offsets and short takes', () => {
  expect(tendency(grade([70, -60, 80, -75, 65, -70]))).toBeUndefined();
  expect(tendency(grade([10, 12, 8, 11, 9, 10]))).toBeUndefined();
  expect(tendency(grade([90, 90, null, null, 90]))).toBeUndefined();
  // One late note in a steady take is a slip, not a habit.
  expect(tendency(grade([0, 3, -4, 190, 2, -1, 0, 4]))).toBeUndefined();
});

it('gives each habit its own advice', () => {
  const cues = (['ahead', 'behind', 'rushing', 'dragging'] as const).map((kind) =>
    tendencyCue({ kind, ms: 40 })
  );
  expect(new Set(cues).size).toBe(4);
});

it('only suspects the equipment when every note is off by the same amount', () => {
  expect(evenLean(grade([85, 92, 78, 88, 84, 90]))).toBe(86);
  expect(evenLean(grade([-55, -60, -52, -58, -54, -57]))).toBe(-56);
  // A small lean, wandering hands and a change of speed are all playing.
  expect(evenLean(grade([30, 34, 28, 31, 33, 30]))).toBeUndefined();
  expect(evenLean(grade([20, 150, 60, 170, 90, 30]))).toBeUndefined();
  expect(evenLean(grade([0, 22, 40, 65, 80, 105]))).toBeUndefined();
});
