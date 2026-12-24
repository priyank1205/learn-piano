import { expect, it } from 'vitest';
import { coachedPlan } from '../daily/coach.ts';
import { syllabus, studyKey } from '../curriculum/syllabus.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import { DAY_MS, type SessionRow, type Settings } from '../store/index.ts';
import { freeDay, monthPlan, pace, preferences, weekPlan, yearPlan } from './plan.ts';

// A Wednesday.
const NOW = new Date(2026, 5, 10, 18).getTime();
const base = { splitPoint: 60, legatoBandMs: [10, 60] } as unknown as Settings;
const row = (daysAgo: number, studies: StudyAttempt[] = [], reps = 1): SessionRow => {
  const ts = NOW - daysAgo * DAY_MS;
  return {
    id: 'r' + daysAgo + '-' + studies.length,
    startTs: ts,
    endTs: ts,
    durationMin: 10,
    plannedBudgetMin: null,
    mode: 'free',
    returnMode: 'normal',
    nodeIds: [],
    trackMinutes: {},
    reps,
    correct: reps,
    rollingAccuracy: 1,
    studies: studies.map((s) => ({ ...s, ts })),
  };
};
const steps = syllabus.flatMap((s) =>
  s.lessons.flatMap((l) => l.studies.map((_, i) => studyKey(l, i)))
);
const pass = (key: string): StudyAttempt => ({
  key,
  ts: 0,
  ms: 60000,
  mode: 'independent',
  result: 'pass',
});
const input = (rows: SessionRow[] = [], patch: Partial<Settings> = {}, now = NOW) => ({
  settings: { ...base, ...patch },
  reps: [],
  rows,
  now,
});

it('reads stored preferences defensively', () => {
  expect(preferences(undefined)).toEqual({
    days: [0, 1, 3, 5],
    minutes: 10,
    emphasis: 'balanced',
  });
  expect(preferences({ days: [6, 2, 2, 9] }).days).toEqual([2, 6]);
  expect(preferences({ days: [] }).days).toHaveLength(4);
});

it('plans only chosen days and never marks a quiet one', () => {
  const week = weekPlan(input([row(2)], { planner: { days: [0, 1, 2, 4] } }));
  expect(week.days.map((d) => d.state)).toEqual([
    'played',
    'free',
    'today',
    'free',
    'planned',
    'free',
    'free',
  ]);
  expect(week.played).toBe(1);
  expect(week.days[0]!.done).toEqual(['Drills']);
  expect(JSON.stringify(week)).not.toMatch(
    /\b(miss|missed|behind|overdue|owe|owed|late)\b/i
  );
});

it('only calls today free when the pianist left it out', () => {
  const today = (days?: number[]) =>
    weekPlan(input([], days && { planner: { days } })).days[2]!;
  // The usual days leave Wednesday out, but nobody chose them.
  expect(freeDay(undefined, NOW)).toBe(false);
  expect(freeDay({ minutes: 20 }, NOW)).toBe(false);
  expect(today().focus).toBeDefined();
  expect(freeDay({ days: [0, 1] }, NOW)).toBe(true);
  expect(today([0, 1]).focus).toBeUndefined();
  expect(freeDay({ days: [2] }, NOW)).toBe(false);
  expect(today([2]).focus).toBeDefined();
});

it('starts today with the coach’s own pick and rotates the rest', () => {
  const settings = { planner: { days: [2, 3, 4, 5, 6] } };
  const week = weekPlan(input([row(1)], settings));
  const coach = coachedPlan({ ...base, ...settings }, [], [row(1)], NOW);
  const planned = week.days.filter((d) => d.focus);
  expect(planned).toHaveLength(5);
  expect(planned[0]!.focus!.detail).toBe(coach.options[0]!.title);
  expect(new Set(planned.slice(0, 4).map((d) => d.focus!.title)).size).toBe(4);
});

it('gives the chosen emphasis every other day', () => {
  const planner = { days: [2, 3, 4, 5, 6], emphasis: 'ear' } as const;
  const week = weekPlan(input([row(1)], { planner }));
  const ear = week.days.filter((d) => d.focus?.title === 'Ear training');
  expect(ear.length).toBeGreaterThanOrEqual(2);
  expect(ear.length).toBeLessThanOrEqual(3);
  const pick = coachedPlan({ ...base, planner }, [], [row(1)], NOW).pick!;
  expect(pick).toMatchObject({
    track: 'ear',
    reason: 'You chose to give this more time.',
  });
});

it('fits extra blocks to the time and eases back in after a break', () => {
  const planner = { days: [2, 3, 4, 5, 6], minutes: 30 } as const;
  const week = weekPlan(input([row(1)], { planner }));
  for (const d of week.days.filter((d) => d.focus)) {
    expect(d.extras.length).toBeLessThanOrEqual(3);
    expect(new Set(d.extras.map((b) => b.title)).size).toBe(d.extras.length);
    for (const b of d.extras) expect(b.href).toMatch(/^#\//);
  }
  expect(week.days[2]!.extras).toHaveLength(2);
  const back = weekPlan(input([row(12)], { planner }));
  expect(back.gentle).toBe(true);
  expect(back.days[2]).toMatchObject({
    focus: { title: 'Something familiar' },
    extras: [],
  });
});

it('keeps hands off technique on a day with pain', () => {
  const planner = { days: [2, 3, 4], minutes: 30, emphasis: 'technique' } as const;
  const week = weekPlan(input([row(1)], { planner, technique: { restAt: NOW - 1000 } }));
  expect(week.rest).toBe(true);
  const titles = week.days.flatMap((d) => d.extras.map((b) => b.title));
  expect(titles).not.toContain('Technique');
  expect(titles).not.toContain('Endurance');
});

it('learns a pace from real sessions and stays cautious before that', () => {
  const guess = pace(input());
  expect(guess).toMatchObject({ perWeek: 4, speed: 1, personal: false });
  const often = Array.from({ length: 40 }, (_, i) => row(i, [pass(steps[i]!)]));
  const rare = [row(40, [pass(steps[0]!)]), row(20), row(1)];
  const fast = pace(input(often));
  const slow = pace(input(rare));
  expect(fast.personal).toBe(true);
  expect(fast.perWeek).toBeGreaterThan(5.5);
  expect(slow.perWeek).toBeLessThan(2.5);
  expect(fast.weekly).toBeGreaterThan(guess.weekly);
  expect(slow.weekly).toBeLessThan(guess.weekly);
});

it('sets month goals from the start of the month and shrinks them with the time', () => {
  const rows = [row(20, [pass(steps[0]!)]), row(3, [pass(steps[1]!), pass(steps[2]!)])];
  const path = monthPlan(input(rows)).goals[0]!;
  // Only what was cleared this month counts towards it.
  expect(path).toMatchObject({ title: 'Learning path', done: 2 });
  expect(path.target).toBeGreaterThan(2);
  const end = new Date(2026, 5, 30, 18).getTime();
  const later = monthPlan(input(rows, {}, end)).goals[0]!;
  expect(later.target).toBeLessThan(path.target);
  expect(later.target).toBeGreaterThanOrEqual(later.done);
  for (const g of monthPlan(input(rows, {}, end)).goals)
    expect(g.target).toBeGreaterThanOrEqual(1);
});

it('projects stages in order, as ranges that widen', () => {
  const plan = yearPlan(input());
  expect(plan.chapters[0]).toMatchObject({ number: 0 });
  expect(plan.chapters.length + plan.later).toBe(syllabus.length);
  for (const [i, c] of plan.chapters.entries()) {
    expect(c.late).toBeGreaterThan(c.early);
    if (!i) continue;
    const before = plan.chapters[i - 1]!;
    expect(c.early).toBeGreaterThan(before.early);
    expect(c.late - c.early).toBeGreaterThan(before.late - before.early);
  }
  const daily = yearPlan(input([], { planner: { days: [0, 1, 2, 3, 4, 5, 6] } }));
  expect(daily.chapters[1]!.late).toBeLessThan(plan.chapters[1]!.late);
});

it('puts the song goal in the stage where it fits', () => {
  const plan = yearPlan(input([], { songGoal: 'minuet-in-g' }));
  expect(plan.song).toMatchObject({ stage: 3, ahead: true });
  expect(plan.chapters[2]!.piece!.id).toBe('minuet-in-g');
});
