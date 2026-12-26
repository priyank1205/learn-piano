import { afterEach, expect, it, vi } from 'vitest';
import { session } from '../audio/index.ts';
import { journey, type StudyAttempt } from '../curriculum/progress.ts';
import { stageAttempt } from '../curriculum/stagePiece.ts';
import { studyKey, syllabus } from '../curriculum/syllabus.ts';
import { coachedPlan, timing, todayText } from '../daily/coach.ts';
import { DailyFlow } from '../daily/flow.ts';
import { DEFAULT_SETTINGS, type SessionRow, type Settings } from '../store/types.ts';
import { decodeMessage } from '../midi.ts';
import { timedFeedback } from '../reading/check.ts';
import { pageOf, scoreOf } from './notation.ts';
import { bookPlan, passes, stepsOf, tuneProgress, wholePart } from './progress.ts';
import { dailyTune } from './today.ts';
import { tuneById, tunes } from './tunes.ts';

afterEach(() => vi.restoreAllMocks());
const now = new Date(2026, 4, 20, 17).getTime();
const day = 86400000;
const settings: Settings = { ...DEFAULT_SETTINGS, firstRunAt: now - 90 * day };

function take(id: string, ago: number, more: Partial<StudyAttempt> = {}): StudyAttempt {
  const tune = tuneById(id)!;
  return {
    key: 'tune/' + id,
    ts: now - ago * day,
    ms: 30000,
    mode: 'timed',
    result: 'pass',
    bpm: tune.bpm,
    tune: { id, part: wholePart(tune), accuracy: 1, pulse: 1 },
    ...more,
  };
}
function visit(
  ago: number,
  studies: StudyAttempt[] = [],
  coach?: NonNullable<SessionRow['daily']>['coach']
): SessionRow {
  const startTs = now - ago * day;
  return {
    id: 'day-' + ago,
    startTs,
    endTs: startTs + 600000,
    durationMin: 10,
    plannedBudgetMin: 10,
    mode: 'scheduled',
    returnMode: 'normal',
    nodeIds: [],
    trackMinutes: {},
    reps: 0,
    correct: 0,
    rollingAccuracy: 0,
    studies,
    daily: { focus: '', phrases: 1, activeMs: 600000, takeaway: '', next: '', coach },
  };
}
const tuneDay = (ago: number, id: string, review = false, studies = [take(id, ago)]) =>
  visit(ago, studies, {
    tune: { id, title: id, reason: '', review },
    outcome: 'practice',
    attempts: 1,
  });
const lessonDay = (ago: number) =>
  visit(ago, [], {
    lesson: coachedPlan(settings, [], [], now, 10, 'ear').pick,
    outcome: 'practice',
    attempts: 1,
  });
const pick = (rows: SessionRow[], repair = false, gentle = false) =>
  dailyTune(rows, now, journey(settings, rows, now).active, gentle, repair);
/** Every study up to and including the first lesson of a stage. */
const studied = (number: number) =>
  syllabus.slice(0, number + 1).flatMap((stage, i) =>
    (i < number ? stage.lessons : stage.lessons.slice(0, 1)).flatMap((l) =>
      l.studies.map((_, index): StudyAttempt => ({
        key: studyKey(l, index),
        ts: now - 30 * day,
        ms: 1000,
        mode: 'timed',
        result: 'pass',
      }))
    )
  );

it('teaches a tune in order: each hand, together, then with the beat', () => {
  const tune = tuneById('mary-two')!;
  expect(stepsOf(tune)).toEqual(['treble', 'bass', 'both', 'beat']);
  expect(stepsOf(tuneById('mary')!)).toEqual(['treble', 'beat']);
  expect(stepsOf(tuneById('buns-low')!)).toEqual(['bass', 'beat']);
  const guided = (part: 'treble' | 'bass' | 'both', accuracy = 1) =>
    take('mary-two', 1, {
      mode: 'guided',
      result: 'practice',
      bpm: undefined,
      tune: { id: 'mary-two', part, accuracy },
    });
  const next = (all: StudyAttempt[]) => tuneProgress(tune, all, now).next;
  expect(next([])).toBe('treble');
  expect(next([guided('treble', 0.6)])).toBe('treble');
  expect(next([guided('treble')])).toBe('bass');
  expect(next([guided('treble'), guided('bass')])).toBe('both');
  expect(next([guided('both')])).toBe('beat');
  // One bar on its own is practice, not a finished step.
  const bar = guided('both');
  bar.tune!.bar = 2;
  expect(next([bar])).toBe('treble');
});

it('passes a whole tune near full speed with room for a few slips', () => {
  const tune = tuneById('mary-two')!;
  const good = {
    part: 'both',
    accuracy: 0.9,
    pulse: 0.85,
    bpm: tune.bpm * 0.85,
  } as const;
  expect(passes(tune, { ...good, bpm: Math.round(good.bpm) })).toBe(true);
  expect(passes(tune, { ...good, bpm: tune.bpm, accuracy: 0.89 })).toBe(false);
  expect(passes(tune, { ...good, bpm: tune.bpm, pulse: 0.84 })).toBe(false);
  expect(passes(tune, { ...good, bpm: Math.round(tune.bpm * 0.65) })).toBe(false);
  expect(passes(tune, { ...good, bpm: tune.bpm, part: 'treble' })).toBe(false);
  expect(passes(tune, { ...good, bpm: tune.bpm, bar: 1 })).toBe(false);
  for (const t of tunes)
    expect(passes(t, { part: wholePart(t), accuracy: 1, pulse: 1, bpm: t.bpm })).toBe(
      true
    );
});

it('brings a learned tune back at widening gaps', () => {
  const due = (...ago: number[]) =>
    bookPlan(
      [
        visit(
          0,
          ago.map((n) => take('mary', n))
        ),
      ],
      now
    ).due.length > 0;
  expect(due(2)).toBe(false);
  expect(due(3)).toBe(true);
  expect(due(12, 9)).toBe(false);
  expect(due(13, 10)).toBe(true);
  // Several passes in one day count once.
  expect(due(3, 3.01, 3.02)).toBe(true);
});

it('gives most early sessions to a tune, with regular turns for the other skills', () => {
  expect(pick([])).toMatchObject({ id: 'up-the-stairs', review: false });
  const one = tuneDay(1, 'up-the-stairs', false, []);
  expect(pick([one])).toBeDefined();
  expect(pick([one], true)).toBeUndefined();
  expect(pick([tuneDay(2, 'up-the-stairs', false, []), one])).toBeUndefined();
  expect(
    pick([tuneDay(3, 'up-the-stairs', false, []), one, lessonDay(0.5)])
  ).toBeDefined();
  expect(pick([lessonDay(1)], true)).toBeDefined();
});

it('waits for the supporting lesson before adding a new tune', () => {
  const { lessons } = syllabus[0]!;
  const place = (id: string) => lessons.findIndex((l) => l.id === tuneById(id)!.lesson);
  expect(place(pick([])!.id)).toBe(0);
  const one = visit(1, [take('up-the-stairs', 1)]);
  expect(pick([one])).toBeUndefined();
  const ready = visit(
    1,
    lessons[0]!.studies.map((_, i) => ({
      key: studyKey(lessons[0]!, i),
      ts: now - 86400000,
      mode: 'independent' as const,
      result: 'pass' as const,
      ms: 500,
    }))
  );
  expect(place(pick([one, ready])!.id)).toBe(1);
  // Both are played, and the lesson behind the third isn’t near yet.
  one.studies!.push(take('hot-cross-buns', 1));
  expect(pick([one])).toBeUndefined();
});

it('carries on with a started tune, then reviews an older one, but not twice running', () => {
  const begun = take('up-the-stairs', 1, { result: 'retry' });
  expect(pick([visit(1, [begun])])?.reason).toContain('Carry on');
  const old = visit(9, [take('mary', 9)]);
  expect(pick([old, visit(1, [begun])])).toMatchObject({ id: 'mary', review: true });
  expect(pick([old, visit(1, [begun]), tuneDay(0.5, 'mary', true, [])])).toMatchObject({
    id: 'up-the-stairs',
  });
});

it('alternates with other skills from stage four and leaves real pieces to stage seven', () => {
  const at = (n: number, rows: SessionRow[] = []) =>
    pick([visit(30, studied(n)), ...rows]);
  expect(journey(settings, [visit(30, studied(3))], now).stages[3]!.optional).toBe(false);
  const plan = (n: number) => {
    const stage = journey(settings, [visit(30, studied(n))], now).stages[n]!;
    return dailyTune([], now, stage, false, false);
  };
  expect(plan(3)).toBeDefined();
  expect(plan(5)).toBeUndefined();
  expect(plan(6)).toBeUndefined();
  expect(at(0)).toBeDefined();
  const stage = journey(settings, [visit(30, studied(3))], now).stages[3]!;
  expect(dailyTune([tuneDay(1, 'we-wish-you')], now, stage, false, false)).toBe(
    undefined
  );
});

it('returns gently with a tune the hands know, and never with a new one', () => {
  expect(pick([], false, true)).toBeUndefined();
  expect(pick([visit(20, [take('mary', 20)])], false, true)).toMatchObject({
    id: 'mary',
    review: true,
  });
});

it('gives the tune four minutes of the same ten and saves it with the session', () => {
  const plan = coachedPlan(settings, [], [], now);
  expect(plan.tune?.id).toBe('up-the-stairs');
  expect(plan.adaptation?.apply).toBe(false);
  expect(todayText(plan)).toContain('Up the Stairs');
  const long = timing(plan);
  expect(long.focus).toBe(240);
  expect(long.stages.reduce((a, b) => a + b, long.focus)).toBe(600);
  expect(coachedPlan(settings, [], [], now, 3).tune).toBeUndefined();
  expect(coachedPlan(settings, [], [], now, 10, 'ear').tune).toBeUndefined();

  vi.spyOn(session, 'playClip').mockReturnValue(null);
  const f = new DailyFlow(
    10,
    plan.focus,
    true,
    false,
    false,
    undefined,
    undefined,
    plan.study,
    plan
  );
  f.begin(100);
  f.continueAfterStudy(200, 75);
  f.tick(220);
  f.next();
  expect(f.inLesson).toBe(true);
  expect(f.budget).toBe(240000);
  expect(f.work.lesson).toBeUndefined();
  f.recordLesson('pass');
  expect(f.summary).toContain('Up the Stairs');
  f.leaveLesson(5000);
  expect(f.stage).toBe(2);
});

it('says when the hands came apart instead of calling it a wrong note', () => {
  const tune = tuneById('mary-two')!;
  const score = scoreOf(pageOf(tune));
  const start = 5000;
  const at = (beat: number) => start + (beat * 60000) / tune.bpm;
  const take = (change: (pitch: number, beat: number) => number | undefined) =>
    timedFeedback(
      score,
      tune.bpm,
      start,
      score.sounds
        .flatMap((n) => {
          const late = change(n.pitch, n.at);
          return late === undefined
            ? []
            : [
                [at(n.at) + late, 0x90, n.pitch] as const,
                [at(n.at + n.duration * 0.95), 0x80, n.pitch] as const,
              ];
        })
        .sort((a, b) => a[0] - b[0])
        .map(([ts, status, pitch], seq) =>
          decodeMessage([status, pitch, 100], ts, {
            portId: 'casio',
            seq,
            now: () => ts,
          })!
        ),
      DEFAULT_SETTINGS
    );
  expect(take(() => 0)).toMatchObject({ accuracy: 1, pulse: 1, clear: true });
  expect(take((p, b) => (p === 48 && b === 4 ? 130 : 0)).cue).toContain(
    'C3 + E4 came one after the other'
  );
  expect(take((p, b) => (p === 48 && b === 4 ? undefined : 0)).cue).toContain(
    'C3 was missing. Play it together with E4'
  );
});

/** Someone who practises every day and passes what they’re given, taking two
 * sittings over each new tune. */
function daily(count: number) {
  const rows: SessionRow[] = [];
  const first = now - count * day;
  const log: { stage: number; tune: boolean; study?: string }[] = [];
  for (let i = 0; i < count; i++) {
    const ts = first + i * day;
    const plan = coachedPlan(settings, [], rows, ts);
    const map = journey(settings, rows, ts);
    const studies: StudyAttempt[] = [];
    if (plan.study) {
      const { lesson, index } = plan.study;
      const fresh = !map.completed.has(studyKey(lesson, index));
      const keys = lesson.studies.map((_, n) => studyKey(lesson, n));
      for (const key of keys.slice(index, index + (fresh ? 2 : 1)))
        studies.push({ key, ts, ms: 40000, mode: 'independent', result: 'pass' });
    }
    if (plan.tune?.stagePiece) {
      const { plan: piece, next } = map.active.check!;
      studies.push(
        stageAttempt(
          piece,
          next,
          { accuracy: 1, pulse: 1, clear: true, cue: '' },
          undefined,
          piece.target,
          60000,
          ts
        )
      );
    } else if (plan.tune) {
      const { id } = plan.tune;
      const met = rows.some((r) => r.studies?.some((a) => a.tune?.id === id));
      studies.push({
        ...take(id, 0, met ? {} : { mode: 'guided', result: 'practice' }),
        ts,
      });
    }
    log.push({
      stage: map.active.number,
      tune: !!plan.tune,
      study: plan.study && studyKey(plan.study.lesson, plan.study.index),
    });
    rows.push({
      ...visit(count - i, studies, {
        ...(plan.tune ? { tune: plan.tune } : { lesson: plan.pick }),
        ...(plan.technique && {
          technique: { id: plan.technique.id, title: '', rest: false },
        }),
        ...(plan.musicality && {
          musicality: { id: plan.musicality.id, title: '' },
        }),
        outcome: 'practice',
        attempts: 1,
      }),
      id: String(i),
    });
  }
  return { rows, log, map: journey(settings, rows, now) };
}
it('moves a daily player through every lesson and tune of the first stage in a month', () => {
  const { log, map } = daily(30);
  const stage = map.stages[0]!;
  expect(stage.next).toBeUndefined();
  expect(stage.pieces[0]?.done).toBe(true);
  expect(stage.tunes.filter((t) => !t.passed)).toEqual([]);
  // Most sessions have a tune. The rest keep the other skills moving.
  const share = log.filter((d) => d.tune).length / log.length;
  expect(share).toBeGreaterThan(0.55);
  expect(share).toBeLessThan(0.75);
  // New lessons aren’t crowded out by reviews.
  const studies = log.flatMap((d) => d.study ?? []).slice(0, 7);
  expect(new Set(studies).size).toBeGreaterThanOrEqual(5);
});

it('lets the rest of a short lesson follow in the warm-up, within reason', () => {
  const lesson = syllabus[0]!.lessons.find((l) => l.studies.length > 2)!;
  const flow = (gentle = false) =>
    new DailyFlow(10, 'keys', true, gentle, false, undefined, undefined, {
      lesson,
      index: 0,
    });
  const f = flow();
  f.nextStudy(40000);
  expect(f.study?.index).toBe(1);
  f.nextStudy(40000);
  expect(f.study?.index).toBe(2);
  // Past a minute of earlier studies, it’s time to move on.
  expect(f.following).toBeUndefined();
  f.continueAfterStudy(1000, 30000);
  expect(f.activeMs).toBe(110000);
  expect(flow(true).following).toBeUndefined();
});

it('offers a missed check once before the next due review, then allows that review', () => {
  const id = 'up-the-stairs';
  const old = visit(10, [take('mary', 10)]);
  const guided = take(id, 4, { mode: 'guided', result: 'practice' });
  const miss = (ago: number) =>
    tuneDay(ago, id, false, [take(id, ago, { result: 'retry' })]);
  const rows = [old, visit(4, [guided]), miss(3), lessonDay(2)];
  expect(pick(rows)).toMatchObject({ id, review: false });
  expect(pick([...rows, miss(1), lessonDay(0.5)])).toMatchObject({
    id: 'mary',
    review: true,
  });
});

it('builds on a clean tune at a slightly faster tempo without awarding a pass', () => {
  const tune = tuneById('up-the-stairs')!;
  const slow = take(tune.id, 1, { result: 'practice', bpm: Math.round(tune.bpm * 0.65) });
  expect(tuneProgress(tune, [slow], now)).toMatchObject({
    next: 'beat',
    passed: false,
  });
  const pace = tuneProgress(tune, [slow], now).startBpm;
  expect(pace).toBeGreaterThan(slow.bpm!);
  expect(pace - slow.bpm!).toBeLessThanOrEqual(6);
  const miss = take(tune.id, 0, { result: 'retry', bpm: pace });
  expect(tuneProgress(tune, [slow, miss], now).startBpm).toBeLessThan(pace);
});

it('verifies the hands, tempo and timing behind a saved tune pass', () => {
  const tune = tuneById('mary-two')!;
  const a = take(tune.id, 2);
  const records: StudyAttempt[] = [
    { ...a, bpm: 1 },
    { ...a, mode: 'guided' },
    { ...a, tune: { ...a.tune!, part: 'treble' } },
    { ...a, tune: { ...a.tune!, pulse: 0.8 } },
  ];
  expect(tuneProgress(tune, records, now).passed).toBe(false);
  expect(tuneProgress(tune, [a], now).passed).toBe(true);
});
