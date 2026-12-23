import { describe, it, expect } from 'vitest';
import { DEFAULT_SETTINGS as calibration, type RepRow } from '../store/types.ts';
import { decodeMessage } from '../midi.ts';
import { placement } from '../curriculum/progress.ts';
import { itemsForNode } from '../drills/registry.ts';
import { question, checkGroup, checkTimed, timedSpec, previewShape } from './check.ts';
import {
  answer,
  freshRun,
  fingerprint,
  goals,
  lessonFor,
  nextProbe,
  practicePlan,
  startNew,
  type FirstRun,
  type Probe,
  type Finding,
} from './profile.ts';

const check: FirstRun = { ...freshRun(), stage: 'check' };
function walk(run: FirstRun, responses: Finding[]) {
  return responses.reduce((r, f) => answer(r, f, 500), run);
}

describe('First session paths', () => {
  it('offers a smaller step and avoids advanced harmony after two misses', () => {
    const second = answer(check, 'Exploring', 1);
    expect(nextProbe(second)).toEqual({ skill: 'keys', difficulty: 'gentle' });
    const third = answer(second, 'Exploring', 2);
    expect(nextProbe(third)?.skill).toBe('rhythm');
    expect(nextProbe(answer(third, 'Exploring', 3))).toEqual({
      skill: 'rhythm',
      difficulty: 'gentle',
    });
    expect(lessonFor(third)).toBe('keys');
    expect(practicePlan(third)[1]?.skill).toBe('keys');
    expect(answer(second, 'Skipped', 2).answers.keys).toBe('Exploring');
    expect(answer(second, 'Fluent', 2).answers.keys).toBe('Developing');
  });
  it('teaches a new player before testing them', () => {
    for (const preview of [true, false]) {
      const run = startNew({ ...freshRun(['ear', 'theory']), preview }, 5);
      expect(run.stage).toBe('lesson');
      expect(lessonFor(run)).toBe('keys');
      expect(placement(run)).toBe(0);
    }
  });
  it('adapts to interest, without letting free play count as a grade', () => {
    const musical: FirstRun = {
      ...check,
      observation: {
        low: 48,
        high: 76,
        shapes: ['C', 'D'],
        changes: 2,
        bothRegisters: true,
      },
    };
    const next = answer(musical, 'Strong', 1);
    expect(nextProbe(next)).toEqual({ skill: 'chords', difficulty: 'stretch' });
    expect(fingerprint(next)).toEqual({ keys: 'Strong' });
    expect(nextProbe({ ...next, goals: ['ear'] })?.skill).toBe('ear');
    expect(nextProbe({ ...next, goals: ['technique'] })?.skill).toBe('rhythm');
    expect(nextProbe(answer(next, 'Fluent', 2))).toEqual({
      skill: 'inversions',
      difficulty: 'stretch',
    });
  });
  it('lets a fluent learner reach a three-chord progression', () => {
    const before = walk(check, Array(6).fill('Fluent'));
    expect(nextProbe(before)).toEqual({ skill: 'changes', difficulty: 'stretch' });
    const end = answer(before, 'Developing', 500);
    expect(end.stage).toBe('profile');
    expect(lessonFor(end)).toBe('changes');
    expect(end.measuredAt).toBe(500);
  });
  it('ends for any consistent response and never assigns a skipped or previewed skill', () => {
    for (const finding of [
      'Skipped',
      'Exploring',
      'Strong',
      'Fluent',
      'Developing',
    ] as const) {
      const run = walk(check, Array(11).fill(finding));
      expect(run.stage).toBe('profile');
      expect(nextProbe(run)).toBeNull();
      if (finding === 'Skipped') expect(fingerprint(run)).toEqual({});
      expect(fingerprint({ ...run, preview: true })).toEqual({});
    }
  });
  it('preserves the decision after saving and restoring a partial run', () => {
    const mid = walk({ ...check, goals: ['ear'] }, ['Strong', 'Exploring']);
    const restored = JSON.parse(JSON.stringify(mid)) as FirstRun;
    expect(nextProbe(restored)).toEqual({ skill: 'ear', difficulty: 'gentle' });
    expect(answer(restored, 'Fluent', 500)).toEqual(answer(mid, 'Fluent', 500));
  });
  it('picks real, distinct drills for every goal and a focused lesson', () => {
    for (const goal of goals) {
      const plan = practicePlan(freshRun([goal.id]));
      expect(plan.map((b) => b.minutes)).toEqual([3, 4, 3]);
      expect(new Set(plan.map((b) => b.nodeId)).size).toBe(3);
      for (const block of plan)
        expect(itemsForNode(block.nodeId).length).toBeGreaterThan(0);
    }
    expect(practicePlan(freshRun(['ear']))[1]?.skill).toBe('ear');
    expect(lessonFor(freshRun(['technique']))).toBe('touch');
    expect(
      lessonFor({ ...check, answers: { keys: 'Strong', chords: 'Exploring' } })
    ).toBe('chords');
    expect(
      practicePlan({ ...check, goals: ['theory'], answers: { chords: 'Strong' } })[1]
        ?.skill
    ).toBe('inversions');
  });
  it('updates from later practice, separating root triads from inversions', () => {
    const run: FirstRun = {
      ...check,
      measuredAt: 500,
      answers: { chords: 'Exploring', inversions: 'Skipped' },
    };
    const rep: RepRow = {
      id: 'id',
      ts: 600,
      itemId: 'chord',
      sessionId: 's',
      drillId: 'inversion-trainer',
      nodeIds: ['kt-triads-root', 'kt-inv-maj-triads'],
      rating: 'easy',
      correct: true,
      latencyMs: 600,
      timingStats: null,
    };
    expect(fingerprint(run, [rep, rep, { ...rep, ts: 400 }])).toEqual({
      chords: 'Exploring',
    });
    expect(fingerprint(run, [rep, rep, rep])).toEqual({ chords: 'Strong' });
    expect(fingerprint(run, Array(5).fill(rep))).toEqual({ chords: 'Fluent' });
  });
});

const send = (pitch: number, ts: number, on = true) =>
  decodeMessage(on ? [144, pitch, 100] : [128, pitch, 64], ts, {
    portId: 'CTK-2400',
    seq: ts,
    now: () => ts,
  })!;
describe('MIDI diagnostic excerpts', () => {
  it('uses calibrated latency, excluding setup and playback, with octave equivalence for recall', () => {
    const probe: Probe = { skill: 'keys', difficulty: 'standard' };
    const target = question(probe).targets[0]!;
    const events = [send(60, 1000), send(54, 5100)];
    expect(checkGroup(probe, target, events, 5000, calibration).level).toBe('Fluent');
    expect(checkGroup(probe, target, events, 3500, calibration).level).toBe('Strong');
    expect(checkGroup(probe, target, events, 1500, calibration).level).toBe('Developing');
    expect(
      checkGroup(probe, target, events, 5000, {
        ...calibration,
        latencyBandsMs: { automaticMs: 50, knownMs: 150 },
      }).level
    ).toBe('Strong');
  });
  it('requires the correct bass on MIDI and in the preview', () => {
    const p: Probe = { skill: 'inversions', difficulty: 'standard' };
    const target = question(p).targets[0]!;
    for (const [notes, matched] of [
      [[60, 64, 67], false],
      [[52, 55, 60], true],
      [[64, 67, 72], true],
    ] as const) {
      const events = notes.map((n, i) => send(n, 300 + i * 20));
      expect(checkGroup(p, target, events, 100, calibration)).toMatchObject({
        matched,
        bass: !matched,
      });
      expect(previewShape(p, target, [...notes])).toMatchObject({
        matched,
        bass: !matched,
      });
    }
    expect(previewShape({ ...p, skill: 'changes' }, target, [60, 64, 67]).matched).toBe(
      true
    );
  });
  it('matches both notes of an echo, including the octave', () => {
    const probe: Probe = { skill: 'ear', difficulty: 'standard' };
    const [one, two] = question(probe).targets;
    expect(checkGroup(probe, one!, [send(60, 4000)], 3700, calibration).matched).toBe(
      true
    );
    expect(checkGroup(probe, two!, [send(55, 4300)], 4000, calibration).matched).toBe(
      false
    );
    expect(checkGroup(probe, two!, [send(67, 4300)], 4000, calibration).matched).toBe(
      true
    );
  });
  it('waits through the last click, excludes count-in and keeps silence unmeasured', () => {
    const p: Probe = { skill: 'rhythm', difficulty: 'standard' };
    const q = question(p);
    const spec = timedSpec(p, q, 4000, calibration);
    const events = [3250, 4000, 4750, 5500, 6250].map((t) => send(60, t));
    expect(checkTimed(events, spec, q, 6250)).toBeNull();
    expect(checkTimed(events, spec, q, 7000)?.level).toBe('Strong');
    expect(checkTimed(events.slice(0, 1), spec, q, 7000)?.level).toBeNull();
    expect(checkTimed(events.slice(0, 3), spec, q, 7000)?.level).toBe('Exploring');
  });
  it('measures release overlap from actual note-offs for five connected notes', () => {
    const p: Probe = { skill: 'touch', difficulty: 'standard' };
    const q = question(p);
    const spec = timedSpec(p, q, 4000, calibration);
    function line(overlap: number) {
      return q.targets
        .flatMap(([pitch], i) => {
          const beat = 60000 / q.bpm!;
          const t = 4000 + i * beat;
          return [send(pitch!, t), send(pitch!, t + beat + overlap, false)];
        })
        .sort((a, b) => a.ts - b.ts);
    }
    expect(checkTimed(line(30), spec, q, 9000)?.level).toBe('Strong');
    expect(checkTimed(line(-150), spec, q, 9000)?.level).toBe('Exploring');
  });
});
