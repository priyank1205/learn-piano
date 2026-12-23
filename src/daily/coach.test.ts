import { afterEach, expect, it, vi } from 'vitest';
import { barOf, finale, score } from '../song/score.ts';
import { session } from '../audio/index.ts';
import { practice } from '../drills/practice.ts';
import { freshRun } from '../first/profile.ts';
import { DEFAULT_SETTINGS, type Settings, type SessionRow } from '../store/types.ts';
import { coachedPlan, focusSeconds, longSeconds, tracks, type Track } from './coach.ts';
import { DailyFlow } from './flow.ts';
import { music, variations, type Minutes } from './music.ts';
import { discovery } from './phrase.ts';

afterEach(() => vi.restoreAllMocks());
const now = new Date(2026, 4, 10, 17).getTime();
const day = 86400000;
const settings: Settings = { ...DEFAULT_SETTINGS, firstRunAt: now - 7 * day };
const plan = coachedPlan(settings, [], [], now);
function visit(track: Track, ago: number): SessionRow {
  return {
    id: String(ago),
    startTs: now - ago * day,
    endTs: now - ago * day + 600000,
    durationMin: 10,
    plannedBudgetMin: 10,
    mode: 'scheduled',
    returnMode: 'normal',
    nodeIds: [],
    trackMinutes: {},
    reps: 0,
    correct: 0,
    rollingAccuracy: 0,
    daily: {
      focus: 'Finding notes',
      phrases: 1,
      activeMs: 600000,
      takeaway: '',
      next: '',
      coach: {
        lesson: plan.options.find((o) => o.track === track),
        outcome: 'practice',
        attempts: 1,
      },
    },
  };
}

it('offers one real lesson, honours a manual swap, and keeps the compact session short', () => {
  expect(plan.pick).toMatchObject({ track: 'reading', id: 'middle', index: 0 });
  expect(plan.focus).toBe('keys');
  expect(longSeconds.reduce((a, b) => a + b, focusSeconds)).toBe(600);
  for (const track of Object.keys(tracks) as Track[]) {
    const changed = coachedPlan(settings, [], [], now, 10, track);
    expect(changed.pick?.track).toBe(track);
    expect(changed.options).toEqual(plan.options);
    expect(changed.study).toEqual(plan.study);
  }
  expect(coachedPlan(settings, [], [], now, 3, 'improv').pick).toBeUndefined();
});
it('uses onboarding interests, an unfinished lesson, and a due review from independent study', () => {
  const mine: Settings = { ...settings, firstSession: { profile: freshRun(['improv']) } };
  expect(coachedPlan(mine, [], [], now).pick?.track).toBe('improv');
  mine.theory = {
    pending: { id: 'letters', phase: 'apply', ts: now - 5000, variant: 1 },
  };
  expect(coachedPlan(mine, [], [], now).pick).toMatchObject({
    track: 'theory',
    id: 'letters',
  });
  mine.theory = {
    checks: [
      {
        id: 'middle',
        variant: 0,
        source: 'midi',
        prediction: 'first',
        helped: false,
        mistakes: 0,
        ts: now - 2 * day,
      },
    ],
  };
  expect(coachedPlan(mine, [], [], now).pick).toMatchObject({
    track: 'theory',
    id: 'middle',
    review: true,
  });
});
it('keeps unassessed players on single notes after previews and partial takes', () => {
  const p = {
    ...settings,
    firstSession: { profile: { ...freshRun(['songs']), preview: true } },
  };
  expect(coachedPlan(p, [], [], now).focus).toBe('keys');
  const row = visit('reading', 1);
  row.daily!.performance = {
    skill: 'keys',
    alternate: false,
    first: {
      notes: [{ pitch: 60, at: 0, duration: 0.3 }],
      spanMs: 0,
      assisted: true,
      corrections: 1,
    },
    latest: null,
  };
  expect(coachedPlan(p, [], [row], now).focus).toBe('keys');
});
it('rotates after actual work, ignoring skipped and future lessons even with a preferred skill', () => {
  const rows = [
    visit('ear', 3),
    visit('reading', 2),
    visit('theory', 1),
    visit('improv', 0),
    visit('improv', -1),
  ];
  rows[3]!.daily!.coach!.outcome = undefined;
  expect(
    coachedPlan(
      { ...settings, firstSession: { profile: freshRun(['ear']) } },
      [],
      rows,
      now
    ).pick?.track
  ).toBe('improv');
});
it('feeds a missed phrase question into tomorrow’s plan without awarding a theory pass', () => {
  const row = visit('reading', 1);
  row.daily!.coach!.insight = 'helped';
  expect(coachedPlan(settings, [], [row], now).pick).toMatchObject({
    track: 'theory',
    index: 0,
    review: false,
  });
});

function start(minutes: Minutes = 10) {
  // A chosen focus opens its lesson. Otherwise a tune would lead.
  const p = coachedPlan(settings, [], [], now, minutes, 'reading');
  const flow = new DailyFlow(
    minutes,
    p.focus,
    true,
    false,
    false,
    undefined,
    undefined,
    p.study,
    p
  );
  flow.begin(100);
  if (flow.study) {
    flow.continueAfterStudy(200, 75);
    flow.tick(220);
  } else flow.next();
  expect(flow.stage).toBe(1);
  flow.next();
  return flow;
}
function tap(flow: DailyFlow, pitch: number, ts = flow.clock) {
  flow.key({ pitch, down: true, ts });
  flow.key({ pitch, down: false, ts: ts + 80 });
}

it('leaves a single warm-up, freezes on pause and lets a long course round finish safely', () => {
  const f = start();
  expect(f.inLesson).toBe(true);
  f.lessonPaused = true;
  f.tick(1000);
  expect(f.activeMs).toBe(75);
  f.lessonPaused = false;
  for (let ms = 2000; ms <= 260000; ms += 1000) {
    f.lessonActivity(ms);
    f.tick(ms);
  }
  expect(f.inLesson).toBe(true);
  f.recordLesson('practice');
  f.recordLesson('pass');
  f.leaveLesson(260010);
  expect(f.work).toMatchObject({ attempts: 2, outcome: 'pass' });
  expect(f.stage).toBe(2);
  expect(f.budget).toBeLessThan(120000);
  expect(f.link).toContain('staff');
});

it.each([3, 10] as const)(
  'links listening, pattern, staff, variation and recall in an unsaved %i-minute preview',
  (minutes) => {
    const save = vi.spyOn(practice, 'saveDaily');
    const end = vi.spyOn(practice, 'end');
    const play = vi
      .spyOn(session, 'playClip')
      .mockReturnValue({ startsAtMs: 310, endsAtMs: 1050 });
    const f = start(minutes);
    if (minutes === 10) {
      f.recordLesson('practice');
      f.leaveLesson(300);
    }
    f.tick(310);
    expect(f.hearing).toBe(true);
    expect(f.work.listened).toBe(true);
    f.tick(1100);
    play.mockReturnValue({ startsAtMs: 2500, endsAtMs: 6000 });
    for (const n of [60, 64, 65, 67]) tap(f, n);
    f.tick(2350);
    expect(f.question).toBe(true);
    tap(f, 61);
    expect(f.hand.corrections).toBe(0);
    f.answerIdea(2);
    f.answerIdea(0);
    expect(f.work.insight).toBe('helped');
    f.returnToPhrase();
    expect(f.hearing).toBe(false);
    for (const n of [60, 64, 65, 67]) tap(f, n);
    expect(f.work.read).toBe(true);
    f.next();
    f.tick(5800);
    f.tick(9400);
    expect(f.creative).toBe(true);
    tap(f, 67);
    tap(f, 60, 9930);
    f.tick(12500);
    f.tick(15900);
    expect(f.creative).toBe(false);
    expect(f.work.variation?.notes.map((n) => n.pitch)).toEqual([67, 60]);
    expect(f.work.variation!.notes[0]!.at).toBeCloseTo(6.9 - (8 * 60) / f.bpm, 2);
    f.next();
    expect(f.hints).toBe(false);
    for (const n of [60, 64, 65, 67]) tap(f, n);
    f.finish();
    expect(f.latest?.corrections).toBe(0);
    expect(f.phrases).toBe(4);
    expect(save).not.toHaveBeenCalled();
    expect(end).not.toHaveBeenCalled();
  }
);
it('can move on mid-variation without losing the last idea or awarding course credit', () => {
  const f = start();
  f.next();
  f.next();
  f.tick(4000);
  f.tick(7600);
  tap(f, 62);
  f.next();
  expect(f.work.variation?.notes[0]?.pitch).toBe(62);
  expect(f.work.outcome).toBeUndefined();
  expect(f.latest).toBeNull();
});
it('uses the actual direction, shared pitches and harmony of each version', () => {
  const answer = (c: typeof music.keys) => {
    const d = discovery(c.cues);
    return d.choices[d.answer];
  };
  expect(answer(music.keys)).toBe('Rise');
  expect(answer(variations.keys)).toBe('Fall');
  expect(answer(music.chords)).toBe('Two');
  expect(answer(music.rhythm)).toBe('The backing chords');
  for (const p of [...Object.values(music), ...Object.values(variations)])
    expect(answer(p)).toBeTruthy();
});

it('offers the practised score and hand and records a daily bar separately from the course check', () => {
  const row = visit('reading', 1);
  row.song = {
    id: 'fur-elise',
    bpm: 72,
    completed: [],
    course: { last: '81-left', completed: ['81-left'], compact: false },
  };
  const plan = coachedPlan(settings, [], [row], now);
  const point = {
    song: 'fur-elise',
    bar: 81,
    full: true,
    compact: false,
    side: 'left',
  } as const;
  expect(plan.place).toEqual(point);
  expect(coachedPlan(settings, [], [row], now, 3).place).toBeUndefined();
  const f = start();
  const before = f.phrases;
  f.recordBar(point, 'ear');
  expect(f.phrases).toBe(before + 1);
  expect(f.summary).toContain('bar 81 of Für Elise');
  expect(f.work.applied).toEqual({ point, tracks: ['ear'] });
  expect(f.work.attempts).toBe(0);
  expect(f.work.outcome).toBeUndefined();
  f.leaveLesson(4000);
  expect(f.stage).toBe(2);
  f.recordBar(point, 'theory');
  expect(f.work.applied?.tracks).toEqual(['ear']);
});

it('prefers a saved trouble spot in an easy arrangement, unless a different goal is pinned', () => {
  const row = visit('reading', 1);
  row.song = { id: 'fur-elise', bpm: 80, completed: [3, 4] };
  expect(coachedPlan(settings, [], [row], now).place).toMatchObject({
    song: 'fur-elise',
    bar: 3,
    side: 'left',
    full: false,
  });
  const trouble = score(finale, 'fur-elise').findIndex((s) => barOf(s) === 5);
  expect(trouble).toBeGreaterThan(0);
  row.song.performance = {
    timed: false,
    trouble,
    take: { corrections: 1, notes: [], spanMs: 3800, assisted: true },
  };
  expect(coachedPlan(settings, [], [row], now).place?.bar).toBe(6);
  expect(
    coachedPlan({ ...settings, songGoal: 'prelude-in-c' }, [], [row], now).place
  ).toMatchObject({ song: 'prelude-in-c', bar: 1, full: true });
});
