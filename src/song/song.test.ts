import { describe, it, expect, vi } from 'vitest';
import { decodeMessage } from '../midi.ts';
import { freshRun } from '../first/profile.ts';
import { store } from '../store/store.ts';
import { stores } from '../store/db.ts';
import { counts } from '../store/weeks.ts';
import { dailyPlan, introduction } from '../journey/plan.ts';
import { DailyFlow } from '../daily/flow.ts';
import { weekStory } from '../journey/insights.ts';
import {
  score,
  tempo,
  beats,
  clip,
  finale,
  bindings,
  recommendation,
  repertoire,
  type SongVisit,
} from './score.ts';
import { SongFlow, changeAt } from './flow.ts';

function press(flow: SongFlow, pitch: number, ts: number, down = true) {
  const event = decodeMessage([down ? 0x90 : 0x80, pitch, 100], ts, {
    portId: 'test',
    seq: ts,
    now: () => ts,
  })!;
  flow.key({ pitch, ts, down, event });
}
function tap(flow: SongFlow, pitch: number, ts = 1000) {
  press(flow, pitch, ts);
  press(flow, pitch, ts + 50, false);
}
function play(flow: SongFlow, start = 1000) {
  for (const step of flow.steps) {
    const ts = start + step.at * flow.beatMs;
    step.keys.forEach((p) => press(flow, p, ts));
    step.keys.forEach((p) => press(flow, p, ts + 400, false));
  }
}

describe('Lantern Lake arrangement', () => {
  it('uses exactly the keys and rhythm from both hand lessons in the performance', () => {
    expect(score()).toHaveLength(20);
    expect(beats).toBe(24);
    const full = clip(score(), tempo);
    expect(full).toHaveLength(28);
    for (let stage = 0; stage < finale; stage += 3) {
      const right = score(stage);
      const left = score(stage + 1);
      const both = score(stage + 2);
      expect(left.map((s) => s.at)).toEqual([0, 3]);
      expect(both.map((s) => s.right)).toEqual(right.map((s) => s.right));
      expect(both.flatMap((s) => (s.left ? [s.left] : []))).toEqual(
        left.map((s) => s.left)
      );
      expect(both.reduce((sum, s) => sum + s.duration, 0)).toBe(6);
      expect(both.map((s) => ({ ...s, at: s.at + stage * 2 }))).toEqual(
        score().filter((s) => Math.floor(s.at / 6) === stage / 3)
      );
    }
    expect(full.every((n) => bindings[n.pitch] && n.duration > 0)).toBe(true);
    expect(full[0]!.duration).toBeGreaterThan(full[1]!.duration);
    expect(clip(changeAt(score(), 8), 60)[0]!.at).toBe(0);
  });
  it('uses measured strengths to select a starting pace and ignores a preview', () => {
    const run = freshRun();
    run.answers = { keys: 'Developing', rhythm: 'Fluent' };
    expect(recommendation(run, []).bpm).toBe(42);
    run.answers.keys = 'Strong';
    expect(recommendation(run, []).bpm).toBe(tempo);
    expect(recommendation({ ...run, preview: true }, [])).toEqual(
      recommendation(undefined, [])
    );
  });
});

describe('guided lesson', () => {
  it('progresses through twelve separate parts and waits before the performance', () => {
    const lesson = new SongFlow(0, 54, false);
    for (let stage = 0; stage < finale; stage++) {
      expect(lesson.stage).toBe(stage);
      expect(lesson.guides).toBe(stage % 3 !== 2);
      play(lesson);
      expect(lesson.result).toBe('part');
      lesson.next();
    }
    expect(lesson.bpm).toBe(tempo);
    expect(lesson.ready).toBe(true);
    tap(lesson, 48);
    expect(lesson.hand.cursor).toBe(0);
    lesson.start();
    play(lesson);
    expect(lesson.result).toBe('performance');
    expect(lesson.performance?.take).toMatchObject({ assisted: false, corrections: 0 });
    expect(lesson.performance?.take.notes.at(-1)!.duration).toBeCloseTo(0.4);
  });
  it('rehearses the exact missed change and replays the lesson without claiming a pass', () => {
    const flow = new SongFlow(0, 54, true);
    tap(flow, 64);
    tap(flow, 67);
    tap(flow, 64);
    tap(flow, 60);
    expect(flow.wrong).toBe(60);
    tap(flow, 67);
    expect(flow.isolated).toBe(true);
    expect(flow.steps.map((s) => s.keys)).toEqual([[64], [65]]);
    expect(flow.bpm).toBe(48);
    tap(flow, 64);
    tap(flow, 65);
    expect(flow.result).toBe('change');
    flow.next();
    expect(flow.steps).toEqual(score(0));
    expect(flow.result).toBeUndefined();
    expect(flow.hand.cursor).toBe(0);
  });
  it('requires the two keys together on MIDI and accepts sequential taps on screen', () => {
    for (const preview of [true, false]) {
      const flow = new SongFlow(2, 54, preview);
      tap(flow, 48);
      tap(flow, 64);
      expect(flow.hand.cursor).toBe(preview ? 1 : 0);
      if (!preview) {
        press(flow, 48, 2000);
        press(flow, 64, 2010);
        expect(flow.hand.cursor).toBe(1);
        press(flow, 64, 2100, false);
        tap(flow, 67, 3000);
        expect(flow.hand.cursor).toBe(2);
      }
    }
  });
  it('keeps the click running through the whole last bass note', () => {
    const flow = new SongFlow(1, 60, true);
    flow.beginPulse(4000, 6);
    tap(flow, 48, 4000);
    tap(flow, 53, 7000);
    expect(flow.result).toBe('part');
    expect(flow.clock).toMatchObject({ kind: 'pulse', end: 10000 });
  });
  it('requires a new D after the repeated D across phrases 3 and 4', () => {
    const flow = new SongFlow(finale, 60, false);
    flow.start();
    for (const step of score().filter((s) => s.at < 18)) {
      step.keys.forEach((p) => press(flow, p, 1000 + step.at * 1000));
      if (step.at !== 17)
        step.keys.forEach((p) => press(flow, p, 1500 + step.at * 1000, false));
    }
    press(flow, 55, 19000);
    expect(flow.target!.at).toBe(18);
    press(flow, 62, 19004, false);
    press(flow, 62, 19020);
    expect(flow.target!.at).toBe(19);
  });
  it('discards count-in and listening inputs, preserves a paused phrase, and cancels a take on interruption', () => {
    const flow = new SongFlow(0, 60, false);
    flow.setClock({ kind: 'demo', start: 0, end: 5000 });
    tap(flow, 64);
    expect(flow.hand.cursor).toBe(0);
    flow.beginPulse(5000, 6);
    tap(flow, 64, 4500);
    expect(flow.hand.cursor).toBe(0);
    tap(flow, 64, 5001);
    flow.pause();
    tap(flow, 67, 6000);
    expect(flow.hand.cursor).toBe(1);
    flow.resume();
    tap(flow, 67, 7000);
    expect(flow.hand.cursor).toBe(2);
    flow.start(10000);
    flow.pause();
    expect(flow.ready).toBe(true);
    expect(flow.clock).toBeUndefined();
    expect(flow.performance).toBeUndefined();
  });
  it('runs the full on-screen song with corrections, then returns from targeted practice to the finale', () => {
    const flow = new SongFlow(finale, 60, true);
    flow.start(5000);
    expect(flow.clock).toBeUndefined();
    const all = score();
    for (const [i, step] of all.entries()) {
      if (i === 9) tap(flow, 53, step.at * 1000 + 100);
      step.keys.forEach((p, k) => tap(flow, p, step.at * 1000 + 200 + k * 100));
      expect(flow.isolated).toBe(false);
    }
    expect(flow.performance?.trouble).toBe(9);
    expect(flow.performance?.take.notes).toHaveLength(29);
    flow.isolate(9);
    expect(flow.steps).toEqual(all.slice(8, 10));
    play(flow);
    flow.next();
    expect(flow.ready).toBe(true);
  });
});

describe('timed performances', () => {
  it('grades without stopping on an error and stores the actual pitches and releases', () => {
    const flow = new SongFlow(finale, 60, false);
    flow.start(4000);
    tap(flow, 60, 2000);
    for (const step of score()) {
      const ts = 4000 + step.at * 1000;
      const pitches = step.at === 7 ? [60] : step.keys;
      pitches.forEach((p) => press(flow, p, ts));
      pitches.forEach((p) => press(flow, p, ts + 410, false));
    }
    expect(flow.result).toBeUndefined();
    flow.finishTimed();
    expect(flow.result).toBe('performance');
    expect(flow.performance?.onTime).toBe(19);
    expect(flow.performance?.take.notes).toHaveLength(28);
    expect(flow.performance?.take.notes.find((n) => n.at === 7)?.pitch).toBe(60);
    expect(flow.performance?.take.notes[0]!.duration).toBeCloseTo(0.41);
    expect(score()[flow.performance!.trouble!]!.at).toBe(7);
  });
  it('keeps silent runs, fragments, and attacks outside the grid out of the repertoire', () => {
    const flow = new SongFlow(finale, 60, false);
    flow.start(4000);
    tap(flow, 60, 29500);
    flow.finishTimed();
    expect(flow.result).toBe('incomplete');
    expect(flow.performance?.take.notes).toHaveLength(0);
    flow.start(4000);
    for (const step of score().filter((s) => s.at >= 6)) {
      step.keys.forEach((p) => press(flow, p, 4000 + step.at * 1000));
    }
    flow.finishTimed();
    expect(flow.result).toBe('incomplete');
    expect(flow.performance!.onTime).toBeGreaterThan(10);
  });
});

describe('repertoire and practice history', () => {
  it('upserts MIDI checkpoints, resumes the first unfinished part, and recalls a melody once', async () => {
    const saved = vi
      .spyOn(stores.sessionLog, 'setItem')
      .mockImplementation(async (_key, value) => value);
    const ts = new Date(2026, 11, 11, 18).getTime();
    const song: SongVisit = { id: 'lantern-lake', bpm: 48, completed: [0] };
    const id = await store.saveSong(song, ts, 3000);
    expect(repertoire(store.sessions).resume).toBe(1);
    await store.saveSong({ ...song, completed: [0, 1, 2, 3, 5] }, ts, 18000, id);
    expect(store.sessions).toHaveLength(1);
    expect(repertoire(store.sessions).resume).toBe(4);
    expect(counts(store.sessions[0]!)).toBe(true);
    expect(store.sessions[0]?.durationMin).toBeCloseTo(0.3);
    expect(store.current).toBeNull();
    expect(store.itemState.size).toBe(0);
    const plan = dailyPlan(undefined, [], store.sessions, ts + 100000);
    expect(plan.recall?.cues.map((c) => c.label)).toEqual(['D4', 'F4', 'E4']);
    expect(introduction(plan)).toContain('Lantern Lake');
    const daily = new DailyFlow(3, plan.focus, true, false, false, plan.recall);
    daily.begin(0);
    [62, 65, 64].forEach((pitch, i) => {
      daily.key({ pitch, down: true, ts: i * 200 + 100 });
      daily.key({ pitch, down: false, ts: i * 200 + 230 });
    });
    const next = {
      ...store.sessions[0]!,
      startTs: ts + 110000,
      id: 'next',
      song: undefined,
      daily: {
        focus: 'Keys',
        phrases: 1,
        activeMs: 10000,
        takeaway: '',
        next: '',
        recall: daily.recalled,
      },
    };
    const history = [...store.sessions, next];
    expect(weekStory([], history, ts + 120000).detail).toContain('Lantern Lake');
    expect(dailyPlan(undefined, [], history, ts + 120000).recall).toBeUndefined();
    const flow = new SongFlow(finale, 54, false);
    flow.start();
    play(flow);
    await store.saveSong({ ...song, performance: flow.performance }, ts, 45000, id);
    await store.saveSong({ ...song, performance: flow.performance }, ts + 50000, 25000);
    expect(repertoire(store.sessions).takes).toHaveLength(2);
    const closing = {
      ...song,
      performance: { ...flow.performance!, trouble: score().length - 1 },
    };
    const practice = dailyPlan(
      undefined,
      [],
      [{ ...store.sessions[0]!, song: closing }],
      ts + 100000
    );
    expect(practice.recall?.cues.map((c) => c.label)).toEqual(['E4', 'D4', 'C4']);
    expect(saved).toHaveBeenCalledTimes(4);
    saved.mockRestore();
  });
});
