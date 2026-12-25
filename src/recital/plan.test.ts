import { expect, it } from 'vitest';
import { syllabus } from '../curriculum/syllabus.ts';
import {
  firstRecital,
  piecePlan,
  stageAttempt,
  stageProgress,
} from '../curriculum/stagePiece.ts';
import { stagePage } from '../curriculum/stageScore.ts';
import { arrangement } from '../reading/music.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import { load, engraved } from '../lesson/score.ts';
import { isCourse } from '../song/course/plan.ts';
import { material } from '../portfolio/model.ts';
import { performanceOf } from '../portfolio/capture.ts';
import { getSelection, recordUrl, trainingUrl } from '../performance/plan.ts';
import { DEFAULT_SETTINGS, type Settings, type SessionRow } from '../store/types.ts';
import { coachedPlan } from '../daily/coach.ts';
import {
  completeScore,
  findWork,
  programmes,
  recallScore,
  stageFor,
  workUrl,
  type Work,
} from './programmes.ts';
import {
  aspects,
  matchesTake,
  nextPerformance,
  programmePlan,
  programmeRehearsal,
  workPlan,
  type Review,
} from './plan.ts';

const works = programmes.flatMap((p) => p.works);
const day = (date: number) => new Date(2026, 11, date, 12).getTime();
const now = day(12);
const first = findWork('first-snow')!;
const elise = findWork('fur-elise')!;
const chopin = findWork('mutopia-484')!;
const independent = findWork('mutopia-1744')!;
function review(w: Work, ts = now, patch: Partial<Review> = {}): Review {
  return {
    id: w.id,
    ts,
    source: 'self',
    note: 'The shape was clear.',
    intention: w.cue,
    checks: { flow: true, ease: true, sound: true, shape: true, pedal: true },
    recalled: true,
    ...patch,
  };
}
function settings(...reviews: Review[]): Settings {
  return { ...DEFAULT_SETTINGS, firstRunAt: day(1), recital: { reviews } };
}
function row(...studies: Partial<StudyAttempt>[]) {
  return {
    id: 'row',
    startTs: day(1),
    studies: studies.map((a) => ({ ts: now, ...a })),
  } as SessionRow;
}
function recorded(w: Work, ts = now) {
  const selection = completeScore(w);
  const bars = material(selection).steps.map((t) => t.bar);
  const take = {
    assisted: false,
    spanMs: 20000,
    corrections: 0,
    notes: [{ pitch: 60, duration: 1, at: 0 }],
  };
  return {
    ...performanceOf(
      selection,
      take,
      { changes: bars.length, onTime: bars.length, faults: [], bars },
      w.target,
      'midi',
      ts
    ),
    recital: 'private' as const,
  };
}

it('gives every stage a distinct, complete performing programme', () => {
  expect(programmes).toHaveLength(syllabus.length);
  expect(new Set(works.map((w) => w.id)).size).toBe(works.length);
  expect(works).toHaveLength(25);
  expect(programmes[8]!.works.filter((w) => w.role.startsWith('Étude'))).toHaveLength(2);
  expect(programmes[8]!.works.filter((w) => w.independent)).toEqual([independent]);
  expect(programmes[6]!.works).toContain(elise);
  expect(elise.bars).toBe(125);
});
it.each(works)(
  'links $id to a sounding restart and its exact whole version',
  async (w) => {
    expect(workUrl(w)).toContain('perform=' + (stageFor(w) + 1));
    const s = completeScore(w);
    const recall = recallScore(w);
    expect(s.to).toBeGreaterThanOrEqual(recall.to);
    expect(recall.from).toBeGreaterThan(1);
    expect(material(recall).steps[0]!.bar).toBe(w.restart);
    expect(material(recall).steps.at(-1)!.bar).toBe(w.restart + 1);
    for (const [url, selection] of [
      [recordUrl(s, 'private'), s],
      [trainingUrl(recall, 'memory'), recall],
    ] as const) {
      expect(getSelection(new URLSearchParams(url.split('?')[1]), s)).toEqual(selection);
    }
    if (isCourse(w.id)) {
      await load(w.id);
      const page = engraved(w.id);
      expect(page.first + page.bars - 1).toBe(w.bars);
    } else expect(s.to).toBe(8);
    expect(matchesTake(w, recorded(w))).toBe(true);
  }
);
it('keeps a two-bar first check separate from the full right hand melody', () => {
  const short = piecePlan('first-snow');
  const check = (plan: typeof short) =>
    stageAttempt(
      plan,
      plan.check,
      { accuracy: 1, pulse: 1, cue: '', clear: true },
      undefined,
      plan.target,
      20000,
      now
    );
  const a = check(short);
  const rows = [row(a)];
  expect(stageProgress('first-snow', rows, now).passed).toBe(true);
  expect(workPlan(first, {}, rows, now).learned).toBe(false);
  expect(nextPerformance(settings(), rows, now, 1)?.w).toBe(first);
  expect(arrangement(stagePage(firstRecital, firstRecital.check), 'treble').bars).toBe(8);
  expect(firstRecital.groups).toHaveLength(4);
  expect(workPlan(first, {}, [row(a, check(firstRecital))], now).learned).toBe(true);
  expect(programmePlan(0, {}, [row(a, check(firstRecital))], now).done).toBe(false);
});
it('counts distinct days, ignores future entries and accepts a live memory start', () => {
  const s = settings(
    review(first, day(11)),
    review(first, day(11) + 1),
    review(first, day(13))
  );
  const p = workPlan(first, s, [], day(11) + 2);
  expect(p).toMatchObject({ days: 1, done: false, pending: true });
  expect(nextPerformance(s, [], day(11) + 2, 1)).toBeUndefined();
  expect(nextPerformance(s, [], now, 1)?.status).toBe('Play it again');
  expect(programmePlan(0, s, [], day(13)).done).toBe(true);
  expect(workPlan(first, s, [], day(28)).refresh).toBe(true);
});
it('requires exact independent recall, not a preview, guide, other hand or random entry', () => {
  const s = settings(
    review(first, day(10), { recalled: false }),
    review(first, day(11), { recalled: false })
  );
  const a: Partial<StudyAttempt> = {
    result: 'pass',
    mode: 'independent',
    rehearsal: {
      kind: 'memory',
      clean: true,
      assisted: false,
      selection: recallScore(first),
      start: 0,
      length: 6,
      target: 0,
      bar: 5,
      tempo: 55,
      timed: false,
    },
  };
  const r = a.rehearsal!;
  for (const bad of [
    { ...r, kind: 'recover' as const },
    { ...r, assisted: true },
    { ...r, selection: { ...r.selection, part: 'together' as const } },
    { ...r, selection: { ...r.selection, from: 3 } },
  ]) {
    expect(workPlan(first, s, [row({ ...a, rehearsal: bad })], now).done).toBe(false);
  }
  expect(workPlan(first, s, [row(a)], now)).toMatchObject({ done: true, memory: true });
});
it('asks for outside feedback only in the appropriate stages', () => {
  for (const w of works.filter((w) => !w.independent)) {
    const two = (source: Review['source']) =>
      workPlan(w, settings(review(w, day(11)), review(w, now, { source })), [], now);
    expect(two('self').done).toBe(stageFor(w) < 3);
    expect(two('listener').done).toBe(stageFor(w) < 7);
    expect(two('teacher').done).toBe(true);
  }
});
it('does not award a day with unreviewed movement, tone, interpretation or pedal', () => {
  for (const gap of aspects(chopin)) {
    const r = review(chopin);
    delete r.checks[gap];
    expect(workPlan(chopin, settings(r), [], now).days).toBe(0);
  }
  expect(
    workPlan(first, settings(review(first, now, { note: '  ' })), [], now).days
  ).toBe(0);
  expect(
    workPlan(first, settings(review(first, now, { intention: '' })), [], now).days
  ).toBe(0);
});
it('requires an independent plan before playing and a declaration for each run', () => {
  const s = settings(
    review(independent, day(9), { independent: true }),
    review(independent, day(10)),
    review(independent, now, { source: 'teacher', independent: true })
  );
  expect(workPlan(independent, s, [], now).days).toBe(0);
  s.recital!.intentions = {
    [independent.id]: { ts: day(9) + 1, text: 'Study the joins' },
  };
  expect(workPlan(independent, s, [], now).days).toBe(1);
  s.recital!.reviews!.push(review(independent, day(11), { independent: true }));
  expect(workPlan(independent, s, [], now).done).toBe(true);
});
it('excludes incomplete and assisted takes, different arrangements, other hands and screen plays', () => {
  const t = recorded(elise);
  for (const bad of [
    { ...t, source: 'screen' as const },
    { ...t, recital: undefined },
    { ...t, timed: false },
    { ...t, trace: { ...t.trace, onTime: undefined } },
    { ...t, trace: { ...t.trace, bars: t.trace.bars.filter((bar) => bar !== 5) } },
    { ...t, take: { ...t.take, assisted: true } },
    { ...t, selection: { ...t.selection, to: 8, full: false } },
    { ...t, selection: { ...t.selection, from: 2 } },
    { ...t, selection: { ...t.selection, part: 'right' as const } },
  ]) {
    expect(matchesTake(elise, bad)).toBe(false);
  }
  expect(matchesTake(elise, { ...t, selection: completeScore(elise, false) })).toBe(true);
});
it('uses the performance day even if a take is reviewed repeatedly or on a later day', () => {
  const t = recorded(first, day(7));
  const rows = [row({ performance: t, ts: t.ts })];
  const s = settings(
    review(first, day(7)),
    review(first, day(10), { take: t.id }),
    review(first, day(11), { take: t.id }),
    review(first, now, { take: 'lost' })
  );
  expect(workPlan(first, s, rows, now)).toMatchObject({
    days: 1,
    done: false,
    pending: false,
  });
  expect(workPlan(first, s, rows, now).history).toHaveLength(2);
  expect(workPlan(first, {}, rows, now).fresh).toBe(t);
  expect(workPlan(first, {}, rows, now).days).toBe(0);
});
it('routes a failed run into a focused daily repair and clears it after a new whole take', () => {
  const r = review(elise, day(11), {
    bar: 23,
    checks: { ...review(elise).checks, flow: false },
  });
  const s = settings(r);
  s.path = { start: 'control' };
  expect(programmeRehearsal(s, [], now)).toMatchObject({
    bar: 23,
    pinned: true,
    kind: 'repair',
    selection: { from: 22, to: 24, song: elise.id },
  });
  expect(coachedPlan(s, [], [], now).rehearsal?.bar).toBe(23);
  expect(coachedPlan(s, [], [], now, 3).rehearsal).toBeUndefined();
  expect(coachedPlan(s, [], [], now, 10, 'ear').rehearsal).toBeUndefined();
  expect(programmeRehearsal({ ...s, songGoal: first.id }, [], now)).toBeUndefined();
  expect(programmeRehearsal(settings(r, review(elise)), [], now)).toBeUndefined();
  expect(
    programmeRehearsal(settings(review(elise, now, { recalled: false })), [], now)?.kind
  ).toBe('memory');
});
it('honours a movement pause and avoids asking twice for the same piece on day one', () => {
  const r = review(elise, now, { checks: { ...review(elise).checks, ease: false } });
  expect(programmeRehearsal(settings(r), [], now)).toBeUndefined();
  expect(workPlan(elise, settings(r), [], now).rest).toBe(true);
  expect(programmePlan(6, settings(review(elise)), [], now).next?.w).not.toBe(elise);
  expect(programmePlan(6, settings(review(elise)), [], day(13)).next?.w).toBe(elise);
});

it('takes two connected repair turns back to a complete performance without passing it', () => {
  const s = settings(
    review(elise, day(10), { bar: 23, checks: { ...review(elise).checks, flow: false } })
  );
  const a: Partial<StudyAttempt> = {
    rehearsal: {
      kind: 'repair',
      selection: { ...completeScore(elise), from: 22, to: 24 },
      target: 2,
      start: 0,
      length: 5,
      bar: 23,
      tempo: 55,
      assisted: true,
      clean: true,
      timed: false,
    },
  };
  expect(workPlan(elise, s, [row(a)], now).repaired).toBe(false);
  const history = [row({ ...a, ts: day(11) }, a)];
  expect(workPlan(elise, s, history, now)).toMatchObject({
    status: 'Try the whole piece',
    repaired: true,
    days: 0,
  });
  expect(programmeRehearsal(s, history, now)).toBeUndefined();
});
