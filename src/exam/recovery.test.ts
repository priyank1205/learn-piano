import { it, expect } from 'vitest';
import { line } from '../curriculum/patterns.ts';
import { isPathAttempt, type StudyAttempt } from '../curriculum/progress.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import { afterDays } from '../mastery/progression.ts';
import { DEFAULT_SETTINGS, type SessionRow } from '../store/types.ts';
import { examPlan, papers, type ExamAttempt } from './plan.ts';
import { average, markTimed, recordOf } from './check.ts';
import { draw } from './draw.ts';
import { excerpt, practiceRecord, recoveryFor, type Difficulty } from './recovery.ts';
import { planDay } from '../daily/schedule.ts';

const at = new Date(2026, 11, 12, 23, 57).getTime();
const study = line('A small turn', 'C4 D4 E4 F4 G4 A4 B4 C5', 70);
const missed = (focus: Difficulty = 'pitch'): ExamAttempt => ({
  key: 'exam/notes/reading',
  ts: at,
  ms: 10000,
  mode: 'timed',
  result: 'retry',
  exam: {
    stage: 'notes',
    paper: 'reading',
    item: 'item1',
    title: study.title,
    accuracy: 0.6,
    pulse: 0.5,
    cue: 'Try the turn.',
    spot: excerpt(study, 4, focus, 'Bar 2', 70),
  },
});
const row = (studies: StudyAttempt[]) =>
  ({
    id: 'a',
    studies,
    startTs: at - 50000,
    endTs: at,
    reps: 0,
    durationMin: 2,
  }) as SessionRow;

it('keeps a compact window of the spent paper with original spacing and no mutation', () => {
  const s = line('One rest', 'C4 _ E4 F4 A4 D4 B4', 60, 2);
  const q = excerpt(s, 1, 'gap', 'Bar 1', 60);
  expect(q.study.steps.map((x) => x.at)).toEqual([0, 1, 1.5, 2, 2.5]);
  expect(q.study.steps).toHaveLength(5);
  expect(s.steps).toHaveLength(6);
  const end = excerpt(s, 5, 'pitch', 'Bar 1', 60);
  expect(end.index).toBe(4);
  expect(end.study.steps[0]?.at).toBe(0);
  expect(end.study.steps[4]?.keys).toEqual([71]);
});
it('chooses one-key rhythm practice for a pulse miss even with perfect notes', () => {
  const marks = average([
    { cue: 'clean', accuracy: 1, pulse: 1 },
    { accuracy: 1, pulse: 0.2, focus: 'pulse', trouble: 2, cue: 'Early' },
  ]);
  expect(marks).toMatchObject({
    focus: 'pulse',
    round: 1,
    cue: 'Early',
    accuracy: 1,
    pulse: 0.6,
  });
  const r = recoveryFor(missed('pulse'), [], at);
  expect(r.drill.study.steps.every((s) => s.keys[0] === 60)).toBe(true);
  expect(r.drill.study.bpm).toBeLessThan(70);
  expect(r.drill.study.steps.map((s) => s.at)).toEqual(
    r.spot.study.steps.map((s) => s.at)
  );
});
it('keeps the starting sound of an ear interval, taken from the actual weakest round', async () => {
  const task = await draw('notes', 'ear', [], {}, at, () => 0.25);
  if (task.paper !== 'ear') throw Error();
  const i = task.rounds.length - 1;
  const marks = average(
    task.rounds.map((_, j) => ({
      accuracy: j === i ? 0 : 0.25,
      focus: 'pitch' as const,
      trouble: 0,
      cue: 'Round ' + j,
    }))
  );
  const result = recordOf(task, marks, undefined, at, 3000);
  expect(result.exam.cue).toBe('Round ' + i);
  const q = result.exam.spot!;
  expect(q.location).toContain('Round ' + (i + 1));
  const reference = task.rounds[i]!.prompt[0]!.pitch;
  expect(q.listening!.prompt[0]!.pitch).toBe(reference);
  expect(q.listening!.range).toEqual(task.rounds[i]!.item.range);
  expect(recoveryFor(result, [], at).drill.study.steps[0]!.keys).toEqual([reference]);
  expect(q.study.steps).toHaveLength(1);
  expect(q.study.steps.at(-1)!.keys).toEqual(task.rounds[i]!.steps.at(-1)!.keys);
  expect(q.study.bpm).toBeUndefined();
});
it('changes teaching method on a repeat, then stops for the day without awarding anything', () => {
  const a = missed();
  const first = recoveryFor(a, [], at);
  const guide = practiceRecord(first, at + 20, 10, true);
  const join = recoveryFor(a, [guide], at + 30);
  expect(join.phase).toBe('join');
  const miss = practiceRecord(join, at + 40, 10, false, {
    focus: 'pitch',
    index: 2,
    cue: 'G4 slipped.',
  });
  const next = recoveryFor(a, [guide, miss], at + 50);
  expect(next.drill.title).not.toBe(first.drill.title);
  expect(next.cue).toBe('G4 slipped.');
  const again = practiceRecord(next, at + 60, 10, false);
  const evidence = [guide, miss, again];
  expect(recoveryFor(a, evidence, at + 80).rest).toBe(true);
  expect(recoveryFor(a, evidence, afterDays(at, 1))).toMatchObject({
    rest: false,
    phase: 'guide',
    turns: 2,
  });
  expect(
    evidence.every((x) => !x.exam && !isPathAttempt(x) && x.result === 'practice')
  ).toBe(true);
});
it('keeps genuine practice separate by paper, stage, source, date and input mode', () => {
  const a = missed();
  const t = afterDays(at, 1);
  const g = practiceRecord(recoveryFor(a, [], at), at + 1000, 200, true);
  const j = practiceRecord(recoveryFor(a, [g], at + 1500), at + 2000, 200, true);
  const q = recoveryFor(a, [g, j], t);
  expect(j.bpm).toBe(56);
  expect(q.bpm).toBe(70);
  expect(q.phase).toBe('return');
  expect(q.waiting).toBe(false);
  const win = practiceRecord(q, t + 3000, 200, true);
  for (const other of [
    { ...win, ts: at + 5000 },
    { ...win, mode: 'guided' as const },
    { ...win, bpm: j.bpm },
    ...[{ source: at + 1 }, { stage: 'hands' }, { paper: 'ear' as const }].map(
      (patch) => ({ ...win, repair: { ...win.repair, ...patch } })
    ),
  ]) {
    expect(recoveryFor(a, [g, j, other], t + 4000).ready).toBe(false);
  }
  expect(recoveryFor(a, [g, j, win], t + 1000).ready).toBe(false);
  const restored = JSON.parse(JSON.stringify([row([a, win, g, j])])) as SessionRow[];
  const p = (ts: number) => examPlan(restored, ts).stages[0]!.status[1]!;
  expect(p(t + 4000)).toMatchObject({
    open: true,
    passed: false,
    repair: { ready: true },
  });
  const late = afterDays(t, 8);
  expect(p(late)).toMatchObject({ open: false, repair: { phase: 'return' } });
  restored.push(row([practiceRecord(p(late).repair!, late + 1000, 500, true)]));
  expect(p(late + 1001).open).toBe(true);
  const slipped = practiceRecord(q, t + 1000, 500, false, {
    focus: 'pulse',
    index: 0,
    cue: 'Early',
  });
  expect(recoveryFor(a, [g, j, slipped], t + 1001)).toMatchObject({
    phase: 'guide',
    focus: 'pulse',
    ready: false,
  });
});
it('offers a solo repair before path completion or during Diploma and honours rest and deferrals', () => {
  const a = missed();
  const now = afterDays(at, 1) + 1000;
  const settings = { ...DEFAULT_SETTINGS, firstRunAt: at, diploma: { active: true } };
  const i = { settings, rows: [row([a])], reps: [], now };
  expect(planDay(i).lead?.href).toContain('paper=reading&repair');
  expect(
    planDay({ ...i, settings: { ...settings, path: { start: syllabus[2]!.id } } }).lead
      ?.href
  ).not.toContain('&repair');
  expect(planDay(i, { minutes: 3 }).lead).toBeUndefined();
  expect(
    planDay({ ...i, settings: { ...settings, technique: { restAt: now } } }).mode
  ).toBe('rest');
  expect(
    planDay({
      ...i,
      settings: { ...settings, path: { checkLater: { midi: now + 3000 } } },
    }).lead?.href
  ).not.toContain('&repair');
});
it('supports earlier backups at every stage without inventing an original passage', () => {
  for (const stage of syllabus)
    for (const paper of papers) {
      const a = missed();
      a.exam = { ...a.exam, stage: stage.id, paper, spot: undefined };
      const r = recoveryFor(a, [], at);
      expect(r.spot.location).toContain('Similar example');
      expect(r.drill.study.steps.length).toBeGreaterThan(0);
    }
});
it('uses the same timing grader for an omitted note and isolates a chord before rejoining it', () => {
  const m = markTimed(study, 'test', 70, 1000, [], DEFAULT_SETTINGS);
  expect(m.focus).toBe('gap');
  const a = missed();
  a.exam.spot = excerpt(line('Shape', 'C4+E4+G4'), 0, 'chord', 'Bar 1');
  expect(recoveryFor(a, [], at).drill.study.steps.map((s) => s.keys.length)).toEqual([
    1, 1, 1, 3,
  ]);
  expect(recoveryFor(a, [], at, 1).drill.study.steps.map((s) => s.keys.length)).toEqual([
    2, 3,
  ]);
});
