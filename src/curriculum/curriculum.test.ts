import { describe, expect, it } from 'vitest';
import { afterStudy } from './progress.ts';
import {
  afterMove,
  passage,
  startStudy,
  nextInLesson,
  nextCue,
  type Focus,
} from './sequence.ts';
import { exampleStudy } from '../teaching/path.ts';
import { preparation } from '../teaching/pathCoach.ts';
import { Rehearsal } from '../daily/music.ts';
import { DailyFlow } from '../daily/flow.ts';
import { dailyPlan } from '../journey/plan.ts';
import { freshRun } from '../first/profile.ts';
import { decodeMessage } from '../midi.ts';
import { counts, DAY_MS } from '../store/weeks.ts';
import { DEFAULT_SETTINGS, type SessionRow } from '../store/types.ts';
import { nodeById } from '../tree.ts';
import {
  journey,
  placement,
  warmupFor,
  type PathSettings,
  type StudyAttempt,
} from './progress.ts';
import { piecePlan, stageAttempt, isStageSong } from './stagePiece.ts';
import { wholePart } from '../book/progress.ts';
import { tuneById, tunesFor, tuneUrl } from '../book/tunes.ts';
import { buildGrid } from '../grade/sequence.ts';
import { withTolerances } from '../grade/types.ts';
import {
  allowance,
  checkNotes,
  checkStudy,
  checkTime,
  keyboardFor,
  specification,
} from './check.ts';
import { demonstration, names, repair, type Study } from './patterns.ts';
import { lessons, stageOf, studyKey, syllabus } from './syllabus.ts';
import { nextFrom } from './entry.ts';
import { taughtPiece } from '../lesson/pieces/index.ts';
import { coachedPlan } from '../daily/coach.ts';

const now = new Date(2026, 10, 10, 10, 30).getTime();
const zero = 5000;
function play(study: Study, bpm: number, legato = false) {
  return demonstration(study, bpm, legato)
    .flatMap((n) => [
      [zero + n.at * 1000, 144, n.pitch] as const,
      [zero + (n.at + n.duration) * 1000, 128, n.pitch] as const,
    ])
    .sort((a, b) => a[0] - b[0])
    .map(([ts, status, key], seq) =>
      decodeMessage([status, key, status === 144 ? 100 : 64], ts, {
        portId: 'casio',
        seq,
        now: () => ts,
      })!
    );
}
it('keeps all stage and lesson ids distinct and maps existing skills to real nodes', () => {
  expect(new Set(syllabus.map((s) => s.id)).size).toBe(syllabus.length);
  expect(new Set(lessons.map((s) => s.id)).size).toBe(lessons.length);
  expect(lessons.flatMap((l) => l.studies)).toHaveLength(121);
  expect(lessons.filter((l) => l.node).every((l) => nodeById(l.node!))).toBe(true);
  expect(lessons.every((l) => stageOf(l).lessons.includes(l))).toBe(true);
});
describe.each(lessons)('$title', (lesson) => {
  it.each(lesson.studies.map((study, index) => ({ index, study })))(
    'supports independent playing, preview and corrections on study $index',
    ({ study, index }) => {
      const {
        range: [low, high],
        bindings,
      } = keyboardFor(study);
      expect(low).toBeGreaterThanOrEqual(36);
      expect(high).toBeLessThanOrEqual(96);
      expect(new Set(Object.values(bindings)).size).toBe(Object.values(bindings).length);
      expect(names([low, high])).not.toContain('♯');
      expect(study.steps[0]!.at).toBe(0);
      for (const [i, step] of study.steps.entries()) {
        expect(step.at).toBeGreaterThan(study.steps[i - 1]?.at ?? -1);
        expect(step.at).toBeLessThan(study.beats);
        expect(step.keys.every((k) => k >= low && k <= high && bindings[k])).toBe(true);
        expect(new Set(step.keys).size).toBe(step.keys.length);
        expect(repair(study, i).steps.some((s) => s.keys === step.keys)).toBe(true);
      }
      const bpm = study.bpm ?? 68;
      const events = play(study, bpm, lesson.kind === 'legato');
      for (const preview of [false, true]) {
        const hand = new Rehearsal();
        for (const event of events) {
          const step = study.steps[hand.cursor];
          if (step)
            hand.play(
              { down: event.type === 'on', pitch: event.pitch, ts: event.ts },
              step,
              preview,
              false,
              true
            );
        }
        expect(hand.cursor).toBe(study.steps.length);
        expect(hand.corrections).toBe(0);
      }
      expect(checkNotes(study, true, 0, 0).result).toBe('practice');
      expect(checkNotes(study, false, 1, 1).result).toBe('retry');
      if (!study.bpm) {
        expect(checkNotes(study, false, 0, 0).result).toBe('pass');
        return;
      }
      expect(checkNotes(study, false, 0, 0).result).not.toBe('pass');
      const spec = specification(lesson, index, bpm, zero, DEFAULT_SETTINGS);
      expect(checkTime(spec, events, study).result).toBe('pass');
      expect(checkTime(spec, events.slice(1), study).result).toBe('retry');
      expect(checkTime(spec, [], study).result).toBe('retry');
      expect(checkStudy(spec, events, study)).toEqual(checkTime(spec, events, study));
      // The path forgives as many late changes as it says it does, and no more.
      const { notes, slips } = allowance(study.steps.length);
      const grid = buildGrid(spec, withTolerances(spec.grading.tolerances));
      const by = (grid.windowMs + grid.reachMs) / 2;
      const late = (count: number) => {
        const from =
          zero + (study.steps[study.steps.length - count]!.at * 60000) / bpm - 1;
        return events.map((e) => (e.ts >= from ? { ...e, ts: e.ts + by } : e));
      };
      if (lesson.kind !== 'legato') {
        if (slips) {
          const forgiven = checkStudy(spec, late(slips), study);
          expect(forgiven.result).toBe('pass');
          expect(forgiven.message).toContain('One to watch');
          expect(forgiven.trouble).toBeDefined();
        }
        expect(checkStudy(spec, late(slips + 1), study).result).toBe('retry');
      }
      expect(notes).toBeLessThanOrEqual(slips);
      expect(checkStudy(spec, [], study).result).toBe('retry');
      const slow = specification(lesson, index, bpm - 6, zero, DEFAULT_SETTINGS);
      expect(
        checkTime(slow, play(study, bpm - 6, lesson.kind === 'legato'), study).result
      ).toBe('practice');
      if (lesson.kind === 'legato')
        expect(checkTime(spec, play(study, bpm), study).result).toBe('retry');
    }
  );
});
it('stays exact for short studies and matches the exams for longer ones', () => {
  expect(allowance(4)).toEqual({ notes: 0, slips: 0 });
  expect(allowance(5)).toEqual({ notes: 0, slips: 1 });
  expect(allowance(9)).toEqual({ notes: 0, slips: 1 });
  expect(allowance(10)).toEqual({ notes: 1, slips: 1 });
  expect(allowance(20)).toEqual({ notes: 2, slips: 3 });
});
it('needs the right notes even when the timing is forgiven', () => {
  const lesson = syllabus
    .flatMap((s) => s.lessons)
    .find((l) => l.studies[0]!.bpm && l.studies[0]!.steps.length === 8)!;
  const study = lesson.studies[0]!;
  const spec = specification(lesson, 0, study.bpm!, zero, DEFAULT_SETTINGS);
  const events = play(study, study.bpm!, lesson.kind === 'legato');
  const pitch = events[0]!.pitch;
  const wrong = events.map((e) => (e.pitch === pitch ? { ...e, pitch: pitch + 1 } : e));
  expect(checkStudy(spec, wrong, study).result).toBe('retry');
});
const first = 'middle-c/0';
function attempt(
  key = first,
  result: StudyAttempt['result'] = 'pass',
  ts = now
): StudyAttempt {
  return { key, ts, mode: 'independent', result, ms: 2700 };
}
const tunePass = (id: string, ts = now): StudyAttempt => ({
  ...attempt('tune/' + id, 'pass', ts),
  mode: 'timed',
  bpm: 200,
  tune: { id, part: wholePart(tuneById(id)!), accuracy: 1, pulse: 1 },
});
function row(studies: StudyAttempt[] = [], song?: SessionRow['song']): SessionRow {
  return {
    studies,
    song,
    id: 'path',
    startTs: studies[0]?.ts ?? now,
    endTs: now,
    mode: 'free',
    durationMin: 1,
    plannedBudgetMin: null,
    returnMode: 'normal',
    nodeIds: [],
    trackMinutes: {},
    reps: 0,
    correct: 0,
    rollingAccuracy: 0,
  };
}
it('builds every long study from playable groups, with repairs at both ends and no ear answer shown', () => {
  for (const lesson of lessons)
    for (const [index, study] of lesson.studies.entries()) {
      const intro = preparation(lesson, index, exampleStudy(lesson, index));
      const n = study.steps.length;
      for (const focus of ['prepare' as const, 0, Math.floor(n / 2), n - 1]) {
        let turn: Focus = focus;
        let groups = 0;
        while (turn !== undefined) {
          const group = afterMove({ lesson, index }, intro, turn);
          if (!group) break;
          expect(++groups).toBeLessThan(7);
          expect(lesson.kind).not.toBe('ear');
          const part = passage(study, group);
          expect(part.steps.length).toBeLessThan(n);
          expect(part.steps[0]!.at).toBe(0);
          expect(part.beats).toBeGreaterThan(part.steps.at(-1)!.at);
          if (typeof focus === 'number') {
            expect(group.from).toBeLessThanOrEqual(focus);
            expect(group.from + group.size).toBeGreaterThan(focus);
          }
          const first = study.steps[group.from]!;
          part.steps.forEach((s, j) => {
            const source = study.steps[group.from + j]!;
            expect(s.keys).toEqual(source.keys);
            expect(s.at).toBeCloseTo(source.at - first.at);
          });
          turn = group;
        }
        if (lesson.kind !== 'ear' && n >= 12) expect(groups).toBeGreaterThan(0);
      }
    }
});

it('resumes exactly the next group, keeps corrected groups small and never gives preparation credit', () => {
  const lesson = lessons.find((l) => l.id === 'concert-scales')!;
  const target = { lesson, index: 0 },
    key = studyKey(lesson, 0);
  const intro = preparation(lesson, 0, exampleStudy(lesson, 0));
  const group = afterMove(target, intro, 'prepare')!;
  const data: StudyAttempt = {
    ...attempt(key, 'practice'),
    mode: 'guided',
    preparation: 'first',
    bpm: 58,
  };
  const path = () => journey({ path: { start: 'virtuoso' } }, [row([data])], now);
  const resume = () => startStudy(path(), target, intro, now);
  expect(resume()).toMatchObject({ focus: group, bpm: 58 });
  data.preparation = 'join';
  data.group = group;
  data.repeatGroup = true;
  expect(resume().focus).toEqual(group);
  data.repeatGroup = false;
  expect(resume().focus).toEqual(afterMove(target, intro, group));
  data.result = 'pass';
  data.mode = 'independent';
  expect(path().completed.has(key)).toBe(false);
});

it('skips fluent setup and completed variations, but keeps the next independent check', () => {
  const lesson = lessons.find((l) => l.id === 'concert-scales')!;
  const map = journey(
    { path: { start: 'virtuoso' } },
    [row([attempt(studyKey(lesson, 0)), attempt(studyKey(lesson, 2))])],
    now
  );
  const target = { lesson, index: 1 };
  const intro = preparation(lesson, 1, exampleStudy(lesson, 1));
  expect(startStudy(map, target, intro, now)).toMatchObject({
    carry: true,
    review: false,
    focus: undefined,
  });
  expect(startStudy(map, target, intro, now + 8 * DAY_MS).focus).toBe('prepare');
  expect(nextInLesson(target, map.completed)?.index).toBe(3);
});

it('uses first session evidence for placement but never grants unplayed credit', () => {
  const run = freshRun();
  expect(placement()).toBe(0);
  run.answers = { keys: 'Strong', rhythm: 'Fluent' };
  expect(placement(run)).toBe(1);
  run.answers = { ...run.answers, touch: 'Strong', ear: 'Strong', chords: 'Strong' };
  expect(placement(run)).toBe(2);
  expect(placement({ ...run, preview: true })).toBe(0);
  const map = journey(
    { firstSession: { profile: run }, path: { start: 'fluency' } },
    [],
    now
  );
  expect(map.active.number).toBe(5);
  expect(map.completed.size).toBe(0);
  expect(journey({ path: { start: 'retired-id' } }, [], now).active.number).toBe(0);
});
it('resumes a missed study without changing the drill scheduler or revoking earlier passes', () => {
  const rows = [
    row([attempt(), attempt(first, 'retry'), attempt('middle-c/1', 'practice')]),
  ];
  const map = journey({}, rows, now);
  expect(map.active.next?.index).toBe(1);
  expect(map.active.cleared).toBe(1);
  expect(counts(rows[0]!)).toBe(true);
  expect(counts(row())).toBe(false);
  expect(rows[0]!.reps).toBe(0);
  expect(map.due).toBeUndefined();
  expect(journey({}, rows, now + DAY_MS).due?.index).toBe(0);
});
it('spaces successful checks by distinct days and keeps a return familiar', () => {
  const rows = [row([attempt(), attempt(), attempt(first, 'pass', now + DAY_MS)])];
  expect(journey({}, rows, now + 2 * DAY_MS).due).toBeUndefined();
  expect(journey({}, rows, now + 4 * DAY_MS).due?.index).toBe(0);
  expect(warmupFor(journey({}, rows, now), true)?.index).toBe(0);
  expect(warmupFor(journey({}, [], now), true)).toBeUndefined();
});
const wholeTake = (id: string, ts = now): StudyAttempt => ({
  key: 'piece/' + id + '/whole',
  result: 'pass',
  mode: 'timed',
  ms: 60000,
  ts,
  bpm: 200,
  piece: { id, section: 'whole', step: 'beat', accuracy: 1, pulse: 1, good: true },
});
it('starts every course near the stage a pianist picked', () => {
  const at = (start?: string) => {
    const settings = { ...DEFAULT_SETTINGS, firstRunAt: now, path: { start } };
    const plan = coachedPlan(settings, [], [], now);
    return Object.fromEntries(plan.options.map((o) => [o.track, o.index]));
  };
  expect(Object.values(at())).toEqual([0, 0, 0, 0]);
  expect(at('fluency')).toEqual({ reading: 17, ear: 17, theory: 24, improv: 16 });
  const plan = coachedPlan(
    { ...DEFAULT_SETTINGS, firstRunAt: now, path: { start: 'fluency' } },
    [],
    [],
    now
  );
  expect(plan.focus).not.toBe('keys');
  // Finishing from this placement doesn't assign skipped introductory lessons.
  const done = new Set([3, 4, 5]);
  const next = () => nextFrom([0, 1, 2, 3, 4, 5], 3, (n) => !done.has(n));
  expect(next()).toBeUndefined();
  done.delete(4);
  expect(next()).toBe(4);
});
it('requires every piece through the last stage and never waits for a written review', () => {
  const path: PathSettings = { reflections: {} };
  const rows: SessionRow[] = [];
  for (const [number, stage] of syllabus.entries()) {
    const map = () => journey({ path }, rows, now);
    expect(map().active.number).toBe(number);
    for (const lesson of stage.lessons) {
      for (const index of lesson.studies.keys()) {
        expect(map().active.next).toMatchObject({ index, lesson: { id: lesson.id } });
        expect(map().active.tune).toBeUndefined();
        const key = studyKey(lesson, index);
        const next = afterStudy(map().active, key);
        expect(nextCue(map(), map().active)).toBeTruthy();
        rows.push(row([attempt(key)]));
        expect(next.url).toBe(map().active.url);
      }
      for (const tune of tunesFor(stage.id).filter((t) => t.lesson === lesson.id)) {
        expect(map().active).toMatchObject({ title: tune.title, url: tuneUrl(tune) });
        rows.push(row([tunePass(tune.id)]));
      }
    }
    expect(map().active.number).toBe(number);
    expect(map().active.next).toBeUndefined();
    expect(map().active.tune).toBeUndefined();
    for (const id of stage.pieces) {
      const set = taughtPiece(id);
      if (set) {
        const done = () => map().stages[number]!.pieces.find((p) => p.id === id)!.done;
        // One clean take isn’t enough, and neither is a full score played in Songs.
        rows.push(
          row([wholeTake(id, now - 1)]),
          row([], { id, completed: [0, 1, 2], bpm: 60 })
        );
        expect(done()).toBe(false);
        rows.push(row([wholeTake(id)]));
        expect(done()).toBe(true);
        continue;
      }
      if (!isStageSong(id)) throw new Error(id);
      const plan = piecePlan(id);
      for (let n = 0; n < plan.takes; n++) {
        expect(map().active.check?.passed).toBe(false);
        rows.push(
          row([
            stageAttempt(
              plan,
              plan.check,
              { accuracy: 1, pulse: 1, cue: '', clear: true },
              undefined,
              plan.target,
              2000,
              now - plan.takes + n
            ),
          ])
        );
      }
    }
    expect(map().stages[number]!.done).toBe(true);
  }
  expect(journey({ path }, rows, now).finished).toBe(true);
});
it('keeps earlier tunes required when exploring a later stage', () => {
  const later = syllabus[5]!.lessons[0]!;
  const before = journey({}, [], now);
  const after = journey({}, [row([attempt(studyKey(later, 0))])], now);
  expect(after.stages.map((s) => s.total)).toEqual(before.stages.map((s) => s.total));
  expect(after.stages.every((s) => !s.optional)).toBe(true);
  // A tune is not a study, so it never counts as one.
  expect(journey({}, [row([tunePass('mary')])], now).completed.size).toBe(0);
});
it('integrates one study into the daily warm-up and leaves a short session alone', () => {
  const plan = dailyPlan(undefined, [], [], now);
  expect(plan.study?.lesson.id).toBe('middle-c');
  expect(dailyPlan(undefined, [], [], now, 3).study).toBeUndefined();
  const flow = new DailyFlow(
    10,
    plan.focus,
    true,
    false,
    false,
    undefined,
    undefined,
    plan.study
  );
  flow.begin(100);
  flow.tick(90000);
  expect(flow.activeMs).toBe(0);
  flow.continueAfterStudy(90000, 61000);
  flow.tick(90100);
  expect(flow.stage).toBe(1);
  expect(flow.activeMs).toBe(61100);
  expect(flow.study).toBeUndefined();
  expect(flow.paused).toBe(false);
});
it('preserves the spelling of leading tones across both hands', () => {
  const scale = lessons
    .find((l) => l.id === 'minor')!
    .studies.find((s) => s.title.startsWith('D harmonic'))!;
  expect(names(scale.steps[5]!.keys, scale)).toBe('B♭3 + B♭4');
  expect(names(scale.steps[6]!.keys, scale)).toBe('C♯4 + C♯5');
  const sharp = lessons.find((l) => l.id === 'last-majors')!.studies[1]!;
  expect(names(sharp.steps[6]!.keys, sharp)).toBe('E♯4 + E♯5');
});
it('keeps completed notes on pause but requires the full interrupted chord again', () => {
  const hand = new Rehearsal();
  const step = { keys: [60, 64] };
  const play = (pitch: number, ts: number, keys = step) =>
    hand.play({ pitch, ts, down: true }, keys, true, true, true);
  expect(play(57, 60, { keys: [57] })).toBe(true);
  expect(play(60, 100)).toBe(false);
  hand.releaseAll(150);
  expect(hand.cursor).toBe(1);
  expect(play(64, 200)).toBe(false);
  expect(play(60, 250)).toBe(true);
  expect(hand.cursor).toBe(2);
});

it('keeps first moves and repairs resumable without granting credit or delaying a recall', () => {
  const mini: StudyAttempt = { ...attempt(), preparation: 'first' };
  const before = journey({}, [row([mini])], now);
  expect(before.latest.get(first)).toBe(mini);
  expect(before.completed.has(first)).toBe(false);
  const later = now + DAY_MS;
  const repair: StudyAttempt = {
    ...mini,
    ts: later,
    preparation: 'repair',
    mode: 'guided',
    result: 'practice',
  };
  expect(journey({}, [row([attempt(), repair])], later).due?.lesson.id).toBe('middle-c');
});
