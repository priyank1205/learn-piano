import { afterEach, expect, it, vi } from 'vitest';
import { practice } from '../drills/practice.ts';
import { session } from '../audio/index.ts';
import { DEFAULT_SETTINGS, type SessionRow } from '../store/types.ts';
import { DailyFlow } from './flow.ts';
import { adjust, begin, destination, planDay, reflect, type Inputs } from './schedule.ts';
import {
  interruption,
  placeInSession,
  opening,
  type Bookmark,
  type Step,
} from './steps.ts';
import type { CoachPlan } from './coach.ts';

const now = new Date(2026, 0, 15, 22, 58).getTime();
const settings = { ...DEFAULT_SETTINGS, firstRunAt: now - 86400000 };
const input: Inputs = { settings, reps: [], rows: [], now };
const lesson = {
  track: 'ear',
  id: 'echo',
  title: 'A short echo',
  reason: 'Listen',
  index: 0,
  review: false,
} as const;
const plan: CoachPlan = {
  focus: 'ear',
  gentle: false,
  alternate: false,
  options: [lesson],
  pick: lesson,
};
const saved: Bookmark = {
  step: 'lesson',
  focus: 'ear',
  alternate: false,
  minutes: 10,
  total: 10,
  lesson: { gentle: false, pick: lesson },
};
const row = (bookmark: Bookmark | undefined = saved) =>
  ({
    id: 'today',
    startTs: now - 5000,
    endTs: now - 500,
    reps: 0,
    returnMode: 'normal',
    durationMin: 1,
    daily: {
      phrases: 1,
      bookmark,
      activeMs: 1000,
      focus: 'keys',
      takeaway: 'One phrase',
      next: 'Join the notes',
    },
  }) as SessionRow;
afterEach(() => vi.restoreAllMocks());

it('gives the warm-up, optional lesson, phrase and last step unambiguous positions', () => {
  expect(placeInSession(0, false)).toMatchObject({ index: 0, count: 5, next: 'Review' });
  expect(placeInSession(1, false, plan)).toMatchObject({
    index: 1,
    count: 6,
    next: lesson.title,
  });
  expect(placeInSession(1, true, plan)).toMatchObject({
    index: 2,
    count: 6,
    name: lesson.title,
    next: 'Learn the phrase',
  });
  expect(placeInSession(2, false, plan).index).toBe(3);
  expect(placeInSession(4, false, plan)).toMatchObject({ index: 5, next: 'Recap' });
  expect(opening(plan)).toContain('middle C');
});
it('opens a selected activity directly, resumes it, and leaves reflection and rest explicit', () => {
  const i = { ...input, settings: { ...settings, independent: { active: true } } };
  const start = planDay(i);
  expect(start.mode).toBe('focus');
  expect(start.action).toBe('Practise');
  expect(destination(start)).toBe('#/artistry');
  const state = begin(undefined, now, start.lead!, 10);
  const visit = planDay({ ...i, settings: { ...i.settings, coach: state } });
  expect(visit.action).toBe('Resume practice');
  expect(destination(visit)).toBe(destination(start));
  for (const coach of [
    adjust(state, now, { rest: true }),
    reflect(state, now, 'steady'),
  ]) {
    expect(
      destination(planDay({ ...i, settings: { ...i.settings, coach } }))
    ).toBeUndefined();
  }
  expect(destination(planDay(input))).toBeUndefined();
  for (const href of ['#/daily?start', 'https://example.org', '//example.org', '']) {
    expect(destination({ ...visit, lead: { ...visit.lead!, href } })).toBeUndefined();
  }
});
it('restores only this day’s last real, unfinished step and the original choice', () => {
  const played = { ...input, rows: [row()] };
  const result = planDay(played);
  expect(result).toMatchObject({
    mode: 'timed',
    title: lesson.title,
    action: 'Resume practice',
    coach: { focus: 'ear', pick: lesson },
    bookmark: { step: 'lesson' },
  });
  expect(result.coach.study).toBeUndefined();
  expect(interruption(played.rows, now + 86400000)).toBeUndefined();
  expect(interruption(played.rows, now - 10000)).toBeUndefined();
  expect(interruption([row({ ...saved, total: 999 })], now)).toBeUndefined();
  expect(
    interruption([row({ ...saved, step: 'lesson', minutes: 3, total: 3 })], now)
  ).toBeUndefined();
  const skipped = row();
  skipped.daily!.phrases = 0;
  expect(interruption([skipped], now)).toBeUndefined();
  skipped.id = 'opened-and-left';
  expect(interruption([row(), skipped], now)?.id).toBe('today');
  const done = row();
  done.daily!.bookmark = undefined;
  expect(planDay({ ...input, rows: [row(), done] }).mode).toBe('done');
  expect(planDay(played, { routine: true }).bookmark).toBeUndefined();
  expect(
    planDay({
      ...played,
      settings: { ...settings, coach: adjust(undefined, now, { rest: true }) },
    }).mode
  ).toBe('rest');
});
it('can pick up or finish a saved phrase after the browser closed without an end timestamp', () => {
  const interrupted = row({ ...saved, step: 3 });
  interrupted.endTs = null;
  const i = { ...input, rows: [interrupted] };
  expect(planDay(i).title).toBe('Play along');
  const coach = adjust(undefined, now, { dismissed: interrupted.id });
  expect(planDay({ ...i, settings: { ...settings, coach } }).mode).toBe('done');
});
it.each([1, 'lesson', 2, 3, 4] as Step[])(
  'restarts %s without copying work or counting the skipped stages',
  (step) => {
    vi.spyOn(session, 'playClip').mockReturnValue({ startsAtMs: 800, endsAtMs: 2100 });
    const f = new DailyFlow(
      10,
      'ear',
      true,
      false,
      false,
      undefined,
      undefined,
      undefined,
      plan
    );
    f.begin(500, step);
    expect(f.inLesson).toBe(step === 'lesson');
    expect(f.stage).toBe(step === 'lesson' ? 1 : step);
    expect(f.activeMs).toBe(0);
    expect(f.phrases).toBe(0);
    expect(f.work.outcome).toBeUndefined();
    expect(f.first).toBeNull();
    expect(f.latest).toBeNull();
    f.close();
  }
);
it('saves boundaries during a real session, skips an answered lesson on return and clears on finish', () => {
  const spy = vi.spyOn(practice, 'saveDaily').mockImplementation(() => {});
  const end = vi.spyOn(practice, 'end').mockImplementation(() => {});
  const f = new DailyFlow(
    10,
    'ear',
    false,
    false,
    false,
    undefined,
    undefined,
    undefined,
    plan
  );
  f.begin(500, 'lesson');
  f.close();
  const data = end.mock.calls[0]![1]!;
  expect(data.bookmark?.step).toBe('lesson');
  expect(JSON.parse(JSON.stringify(data.bookmark)).lesson.pick.id).toBe('echo');
  const again = new DailyFlow(
    10,
    'ear',
    false,
    false,
    false,
    undefined,
    undefined,
    undefined,
    plan
  );
  again.begin(800, 'lesson');
  again.recordLesson('pass');
  expect(spy.mock.calls.at(-1)![0].bookmark?.step).toBe(2);
  again.after = 20;
  again.finish();
  expect(again.after).toBe(0);
  expect(end.mock.calls[1]![1]?.bookmark).toBeUndefined();
});
