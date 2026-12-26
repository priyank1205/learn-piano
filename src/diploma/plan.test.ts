import { practicePace } from './pace.ts';
import { barUrl } from './course.ts';
import { it, expect } from 'vitest';
import { DEFAULT_SETTINGS, type Settings, type SessionRow } from '../store/types.ts';
import { coachedPlan } from '../daily/coach.ts';
import { planDay } from '../daily/schedule.ts';
import { longPlan } from '../lesson/today.ts';
import { pieceProgress } from '../lesson/progress.ts';
import { journey, type StudyAttempt } from '../curriculum/progress.ts';
import { works, chapters } from './course.ts';
import {
  diplomaPlan,
  hearings,
  diplomaPick,
  programme,
  recital,
  type Hearing,
  diplomaProject,
} from './plan.ts';
import { courses } from '../song/course/plan.ts';

const now = new Date(2026, 3, 8, 12).getTime();
const day = 86400000;
const work = works[0]!;
const id = work.id;
const at = (
  ago: number,
  source: Hearing['source'] = 'self',
  key: string = id
): Hearing => ({
  id: key,
  ts: now - ago * day,
  source,
  flow: true,
  sound: true,
  ease: true,
  note: 'The line carried.',
});
const withLog = (...reviews: Hearing[]): Settings => ({
  ...DEFAULT_SETTINGS,
  firstRunAt: now,
  path: { start: 'virtuoso' },
  diploma: { active: true, reviews },
});
function row(diploma?: true): SessionRow {
  const studies: StudyAttempt[] = [2, 1].map((ago) => ({
    ms: 9000,
    ts: now - ago * day,
    key: 'whole',
    bpm: work.tempo,
    mode: 'timed',
    result: 'pass',
    piece: {
      id,
      section: 'whole',
      step: 'beat',
      accuracy: 1,
      pulse: 1,
      good: true,
      diploma,
    },
  }));
  return {
    id: 'first',
    startTs: now - 2 * day,
    endTs: now - day,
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
  };
}
it('keeps existing lessons and the Level 10 path independent', () => {
  const library = row(),
    diploma = row(true);
  expect(diplomaPlan({}, [library], now).next?.prepared).toBe(false);
  expect(
    pieceProgress({ ...work, diploma: undefined }, diploma.studies!, now).passed
  ).toBe(false);
  expect(journey(withLog(), [diploma], now).completed.size).toBe(0);
  const p = diplomaPlan(withLog(), [diploma], now);
  expect(p.next?.score.passed).toBe(true);
  expect(p.count).toBe(0);
});
it('requires control on two days, a listener and a score check, with a live teacher route', () => {
  expect(hearings(id, [at(0), at(0, 'teacher'), at(-1)], now).passed).toBe(false);
  expect(diplomaPlan(withLog(at(1), at(0)), [row(true)], now).count).toBe(0);
  const settings = withLog(at(1), at(0, 'listener'));
  expect(diplomaPlan(settings, [], now).count).toBe(0);
  expect(diplomaPlan(settings, [row(true)], now).count).toBe(1);
  const live = diplomaPlan(withLog(at(1, 'teacher'), at(0)), [], now);
  expect(live.next?.work).toBe(works[1]);
  expect(live.pieces[0]!.score.passed).toBe(false);
});
it('schedules a different work after a good day, and a specific passage after effort', () => {
  const s = withLog(at(0, 'teacher'));
  expect(diplomaPlan(s, [], now).next?.work).toBe(works[1]);
  expect(diplomaPlan(s, [], now + day).next?.work).toBe(work);
  expect(
    diplomaPick(withLog({ ...at(0, 'teacher'), ease: false }), [], now)
  ).toBeUndefined();
  const repair = withLog({ ...at(1, 'teacher'), ease: false, bar: 32 });
  expect(diplomaPick(repair, [], now)).toMatchObject({ section: 'd29', focusBar: 32 });
  expect(barUrl(work, 32)).toContain('&section=d29&bar=32');
  expect(diplomaPlan(repair, [], now).next?.prepared).toBe(false);
  expect(diplomaPick({ ...repair, technique: { restAt: now } }, [], now)).toBeUndefined();
  const refresh = withLog(at(15, 'teacher'), at(14));
  expect(diplomaPlan(refresh, [], now).due?.work).toBe(work);
  expect(diplomaPick(refresh, [], now)?.review).toBe(true);
});
it('accepts a whole recital only on separate listener days with a teacher', () => {
  expect(works).toHaveLength(9);
  expect(chapters.map((c) => c.works.length)).toEqual([3, 3, 3]);
  expect(new Set(programme).size).toBe(6);
  const rehearsals = works.flatMap((w) => [at(5, 'teacher', w.id), at(4, 'self', w.id)]);
  const heard = { ...at(1, 'listener', recital), minutes: 29 };
  const last = { ...at(0, 'teacher', recital), minutes: 32 };
  expect(diplomaPlan(withLog(...rehearsals, heard, last), [], now).finished).toBe(true);
  const daily = (settings: Settings, minutes = 10) =>
    planDay({ settings, rows: [], reps: [], now }, { minutes }).lead;
  expect(daily(withLog(...rehearsals))?.href).toContain('&bar=');
  const finished = withLog(...rehearsals, heard, last);
  expect(daily(finished)?.href).toBe('#/concert?diploma');
  expect(daily(finished, 3)?.href).not.toBe('#/concert?diploma');
  expect(
    daily({ ...finished, diploma: { ...finished.diploma, active: false } })?.href
  ).not.toBe('#/concert?diploma');
  for (const minutes of [3, 10] as const) {
    expect(coachedPlan(withLog(), [], [], now, minutes).etude?.id).toContain('study/10/');
    expect(
      coachedPlan(withLog(...rehearsals, heard, last), [], [], now, minutes).etude?.id
    ).toContain('study/11/');
  }
  expect(diplomaPlan(withLog(heard, last), [], now).finished).toBe(false);
  for (const h of [
    { ...last, ts: heard.ts },
    { ...last, sound: false },
    { ...last, minutes: 0 },
    { ...last, source: 'listener' as const },
  ]) {
    expect(diplomaPlan(withLog(...rehearsals, heard, h), [], now).finished).toBe(false);
  }
});
it('offers the next section in short and extended practice only when enabled', () => {
  const s = withLog();
  expect(diplomaPick({}, [], now)).toBeUndefined();
  expect(coachedPlan(s, [], [], now, 10).tune).toMatchObject({
    id,
    section: 'd1',
    diploma: true,
  });
  expect(coachedPlan(s, [], [], now, 10, 'ear').tune).toBeUndefined();
  expect(coachedPlan(s, [], [], now, 10, undefined, true).tune?.diploma).toBeUndefined();
  expect(longPlan([], now, 'virtuoso', 20, [], s)[0]?.pick).toMatchObject({
    id,
    section: 'd1',
    diploma: true,
  });
});
it('opens the whole score in both registers, with a route back to the correct review', () => {
  for (const w of works)
    for (const edition of ['written', '61']) {
      const project = diplomaProject(new URLSearchParams({ diploma: w.id, edition }))!;
      expect(project.selection).toEqual({
        song: w.id,
        from: 1,
        to: courses[w.id].bars,
        part: 'together',
        full: true,
        compact: edition === '61',
      });
      expect(project.back).toContain(w.id);
    }
});

it('restores the last full tempo, easing after a slip and ignoring isolated bars', () => {
  const a = row(true).studies![0]!;
  function pace(...attempts: StudyAttempt[]) {
    return practicePace(work.id, work.tempo, pieceProgress(work, attempts, now).whole);
  }
  expect(pace()).toMatchObject({ threshold: 72, initial: 40 });
  expect(pace({ ...a, bpm: 68 })).toMatchObject({ initial: 68 });
  expect(
    pace(
      { ...a, bpm: 68, piece: { ...a.piece!, good: false } },
      { ...a, bpm: 40, piece: { ...a.piece!, bar: 1 } }
    )
  ).toMatchObject({ initial: 64 });
});
