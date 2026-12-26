import { expect, it } from 'vitest';
import { library } from '../live/plan.ts';
import {
  advanceStage,
  stageHistory,
  stagePlan,
  livePlan,
  type StageEntry,
  type StageEvent,
} from './stage.ts';

const work = 'Evening study';
const day = (n: number) => new Date(2026, 2, 7 + n, 21).getTime();
const programme: Extract<StageEvent, { type: 'programme' }> = {
  type: 'programme',
  order: [work],
  room: 'Hall, dry acoustic',
  minutes: 9,
};
const anchors = {
  type: 'anchors',
  entry: 'Slow middle',
  rejoin: 'Last octave',
  intention: 'Make each return quieter.',
} as const;
const dress = {
  type: 'dress',
  minutes: 8,
  result: 'held',
  heard: 'Quiet last phrase',
  by: 'self',
} as const;
const decision = {
  type: 'decision',
  choice: 'mock',
  why: 'I want to test the page turns alone.',
} as const;
const debrief = {
  ...dress,
  type: 'debrief',
  audience: false,
  lesson: 'I had more space at the end.',
} as const;
const save = (s: StageEntry[], e: StageEvent, n: number) =>
  advanceStage(s, e, work, day(n));
const plan = (s: StageEntry[], n: number) => stagePlan(s, work, day(n));
const open = (order = [work]) => save([], { ...programme, order }, 0);
const prepared = () => save(open(), anchors, 0);
const pair = () => save(save(prepared(), dress, 1), { ...dress, result: 'recovered' }, 2);

it('protects the source and award boundaries across local days, including a daylight saving weekend', () => {
  expect(() => open(['Something else'])).toThrow();
  expect(() => open([work, 'EVENING  Study'])).toThrow();
  expect(() => save(open(), { ...anchors, entry: anchors.rejoin }, 0)).toThrow();
  const a = prepared();
  expect(plan(a, 0)).toMatchObject({ step: 'dress', ready: false, minutes: 14, days: 0 });
  expect(() => save(a, dress, 0)).toThrow();
  expect(() => save(a, { ...dress, minutes: Infinity }, 1)).toThrow();
  expect(() => save(a, { ...dress, by: 'listener' }, 1)).toThrow();
  const first = save(a, dress, 1);
  expect(plan(first, 1).days).toBe(1);
  expect(() => save(first, dress, 1)).toThrow();
  expect(() => save(first, decision, 2)).toThrow();
  const stage = pair();
  expect(plan(stage, 2)).toMatchObject({
    step: 'decision',
    ready: true,
    days: 2,
    done: false,
  });
  const mock = save(stage, decision, 2);
  expect(() => save(mock, debrief, 2)).toThrow();
  expect(() => save(mock, { ...debrief, audience: true }, 3)).toThrow();
  const done = save(mock, debrief, 3);
  expect(plan(done, 3)).toMatchObject({
    step: 'done',
    done: true,
    performed: false,
    ready: false,
    report: debrief.lesson,
  });
  expect(() => save(done, debrief, 4)).toThrow();
  expect(plan(done, 1).step).toBe('dress');
  expect(() => save(done, dress, 1)).toThrow();
});

it('requires a tested adjustment and new pair after any break, loss of intent or excess time', () => {
  const first = save(prepared(), dress, 1);
  for (const patch of [
    { result: 'entry' },
    { result: 'restart' },
    { result: 'help' },
    { result: 'sound' },
    { minutes: 9.5 },
  ] satisfies Partial<typeof dress | StageEvent>[]) {
    const miss = save(first, { ...dress, ...patch }, 2);
    expect(plan(miss, 2)).toMatchObject({ step: 'repair', days: 0 });
    expect(() => save(miss, dress, 3)).toThrow();
    const fix = save(
      miss,
      { type: 'repair', note: 'A slower release made the change clear.' },
      3
    );
    expect(plan(fix, 3).ready).toBe(false);
    expect(plan(save(fix, dress, 4), 4).days).toBe(1);
  }
  const defer = save(pair(), { ...decision, choice: 'defer' }, 2);
  expect(plan(defer, 2).step).toBe('repair');
  const failed = save(save(pair(), decision, 2), { ...debrief, result: 'restart' }, 3);
  expect(plan(failed, 3)).toMatchObject({
    step: 'repair',
    done: false,
    performed: false,
  });
});

it('respects a planned event date and distinguishes an audience from an external review', () => {
  const set = save(pair(), { type: 'reschedule', date: '2026-03-14' }, 2);
  const audience = save(set, { ...decision, choice: 'audience' }, 2);
  expect(plan(audience, 3)).toMatchObject({ needsListener: true, ready: false });
  expect(() => save(audience, { ...debrief, audience: true }, 3)).toThrow();
  expect(() => save(audience, { type: 'reschedule', date: '2026-04-31' }, 3)).toThrow();
  expect(plan(save(audience, decision, 3), 3)).toMatchObject({
    needsListener: false,
    ready: true,
  });
  expect(plan(save(audience, { type: 'reschedule', date: '' }, 3), 3).ready).toBe(true);
  const full = save(
    audience,
    { ...debrief, audience: true, by: 'listener', feedback: 'The bass was clear.' },
    7
  );
  expect(plan(full, 7)).toMatchObject({
    performed: true,
    done: true,
    needsListener: false,
  });
  expect(stageHistory(full).at(-1)).toMatchObject({
    title: 'Audience performance',
    note: expect.stringContaining('The bass was clear.'),
  });
  expect(stageHistory(full)[1]!.cue).toContain(anchors.rejoin);
});

it('matches live work identity and order without transferring any performance credit', () => {
  expect(livePlan(plan(prepared(), 1), [], 'fur-elise')).toEqual(library('fur-elise'));
  const order = ['Overture', work];
  const newSet = save(pair(), { ...programme, order }, 2);
  expect(plan(newSet, 2)).toMatchObject({ step: 'anchors', days: 0 });
  const q = plan(save(newSet, anchors, 2), 2);
  const project = livePlan(q, [], 'fur-elise')!;
  expect(project.order).toEqual(order);
  expect(project.song).toBeUndefined();
  expect(livePlan(q, [{ ...project, key: 'existing' }])?.key).toBe('existing');
  expect(livePlan(q, [{ ...project, order: order.toReversed() }])).toBeUndefined();
  expect(stageHistory(newSet).filter((i) => i.title === 'Dress run')).toHaveLength(2);
});
