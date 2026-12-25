import { it, expect } from 'vitest';
import { lessons, syllabus } from '../curriculum/syllabus.ts';
import { exampleStudy } from './path.ts';
import {
  bridge,
  ideas,
  preparation,
  studyDetails,
  startingTempo,
  nextTempo,
} from './pathCoach.ts';
import { keyboardFor } from '../curriculum/check.ts';

it('starts each stage with a bridge and each lesson with a distinct teaching idea', () => {
  expect(Object.keys(bridge)).toEqual(syllabus.map((s) => s.id));
  expect(Object.keys(ideas).sort()).toEqual(lessons.map((l) => l.id).sort());
  expect(new Set(Object.values(ideas).map((x) => x[1])).size).toBe(lessons.length);
});
it.each(lessons)('makes a playable, correctly spelled first move for $id', (l) => {
  l.studies.forEach((target, i) => {
    const source = exampleStudy(l, i);
    if (l.kind === 'ear') expect(source.steps).not.toEqual(target.steps);
    const { study, action, details, from } = preparation(l, i, source);
    expect(action).toBeTruthy();
    expect(study.steps.length).toBeGreaterThan(0);
    expect(study.steps.length).toBeLessThanOrEqual(5);
    expect(study.steps[0]!.at).toBe(0);
    expect(study.beats).toBeGreaterThan(study.steps.at(-1)!.at);
    expect(details).toHaveLength(study.steps.length);
    const [low, high] = keyboardFor(study).range;
    study.steps.forEach((step, n) => {
      expect(step.keys.length).toBeGreaterThan(0);
      const original = source.steps[from + n]!;
      expect(step.at).toBeCloseTo(original.at - source.steps[from]!.at);
      for (const key of step.keys) {
        expect(original.keys).toContain(key);
        expect(key).toBeGreaterThanOrEqual(Math.max(low, 36));
        expect(key).toBeLessThanOrEqual(Math.min(high, 96));
        expect(study.spelling?.[key]).toBe(source.spelling?.[key]);
      }
    });
    if (
      [
        'first-scale',
        'sharp-scales',
        'flat-scales',
        'parallel',
        'minor',
        'last-majors',
        'concert-scales',
        'arp-one',
        'long-arp',
      ].includes(l.id)
    ) {
      const all = studyDetails(l, target);
      expect(
        all.every((x) => x.finger),
        target.title
      ).toBe(true);
      if (!['arp-one'].includes(l.id))
        expect(
          all.some((x) => x.hint),
          target.title
        ).toBe(true);
    }
  });
});
it('builds from a single release, then changes starting finger', () => {
  const first = lessons[0]!;
  expect(preparation(first, 0, first.studies[0]!)).toMatchObject({
    setup: true,
    study: { steps: [{ keys: [60] }] },
    details: [{ digits: { right: '1' } }],
  });
  expect(preparation(first, 1, first.studies[1]!).details[0]?.digits).toMatchObject({
    right: '3',
  });
});
it('takes small steps after success, slows down after misses and respects the target', () => {
  const quick = lessons.find((l) => l.id === 'double-notes')!.studies[0]!;
  const pace = quick.bpm!;
  let bpm = startingTempo(quick);
  expect(bpm).toBeLessThan(pace);
  const slower = startingTempo(quick, { result: 'retry', bpm });
  expect(slower).toBeLessThan(bpm);
  expect(startingTempo(quick, { result: 'practice', mode: 'guided', bpm: slower })).toBe(
    slower
  );
  expect(startingTempo(quick, { result: 'practice', mode: 'timed', bpm })).toBe(
    nextTempo(pace, bpm)
  );
  for (let i = 0; i < 8; i++) bpm = nextTempo(pace, bpm);
  expect(bpm).toEqual(pace);
});
