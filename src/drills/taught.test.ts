import { describe, expect, it } from 'vitest';
import { freshRun, startNew, type FirstRun } from '../first/profile.ts';
import type { ItemState } from '../store/types.ts';
import { itemsForNode } from './registry.ts';
import { taught } from './taught.ts';

const notes = itemsForNode('kt-geography');
const pool = [
  ...notes,
  ...itemsForNode('pr-pulse-sync'),
  ...itemsForNode('ear-intervals-1'),
];
const novice = startNew(freshRun(), 1);
const labels = (stage: number, run?: FirstRun, states = new Map<string, ItemState>()) =>
  pool.filter(taught(stage, run, pool, states)).map((i) => i.label);
const knows = (...names: string[]) =>
  new Map(
    notes
      .filter((i) => names.includes(i.label))
      .map((i) => [i.itemId, { itemId: i.itemId, reps: 1, accEMA: 1 } as ItemState])
  );

describe('Daily reviews for a new player', () => {
  it('stays with the first three notes until stage 1 is done', () => {
    expect(labels(0, novice)).toEqual(['C', 'D', 'E']);
    expect(labels(0)).toEqual(['C', 'D', 'E']);
    expect(
      labels(0, { ...freshRun(), preview: true, answers: { keys: 'Fluent' } })
    ).toEqual(['C', 'D', 'E']);
  });
  it('adds letter names, pulse and ear in stage 2, and black keys in stage 4', () => {
    const second = labels(1, novice);
    expect(second.slice(0, 7)).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B']);
    expect(second.length).toBe(pool.length - 5);
    expect(labels(3, novice).length).toBe(pool.length);
  });
  it('holds nothing back from someone who already knows the keyboard', () => {
    expect(labels(0, { ...freshRun(), answers: { keys: 'Strong' } }).length).toBe(
      pool.length
    );
    const [one, two] = notes.map((i) => i.label).filter((l) => l.includes('/'));
    expect(labels(0, undefined, knows(one!)).length).toBe(3);
    expect(labels(0, undefined, knows(one!, two!)).length).toBe(pool.length);
  });
});
