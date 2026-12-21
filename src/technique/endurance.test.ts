import { expect, it } from 'vitest';
import { decodeMessage } from '../midi.ts';
import { DAY_MS, type SessionRow } from '../store/index.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import { byId, lessons } from './course.ts';
import {
  best,
  build,
  choices,
  clockTime,
  endurancePlan,
  history,
  judge,
  ladder,
  lowest,
  rung,
  saveRun,
  starter,
  type Run,
} from './endurance.ts';
import { attempts, saveAttempt, techniquePlan, type Ease } from './plan.ts';

const settings = { splitPoint: 60, legatoBandMs: [10, 60] as [number, number] };
const NOON = new Date(2026, 5, 1, 12).getTime();
const take = { notes: [], spanMs: 0, corrections: 0, assisted: false };
const row = (studies: StudyAttempt[]): SessionRow => ({
  id: 'r' + studies[0]!.ts,
  startTs: studies[0]!.ts,
  endTs: studies[0]!.ts,
  durationMin: 1,
  plannedBudgetMin: null,
  mode: 'free',
  returnMode: 'normal',
  nodeIds: [],
  trackMinutes: {},
  reps: 0,
  correct: 0,
  rollingAccuracy: 0,
  studies,
});
const timed = lessons.filter((l) => l.exercise.bpm);
const lesson = timed.find((l) => l.exercise.beats <= 8) ?? starter;
/** Plays a run, moving each note by `shift(round, step)` ms. */
function perform(run: Run, shift: (round: number, step: number) => number, from = 10000) {
  let seq = 0;
  return run.study.steps
    .flatMap((s, i) =>
      s.keys.flatMap((pitch) =>
        [144, 128].map((status) => {
          const ts =
            from +
            (s.at * 60000) / run.bpm +
            shift(Math.floor(i / run.size), i % run.size) +
            (status === 128 ? 60 : 0);
          return decodeMessage([status, pitch, status === 144 ? 100 : 64], ts, {
            portId: 'test',
            seq: seq++,
            now: () => ts,
          })!;
        })
      )
    )
    .sort((a, b) => a.ts - b.ts);
}
const wobble = (size: number) => (_: number, step: number) => (step % 2 ? size : -size);

it('builds whole rounds close to the chosen time for every lesson', () => {
  for (const l of timed) {
    const bpm = Math.round(l.exercise.bpm! * 0.8);
    const from = lowest({ lesson: l, bpm });
    for (const seconds of ladder.slice(from)) {
      const run = build(l, seconds, bpm);
      expect(run.rounds).toBeGreaterThanOrEqual(3);
      expect(run.study.steps).toHaveLength(run.rounds * run.size);
      expect(run.study.fingers).toHaveLength(run.study.steps.length);
      expect(run.study.steps.at(-1)!.at).toBeLessThan(run.study.beats);
      // A whole number of rounds lands within half a round of the target.
      const half = (run.span * 60) / bpm / 2;
      if (from < ladder.length - 1)
        expect(Math.abs(clockTime(run) - seconds)).toBeLessThanOrEqual(half + 1);
    }
  }
});

it('holds an even run and grades every round on its own grid', () => {
  for (const l of timed.filter((_, i) => i % 4 === 0)) {
    const run = build(l, 60, Math.round(l.exercise.bpm! * 0.8));
    const verdict = judge(
      run,
      perform(run, () => 5),
      10000,
      settings
    );
    expect([l.id, verdict.held, verdict.rounds.length]).toEqual([l.id, true, run.rounds]);
    expect(verdict.rounds.every((r) => r.onTime === r.total)).toBe(true);
  }
});

it('notices when the last rounds loosen, stop short or never settle', () => {
  const run = build(lesson, 120, 60);
  const late = Math.ceil(run.rounds / 2);
  const faded = judge(
    run,
    perform(run, (r, i) => (r < late ? 0 : wobble(180)(r, i))),
    10000,
    settings
  );
  expect(faded).toMatchObject({ held: false, title: 'It loosened towards the end' });
  expect(faded.message).toContain('Even through round ' + late);

  const messy = judge(run, perform(run, wobble(260)), 10000, settings);
  expect(messy).toMatchObject({ held: false, title: 'Settle the pattern first' });

  const beat = 60000 / run.bpm;
  const events = perform(run, () => 0);
  const stopped = 10000 + (2 * run.span + 0.5) * beat;
  const short = judge(
    run,
    events.filter((e) => e.ts <= stopped),
    10000,
    settings,
    stopped
  );
  expect(short.rounds).toHaveLength(2);
  expect(short).toMatchObject({ held: false, title: 'A shorter run' });
  expect(judge(run, [], 10000, settings).title).toBe('No notes heard');
  expect(judge(run, [], 10000, settings, 10000).title).toBe('Stopped early');
});

it('climbs after a comfortable run and steps back after a tense one', () => {
  const choice = { lesson, bpm: 60 };
  const floor = lowest(choice);
  const run = (at: number) => build(lesson, ladder[at]!, 60);
  const save = (at: number, day: number, ease: Ease = 'easy', held = true) =>
    row([
      saveRun(
        run(at),
        { rounds: [], held, title: '', message: 'm' },
        ease,
        take,
        NOON + day * DAY_MS,
        1000
      ),
    ]);
  const at = (rows: SessionRow[]) => rung(history(rows, NOON + 99 * DAY_MS), choice);
  expect(at([])).toBe(floor);
  expect(at([save(2, 0)])).toBe(3);
  expect(at([save(2, 0), save(3, 1, 'easy', false)])).toBe(3);
  expect(at([save(2, 0), save(3, 1, 'tense')])).toBe(2);
  expect(at([save(5, 0)])).toBe(5);
  expect(best(history([save(2, 0), save(3, 1, 'tense')], NOON + 9 * DAY_MS))).toBe(60);
});

it('never counts as a lesson pass, and pain pauses technique for the day', () => {
  const pass = row([
    saveAttempt(
      lesson,
      { lesson: lesson.id, take, ease: 'easy', message: '' },
      'pass',
      'timed',
      undefined,
      90,
      1000,
      NOON
    ),
  ]);
  const run = build(lesson, 60, 72);
  const sore = row([
    saveRun(
      run,
      { rounds: [], held: true, title: '', message: '' },
      'stop',
      take,
      NOON + 1000,
      1000
    ),
  ]);
  const rows = [pass, sore];
  expect(attempts(rows, NOON + 2000)).toHaveLength(1);
  expect(techniquePlan(rows, NOON + 2000).completed).toBe(1);
  expect(techniquePlan(rows, NOON + 2000).pause).toBe(true);
  expect(techniquePlan(rows, NOON + DAY_MS).pause).toBe(false);
  expect(choices(rows, NOON + 2000)).toEqual([{ lesson, bpm: 72 }]);
  expect(endurancePlan([], NOON).pick).toBeUndefined();
  expect(byId('endurance.' + lesson.id)).toBeUndefined();
});
