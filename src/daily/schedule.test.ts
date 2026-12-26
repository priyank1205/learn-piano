import { isolate } from '../teaching/diagnosis.ts';
import { remember, checkUrl } from '../teaching/returns.ts';
import { expect, it } from 'vitest';
import { library, type Entry } from '../live/plan.ts';
import { afterDays } from '../mastery/progression.ts';
import { weekPlan, yearPlan, monthPlan } from '../planner/plan.ts';
import { DEFAULT_SETTINGS, type Settings, type SessionRow } from '../store/types.ts';
import {
  adjust,
  begin,
  choices,
  currentVisit,
  planDay,
  reflect,
  type Inputs,
} from './schedule.ts';

const now = new Date(2026, 11, 21, 23, 58).getTime();
const day = (n: number) => afterDays(now, n);
const project = { ...library('fur-elise'), date: '2026-12-23' };
const all: Partial<Settings> = {
  planner: { minutes: 30, days: [0, 1, 2, 3, 4, 5, 6] },
  diploma: { active: true },
  musicality: { expression: { active: true } },
  live: { active: true, current: project.key, projects: [project] },
  ensemble: { active: true },
  concert: { pinned: project.key },
};
const input = (
  patch: Partial<Settings> = {},
  at = now,
  rows: SessionRow[] = []
): Inputs => ({
  settings: { ...DEFAULT_SETTINGS, firstRunAt: day(-50), ...patch },
  now: at,
  rows,
  reps: [],
});
const note = {
  id: 'one',
  by: 'Ada',
  ts: now - 10,
  marks: { rhythm: 2 as const },
  next: 'Count across the bar line.',
  strength: 'Shape',
};
const teacher = { exam: { reviews: [note] } };
const entry = (step: Entry['step']): Entry => ({
  key: project.key,
  step,
  ts: now - 5,
  duration: 75,
  mark: 'middle',
  intention: 'sing',
  before: 'steady',
  outcome: 'steady',
  didTask: true,
});
const row = (ts: number) =>
  ({
    id: 'a',
    reps: 1,
    startTs: ts,
    endTs: ts,
    returnMode: 'normal',
    durationMin: 10,
    daily: { phrases: 1, takeaway: 'Saved' },
  }) as SessionRow;

it('keeps a first session simple and preserves the short, choice and gentle paths', () => {
  expect(planDay(input())).toMatchObject({
    mode: 'timed',
    total: 10,
    coach: { focus: 'keys' },
  });
  expect(planDay(input(), { minutes: 3 }).coach.options).toEqual([]);
  expect(planDay(input(all), { choice: 'ear' }).coach.pick?.track).toBe('ear');
  expect(planDay(input(all, now, [row(day(-10))]))).toMatchObject({
    mode: 'timed',
    total: 10,
    coach: { gentle: true },
  });
});
it.each([3, 10, 30, 60])(
  'makes one time-appropriate plan at %i minutes, including the planner',
  (minutes) => {
    const i = input({
      ...all,
      coach: adjust(undefined, now, { minutes, partner: true, teacher: true }),
    });
    const plan = planDay(i);
    expect(plan.mode).toBe('focus');
    expect(plan.total).toBe(minutes);
    expect(plan.lead?.href).toContain(minutes >= 30 ? '&step=dress' : '&step=opening');
    expect(plan.lead?.label).toContain('in 2 days');
    expect(weekPlan(i).days[0]).toMatchObject({
      state: 'today',
      focus: { title: plan.title, href: '#/daily' },
      minutes,
      extras: [],
    });
    expect(yearPlan(i).milestones).toHaveLength(5);
  }
);
it('respects all rest signals, even with a live visit or explicit start link', () => {
  const v = begin(undefined, now, planDay(input(all)).lead!, 30);
  for (const patch of [
    { coach: adjust(v, now, { rest: true }) },
    { technique: { restAt: now } },
    { live: { entries: [{ ...entry('dress'), outcome: 'stopped' as const }] } },
  ]) {
    const i = input({ ...all, coach: v, ...patch });
    expect(planDay(i, { minutes: 3, routine: true })).toMatchObject({
      mode: 'rest',
      lead: undefined,
    });
    expect(weekPlan(i).days[0]).toMatchObject({
      minutes: 0,
      focus: { title: 'Rest your hands' },
      extras: [],
    });
    expect(planDay({ ...i, now: day(1) }).mode).toBe('focus');
  }
  expect(planDay(input({ ...all, technique: { restAt: now + 1 } })).mode).toBe('focus');
});
it('returns to the same exercise on reload, skips without credit and clears temporary choices at midnight', () => {
  const i = input(all);
  const plan = planDay(i);
  const coach = begin(adjust(undefined, now, { partner: true }), now, plan.lead!, 30);
  const visit = planDay(input({ ...all, coach }), { minutes: 3 });
  expect(visit).toMatchObject({ mode: 'resume', total: 30, lead: plan.lead });
  expect(currentVisit(coach, day(1))).toBeUndefined();
  const skipped = reflect(coach, now, 'skip');
  expect(skipped.history).toBeUndefined();
  expect(planDay(input({ ...all, coach: skipped })).lead?.id).not.toBe(plan.lead?.id);
  expect(choices(skipped, day(1))).toEqual({});
});
it('rehearses the actual teacher note then schedules a separate cold return on the local calendar', () => {
  const first = planDay(input(teacher)).lead!;
  expect(first).toMatchObject({ area: 'teacher', href: '#/reading', cue: note.next });
  const coach = reflect(begin(undefined, now, first, 10), now, 'steady');
  const patch = { ...teacher, coach };
  expect(planDay(input(patch)).mode).toBe('done');
  expect(planDay(input(patch, day(1))).mode).toBe('timed');
  const due = planDay(input(patch, day(2))).lead!;
  expect(due).toMatchObject({
    area: 'teacher',
    retest: true,
    cue: note.next,
    href: first.href,
  });
  // Wednesday is free by default. The next planned session is Thursday.
  expect(weekPlan(input(patch)).days[2]?.state).toBe('free');
  expect(weekPlan(input(patch)).days[3]?.focus?.title).toBe(due.title);
  expect(planDay(input(patch, day(5))).lead?.retest).toBe(true);
  const redo = begin(coach, day(2), due, 10);
  const again = reflect(redo, day(2), 'again');
  expect(planDay(input({ ...teacher, coach: again }, day(3))).lead?.retest).toBe(false);
  const finished = reflect(redo, day(2), 'steady');
  expect(planDay(input({ ...teacher, coach: finished }, day(3))).lead).toBeUndefined();
  expect(note.marks.rhythm).toBe(2);
  expect(
    planDay(
      input(
        {
          coach: finished,
          exam: {
            reviews: [
              note,
              { ...note, id: 'two', ts: day(3), next: 'Listen to beat two' },
            ],
          },
        },
        day(3)
      )
    ).lead?.cue
  ).toBe('Listen to beat two');
});
it('uses a partner only on a chosen day and returns to core skills after a studio', () => {
  const ensemble = { active: true };
  const solo = planDay(input({ ensemble })).lead!;
  expect(solo.href).toContain('&solo');
  const today = adjust(undefined, now, { partner: true });
  const pair = planDay(input({ ensemble, coach: today })).lead!;
  expect(pair.href).toContain('&live');
  const coach = reflect(begin(today, now, pair, 10), now, 'steady');
  expect(planDay(input({ ensemble, coach }, day(1))).mode).toBe('timed');
  expect(planDay(input({ ensemble, coach }, day(2), [row(day(1))])).lead?.href).toContain(
    '&solo'
  );
  expect(weekPlan(input({ ensemble, coach })).played).toBe(0);
  expect(planDay(input({ ensemble, coach }, day(1)), { routine: true }).mode).toBe(
    'timed'
  );
});
it('does not request a second performance after playing today', () => {
  const live = { ...all.live, entries: [entry('stage')] };
  const plan = planDay(input({ live, concert: all.concert, planner: all.planner }));
  expect(plan.lead?.area).not.toBe('live');
  expect(plan.lead?.whole).not.toBe(true);
});
it('responds to a lost place with a recovery cue, even just before an event', () => {
  const live = {
    ...all.live,
    entries: [{ ...entry('dress'), ts: day(-1), outcome: 'restart' as const }],
  };
  expect(planDay(input({ ...all, live })).lead?.href).toContain('&step=blank');
});
it('respects each opt-in and its own URL', () => {
  expect(planDay(input({ diploma: all.diploma })).lead?.href).toMatch(/^#\/piece/);
  expect(planDay(input({ musicality: all.musicality })).lead?.href).toContain(
    'expression'
  );
  expect(planDay(input({ concert: all.concert, planner: all.planner })).lead?.area).toBe(
    'concert'
  );
  expect(planDay(input({ live: { active: true } })).lead?.area).toBe('live');
  expect(yearPlan(input()).milestones).toHaveLength(0);
});
it('closes the day on recorded daily work, allows more practice and ignores future evidence', () => {
  expect(planDay(input({}, now, [row(now)])).mode).toBe('done');
  expect(planDay(input({}, now, [row(now)]), { routine: true }).mode).toBe('timed');
  expect(planDay(input({}, now, [row(now + 1)])).mode).toBe('timed');
});

it('keeps the teacher’s bar, edition and hand on a portfolio rehearsal and retest', () => {
  const portfolio: Settings['portfolio'] = {
    notes: [
      {
        id: 'comment',
        ts: now - 1,
        entry: 'test',
        source: 'teacher',
        text: 'Let the bass fade.',
        bar: 4,
        next: true,
      },
    ],
    sketches: [
      {
        id: 'test',
        ts: now - 2000,
        source: 'screen',
        selection: {
          song: 'fur-elise',
          from: 1,
          to: 8,
          part: 'left',
          full: true,
          compact: false,
        },
        take: { notes: [], spanMs: 1000, corrections: 0, assisted: false },
        bpm: 60,
        timed: false,
        trace: { bars: [], changes: 0, faults: [] },
      },
    ],
  };
  const first = planDay(input({ portfolio })).lead!;
  expect(first.href).toContain('#/performance?');
  expect(first.href).toContain('take=test&bar=4');
  expect(first.label).toContain('Bar 4');
  const coach = reflect(begin(undefined, now, first, 10), now, 'steady');
  const due = planDay(input({ portfolio, coach }, day(2))).lead!;
  expect(due.href).toContain('#/portfolio?record&');
  for (const task of [first, due]) {
    expect(task.cue).toBe('Let the bass fade.');
    expect(task.href).toContain('edition=written&from=3&to=5&hand=left');
  }
  portfolio.notes![0]!.done = true;
  expect(planDay(input({ portfolio, coach }, day(2))).lead).toBeUndefined();
});

it('leaves time for a long work and for the closing reflection', () => {
  const live = {
    ...all.live,
    entries: [{ ...entry('dress'), duration: 35 * 60, ts: day(-1) }],
  };
  const i = input({ ...all, live });
  expect(planDay(i, { minutes: 30 }).lead?.whole).toBe(false);
  expect(planDay(i, { minutes: 45 }).lead?.whole).toBe(true);
});
it('only asks for a live event when the event and the audience are both present', () => {
  const i = input(all, day(2));
  expect(planDay(i).lead?.href).toContain('step=opening');
  expect(
    planDay(
      input({ ...all, coach: adjust(undefined, day(2), { audience: true }) }, day(2))
    ).lead?.href
  ).toContain('step=stage');
});

it('keeps planned time out of recorded minutes and shows the next concert goal', () => {
  const i = input(all);
  const week = weekPlan(i);
  expect(week.minutes).toBe(0);
  expect(week.days[2]?.focus?.detail).toContain('Performance today');
  expect(
    monthPlan(i).goals.some((g) => g.title === 'Live performance' && g.done === 0)
  ).toBe(true);
});

it('keeps an early-stage regular alternative at ten minutes after a longer rehearsal', () => {
  const i = input({ ...all, coach: adjust(undefined, now, { minutes: 30 }) });
  expect(planDay(i)).toMatchObject({ total: 30, extended: true });
  expect(planDay(i, { routine: true })).toMatchObject({
    total: 10,
    windowMinutes: 10,
    extended: false,
  });
});

it('offers only outstanding piano checks on a full piano and pauses on a rest day', () => {
  const data = input({
    piano: { size: 88, profiles: {} },
    transfer: {
      active: 'fur-elise',
      pieces: {
        'fur-elise': {
          bars: [89, 99],
          checks: { 89: { range: { clear: true, by: 'midi', ts: now - 1 } } },
        },
      },
    },
  });
  const plan = planDay(data);
  expect(plan.lead).toMatchObject({
    area: 'range',
    href: '#/piano?piece=fur-elise&bar=99',
  });
  data.settings.coach = begin(undefined, now, plan.lead!, 10);
  data.settings.piano!.size = 61;
  expect(planDay(data).lead?.area).not.toBe('range');
  data.settings.piano!.size = 88;
  data.settings.coach = adjust(data.settings.coach, now, { rest: true });
  expect(planDay(data).lead).toBeUndefined();
});

it('brings a tricky phrase back after a break and respects rest, deferral and removal', () => {
  const spot = isolate(
    'a',
    {
      title: 'My lesson',
      action: 'move',
      listen: 'hear',
      why: 'phrase',
      apply: 'go',
      notes: [{ pitch: 60, at: 0, duration: 0.5 }],
    },
    { at: 0 }
  );
  const teaching = remember(undefined, spot, 0, 'rejoined', day(-1));
  expect(planDay(input({ teaching }, day(-1))).lead).toBeUndefined();
  const task = planDay(input({ teaching })).lead!;
  expect(task).toMatchObject({ area: 'coaching', href: checkUrl(teaching.checks![0]!) });
  const rest = adjust(undefined, now, { rest: true });
  expect(planDay(input({ teaching, coach: rest })).lead).toBeUndefined();
  const later = adjust(undefined, now, { later: [task.id] });
  expect(planDay(input({ teaching, coach: later })).lead).toBeUndefined();
  const coach = begin(undefined, now, task, 10);
  expect(planDay(input({ teaching, coach })).mode).toBe('resume');
  expect(planDay(input({ coach })).mode).toBe('timed');
});

it('offers advanced musicianship only when enabled, with time to play and no rest request', () => {
  const musicianship = { active: true };
  const row = planDay(input({ musicianship }));
  expect(row.lead?.area).toBe('musicianship');
  expect(row.lead?.href).toContain('#/musicianship?study=');
  expect(planDay(input({ musicianship }), { minutes: 3 }).lead).toBeUndefined();
  expect(planDay(input({ musicianship }), { routine: true }).lead).toBeUndefined();
  expect(planDay(input({ musicianship: { active: false } })).lead).toBeUndefined();
  expect(
    planDay(input({ musicianship, coach: adjust(undefined, now, { rest: true }) })).mode
  ).toBe('rest');
  expect(
    planDay(input({ musicianship, coach: begin(undefined, now, row.lead!, 10) })).mode
  ).toBe('resume');
});
