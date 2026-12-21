import { describe, it, expect } from 'vitest';
import { DailyFlow } from '../daily/flow.ts';
import { weekStory } from '../journey/insights.ts';
import { dailyPlan, introduction } from '../journey/plan.ts';
import { decodeMessage } from '../midi.ts';
import { counts } from '../store/weeks.ts';
import type { SessionRow } from '../store/types.ts';
import { SongFlow } from './flow.ts';
import { finale, score, repertoire, tempo } from './score.ts';
import {
  masteryPlan,
  passage,
  hesitation,
  indexOfStep,
  minimumBpm,
  reviewLabel,
  type Assignment,
  type Attempt,
  type Goal,
} from './mastery.ts';
import { feedback } from './outcome.ts';

const day = (n: number, h = 9) => new Date(2026, 11, n, h).getTime();
function row(n: number, work?: Attempt, h = 9): SessionRow {
  const ts = day(n, h);
  return {
    id: String(ts),
    startTs: ts,
    endTs: ts + 10000,
    mode: 'free',
    durationMin: 1,
    plannedBudgetMin: null,
    returnMode: 'normal',
    nodeIds: [],
    trackMinutes: {},
    reps: 0,
    correct: 0,
    rollingAccuracy: 0,
    song: { id: 'lantern-lake', completed: [], bpm: work?.bpm ?? tempo, work },
  };
}
function training(kind: Goal, phrase = 0, bpm = 60, preview = false) {
  const flow = new SongFlow(finale, bpm, preview);
  flow.train({ kind, phrase, bpm });
  return flow;
}
function input(flow: SongFlow, ts: number, pitch: number, down = true) {
  const event = decodeMessage([down ? 0x90 : 0x80, pitch, 100], ts, {
    portId: 'casio',
    seq: ts,
    now: () => ts,
  })!;
  flow.key({ pitch, ts, down, event });
}
function run(
  flow: SongFlow,
  options: {
    lateAt?: number;
    short?: boolean;
    help?: boolean;
    pauseAt?: number;
    extra?: boolean;
  } = {}
) {
  const timed = flow.ready && !flow.preview;
  if (flow.ready) flow.start(timed ? 5000 : undefined);
  if (options.help) {
    flow.reveal();
    flow.reveal();
  }
  const events: { ts: number; pitch: number; down: boolean }[] = [];
  if (options.extra)
    events.push(
      { pitch: 61, ts: 5400, down: true },
      { pitch: 61, ts: 5510, down: false }
    );
  for (const step of flow.steps) {
    const at = step.at - flow.steps[0]!.at;
    const ts =
      5000 +
      at * flow.beatMs +
      (options.lateAt === step.at ? 175 : 0) +
      (options.pauseAt !== undefined && step.at >= options.pauseAt ? 1500 : 0);
    for (const pitch of step.keys) {
      const bass = pitch === step.left;
      events.push(
        { ts, pitch, down: true },
        {
          ts: ts + (bass ? (options.short ? 0.7 : 2.8) : 0.6) * flow.beatMs,
          pitch,
          down: false,
        }
      );
    }
  }
  for (const e of events.sort((a, b) => a.ts - b.ts)) input(flow, e.ts, e.pitch, e.down);
  if (timed) flow.finishTimed();
  return flow.attempt!;
}

describe('one next step', () => {
  it('uses the actual last and first bars, including the repeated D at the last join', () => {
    for (const phrase of [1, 2, 3]) {
      const steps = passage({ kind: 'Connect', phrase, bpm: 54 });
      expect(steps[0]!.at).toBe(phrase * 6 - 3);
      expect(steps.reduce((n, s) => n + s.duration, 0)).toBe(6);
    }
    const steps = training('Connect', 3).steps;
    expect(steps.find((s) => s.at === 17)?.keys).toEqual([62]);
    expect(steps.find((s) => s.at === 18)?.keys).toEqual([55, 62]);
  });
  it('recognises a pause in a previous unscored take using the player’s tempo', () => {
    const f = new SongFlow(finale, 42, false);
    f.start();
    run(f, { pauseAt: 12 });
    const old = row(1);
    old.song!.performance = { take: f.performance!.take, timed: false };
    expect(hesitation(f.performance!.take, score())).toBe(10);
    expect(masteryPlan([old], day(2)).task).toMatchObject({
      kind: 'Connect',
      phrase: 2,
      reason: 'pause',
    });
    const plan = dailyPlan(undefined, [], [old], day(2));
    expect(plan.assignment?.phrase).toBe(2);
    expect(introduction(plan)).toContain('paused');
    expect(dailyPlan(undefined, [], [old], day(2), 3).assignment).toBeUndefined();
    expect(dailyPlan(undefined, [], [old], day(17)).assignment).toBeUndefined();
  });
  it('allows written longer notes and slower playing without a false pause', () => {
    const flow = new SongFlow(finale, 36, false);
    flow.start();
    run(flow);
    expect(hesitation(flow.performance!.take, score())).toBeUndefined();
    expect(run(training('Connect', 2), { pauseAt: 12 })).toMatchObject({
      passed: false,
      issue: 'pause',
    });
  });
  it('rebuilds the whole path after a reload, ignores unplayed steps and keeps the curriculum separate', () => {
    const history = [row(1)];
    const plan = () => masteryPlan(JSON.parse(JSON.stringify(history)), day(4));
    expect(plan().phase).toBe('Learn');
    history[0]!.song!.completed = Array.from({ length: finale }, (_, i) => i);
    for (const [kind, phrase] of [
      ['Connect', 1],
      ['Connect', 2],
      ['Connect', 3],
      ['Remember', 0],
      ['Remember', 1],
      ['Remember', 2],
      ['Remember', 3],
      ['Polish', 0],
      ['Perform', 0],
      ['Perform', 0],
    ] as const) {
      expect(plan().task).toMatchObject({ kind, phrase });
      const attempt = run(training(kind, phrase));
      expect(attempt.passed).toBe(true);
      history.push(row(2, attempt, history.length));
    }
    expect(plan().phase).toBe('Retain');
    expect(history.every((r) => counts(r) && r.reps === 0)).toBe(true);
    expect(repertoire(history).takes).toHaveLength(2);
    expect(plan().passes).toBe(2);
  });
  it('a quiet or interrupted take cannot establish independent recall', () => {
    const flow = training('Perform');
    flow.start(5000);
    flow.finishTimed();
    expect(flow.result).toBe('incomplete');
    expect(flow.attempt?.performance).toBeUndefined();
    expect(flow.attempt?.passed).toBe(false);
    flow.train({ kind: 'Perform', bpm: 60, phrase: 0 });
    flow.start(5000);
    input(flow, 5000, 48);
    flow.pause();
    flow.resume();
    expect(flow.ready).toBe(true);
    expect(flow.attempt).toBeUndefined();
    expect(flow.clock).toBeUndefined();
  });
});

describe('musical feedback', () => {
  it('leaves the score hidden on a miss and remembers every reveal and listen', () => {
    const flow = training('Remember', 2);
    expect(flow.hidden).toBe(true);
    input(flow, 1000, 61);
    input(flow, 1200, 61, false);
    expect(flow.guides).toBe(false);
    expect(flow.hidden).toBe(true);
    expect(run(flow).passed).toBe(false);
    const heard = training('Remember', 2);
    heard.heard();
    expect(run(heard)).toMatchObject({ helped: true, passed: false, issue: 'help' });
    expect(run(training('Remember', 2), { help: true }).passed).toBe(false);
    expect(run(training('Remember', 2)).passed).toBe(true);
  });
  it('checks bass releases and reports the bar using the original score clock', () => {
    const task = training('Polish', 2);
    const short = run(task, { short: true });
    expect(short).toMatchObject({
      passed: false,
      issue: 'short',
      trouble: 10,
      onTime: 6,
    });
    expect(feedback(short, false)).toContain('C3');
    const late = run(training('Polish', 2), { lateAt: 16 });
    expect(late.issue).toBe('late');
    expect(late.trouble).toBe(indexOfStep(score().find((s) => s.at === 16)!));
    expect(feedback(late, false)).toContain('bar 6');
    expect(run(training('Polish', 2)).passed).toBe(true);
  });
  it('requires a timed, independent take at the target pace and flags extra notes', () => {
    const guided = run(training('Perform'), { help: true });
    expect(guided).toMatchObject({ passed: false, issue: 'help' });
    expect(guided.performance?.fromMemory).toBe(false);
    expect(run(training('Perform', 0, minimumBpm - 1)).issue).toBe('slow');
    expect(run(training('Perform', 0, minimumBpm)).passed).toBe(true);
    expect(run(training('Perform'), { extra: true }).passed).toBe(false);
    const preview = run(training('Perform', 0, 60, true));
    expect(preview.performance).toBeUndefined();
    expect(masteryPlan([row(2, guided)], day(3)).passes).toBe(0);
  });
  it('remembers which phrase was revealed even if the player hid the score again', () => {
    const flow = training('Perform');
    flow.reveal(score()[12]);
    flow.reveal(score()[12]);
    const work = run(flow);
    expect(work.passed).toBe(false);
    expect(masteryPlan([row(1, work)], day(2)).task).toMatchObject({
      kind: 'Remember',
      phrase: 2,
    });
  });
  it('routes a late phrase boundary to the exact join for repair', () => {
    const late = run(training('Perform'), { lateAt: 12 });
    expect(masteryPlan([row(2, late)], day(3)).task).toMatchObject({
      kind: 'Connect',
      phrase: 2,
    });
    expect(
      masteryPlan([row(2, run(training('Perform'), { lateAt: 13 }))], day(3)).task
    ).toMatchObject({ kind: 'Polish', phrase: 2 });
  });
});

describe('spaced reminders within the app', () => {
  const pass = run(training('Perform'));
  const review = run(training('Retain'));
  const wins = [row(11, pass), row(12, pass, 23)];
  it('uses local calendar dates, and early practice never pushes out a review', () => {
    const state = masteryPlan(wins, day(12, 23));
    expect(state.due).toBe(day(13, 0));
    expect(reviewLabel(state.due!, day(12, 23))).toBe('Revisit tomorrow');
    expect(state.resting).toBe(true);
    expect(dailyPlan(undefined, [], wins, day(12, 23)).assignment).toBeUndefined();
    expect(dailyPlan(undefined, [], wins, day(13)).assignment?.kind).toBe('Retain');
    const later = [...wins, row(13, review), row(13, review, 15), row(15, review)];
    expect(masteryPlan(later, day(15)).due).toBe(day(16, 0));
    expect(masteryPlan([...later, row(16, review)], day(16)).due).toBe(day(23, 0));
  });
  it('offers a small repair and a next-day review after a difficult return', () => {
    const history = [
      ...wins,
      row(13, review),
      row(16, run(training('Retain'), { help: true })),
    ];
    const plan = masteryPlan(history, day(16));
    expect(plan.phase).toBe('Remember');
    expect(plan.due).toBe(day(17, 0));
    const repaired = masteryPlan(
      [...history, row(16, run(training('Remember')), 12)],
      day(16, 13)
    );
    expect(repaired.phase).toBe('Retain');
    expect(repaired.resting).toBe(true);
  });
  it('includes the exercise inside the daily warm-up and counts it only once', () => {
    const task: Assignment = { kind: 'Retain', bpm: 60, phrase: 0 };
    const daily = new DailyFlow(10, 'keys', true, false, false, undefined, task);
    daily.begin(100);
    daily.tick(6000);
    expect(daily.elapsed).toBe(0);
    daily.recordSong(review, 24000);
    daily.recordSong(review, 24000);
    daily.continueDaily(30000);
    daily.tick(30400);
    expect(daily.phrases).toBe(1);
    expect(daily.elapsed).toBe(24400);
    expect(daily.stage).toBe(0);
    const session = {
      ...row(13),
      song: undefined,
      daily: {
        mastery: review,
        focus: 'Keys',
        phrases: 1,
        activeMs: 24000,
        takeaway: '',
        next: '',
      },
    };
    expect(repertoire([session]).takes).toHaveLength(1);
    expect(weekStory([], [...wins, session], day(13, 12)).headline).toContain(
      'from memory'
    );
    expect(
      dailyPlan(undefined, [], [...wins, session], day(13, 12)).assignment
    ).toBeUndefined();
    expect(masteryPlan([...wins, session], day(13, 12)).due).toBe(day(16, 0));
  });
});
