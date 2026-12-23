import { it, expect } from 'vitest';
import { Note } from 'tonal';
import { firstBar, material, entry } from '../portfolio/model.ts';
import { coach, changeSince } from '../portfolio/coach.ts';
import { performanceOf, type Selection, type Performance } from '../portfolio/capture.ts';
import { decodeMessage } from '../midi.ts';
import { DEFAULT_SETTINGS, type Settings, type SessionRow } from '../store/types.ts';
import { freshRun } from '../first/profile.ts';
import { coachedPlan } from '../daily/coach.ts';
import { dayStart, daysBetween, DAY_MS } from '../store/weeks.ts';
import { gradeSequence } from '../grade/sequence.ts';
import { timedScore } from '../song/course/music.ts';
import {
  dailyRehearsal,
  diagnosis,
  fingers,
  getSelection,
  history,
  landing,
  makeLoop,
  memorySchedule,
  nextSpeed,
  scores,
  suggestedDigits,
  trainingUrl,
  type History,
} from './plan.ts';
import {
  analyse,
  compareSound,
  articulation,
  pedalTrace,
  summary,
  voice,
} from './sound.ts';

const s: Selection = { ...firstBar('fur-elise'), to: 2 };
const m = material(s, 60);
const now = new Date(2026, 5, 1, 12).getTime();
const settings: Settings = {
  ...DEFAULT_SETTINGS,
  firstRunAt: now - 10 * DAY_MS,
  firstSession: { profile: { ...freshRun(), answers: { keys: 'Strong' } } },
};
const req = { selection: s, kind: 'repair', bar: 1 } as const;
const turn: History = {
  ...req,
  kind: 'memory',
  start: 0,
  target: 0,
  length: m.steps.length,
  ts: now,
  assisted: false,
  clean: true,
  timed: false,
  tempo: 60,
};
function perf(ago: number): Performance {
  return performanceOf(
    s,
    {
      notes: [
        { at: 0, pitch: 76, duration: 0.45 },
        { at: 0.5, pitch: 75, duration: 0.6 },
        { at: 1, pitch: 76, duration: 0.5 },
      ],
      spanMs: 1000,
      assisted: false,
      corrections: 1,
    },
    {
      changes: m.steps.length,
      bars: [1, 1, 1],
      onTime: m.steps.length - 1,
      faults: [
        {
          bar: 2,
          step: 1,
          kind: 'late',
          expected: m.steps.find((t) => t.bar === 2)!.keys,
        },
      ],
    },
    60,
    'midi',
    now - ago * DAY_MS
  );
}
function row(performance?: Performance, log?: History): SessionRow {
  const ts = performance?.ts ?? log!.ts;
  return {
    id: String(ts),
    startTs: ts - 2000,
    endTs: ts,
    durationMin: 0.03,
    plannedBudgetMin: null,
    mode: 'free',
    returnMode: 'normal',
    nodeIds: [],
    trackMinutes: {},
    correct: 0,
    reps: 0,
    rollingAccuracy: 0,
    studies: [
      {
        key: 'test',
        ts,
        ms: 2000,
        mode: 'independent',
        result: 'practice',
        performance,
        rehearsal: log,
      },
    ],
  };
}
it('round trips passage, hand and score, and clamps links to the actual edition', () => {
  const sel = { ...s, from: 100, to: 101, compact: false, part: 'together' } as const;
  expect(
    getSelection(new URLSearchParams(trainingUrl(sel, 'memory').split('?')[1]), s)
  ).toEqual(sel);
  expect(
    getSelection(new URLSearchParams('piece=fur-elise&edition=easy&from=999&to=1'), s)
  ).toMatchObject({ full: false, from: 8, to: 8 });
  expect(getSelection(new URLSearchParams('piece=none'), s)).toEqual(s);
});
it('focuses the slip and clips the score around its approach across a bar line', () => {
  const d = diagnosis([perf(1), perf(2)], s)!;
  const loop = makeLoop(m, req, d, []);
  expect(d).toMatchObject({ count: 1, plateau: false });
  expect(loop.steps).toHaveLength(5);
  expect(loop.steps[2]).toMatchObject({ bar: 2, keys: d.fault!.expected });
  expect(loop.steps[1]?.bar).toBe(1);
  expect(loop.speed).toBe(48);
  expect(loop.clip[0]!.at).toBe(0);
  expect(loop.steps[0]!.at).toBe(0);
  expect(
    loop.clip.every((n) => n.duration > 0 && n.at + n.duration <= loop.beats + 1e-6)
  ).toBe(true);
});
it('shrinks only a persistent pattern across days under matching conditions', () => {
  const d = diagnosis([perf(1), perf(2), perf(3)], s);
  expect(d?.plateau).toBe(true);
  const loop = makeLoop(m, req, d, []);
  expect(loop.compressed).toBe(true);
  expect(loop.steps.map((t) => t.bar)).toEqual([1, 2]);
  expect(loop.speed).toBe(39);
  expect(diagnosis([perf(0.01), perf(0.02), perf(0.03)], s)?.plateau).toBe(false);
  expect(diagnosis([perf(1), perf(2), { ...perf(3), bpm: 80 }], s)?.plateau).toBe(false);
  expect(
    diagnosis([perf(1), perf(2), { ...perf(3), recital: 'audience' }], s)?.plateau
  ).toBe(false);
  const worse = perf(3);
  worse.trace.faults.push(worse.trace.faults[0]!);
  expect(diagnosis([perf(1), perf(2), worse], s)?.plateau).toBe(false);
  expect(diagnosis([perf(1)], s, 'screen-missing')).toBeUndefined();
});
it('uses the shared MIDI grader on a rebased play-through and raises the beat after two clean turns', () => {
  const loop = makeLoop(m, req, diagnosis([perf(1)], s), []);
  const events = loop.steps.flatMap((t) =>
    t.keys.map((p) =>
      decodeMessage([144, p, 100], 2000 + t.at * 1000, {
        portId: 'one',
        seq: Math.round(t.at * 1000) + p,
        now: () => 1,
      })!
    )
  );
  const grade = gradeSequence(events, timedScore(s.song, loop, 60, 2000, 60));
  expect(grade.correct).toBe(true);
  expect(grade.perEvent.every((g) => g.status === 'on-time')).toBe(true);
  const log = { ...turn, kind: 'repair' as const, timed: true };
  expect(nextSpeed(60, true, [], 90)).toBe(60);
  expect(nextSpeed(60, true, [log], 90)).toBe(64);
  expect(nextSpeed(60, true, [log], 61)).toBe(61);
  expect(nextSpeed(60, true, [{ ...log, timed: false }], 90)).toBe(60);
  expect(nextSpeed(60, false, [log], 90)).toBe(53);
  expect(nextSpeed(24, false, [], 90)).toBe(24);
});
it('offers plausible fingering only for compact shapes and preserves the opening turn', () => {
  const loop = makeLoop(m, req, undefined, []);
  expect(suggestedDigits(loop, s, 'right')?.flat()).toEqual([5, 4, 5, 4, 5]);
  const chord = { ...m.steps[0]!, left: [48, 52, 55] };
  const digits = fingers([chord], 'left')![0]!;
  expect(digits[0]).toBeGreaterThan(digits[1]!);
  expect(digits[1]).toBeGreaterThan(digits[2]!);
  expect(fingers([{ ...chord, left: [45, 60] }], 'left')).toBeUndefined();
});
it('keeps recall and shuffled landings separate from a repair target', () => {
  const d = diagnosis([perf(1)], s);
  expect(makeLoop(m, { ...req, kind: 'memory' }, d, []).steps).toHaveLength(
    m.steps.length
  );
  const bar = landing(m.steps, 1, 0.1);
  expect(bar).toBe(2);
  const restart = makeLoop(m, { ...req, kind: 'recover', bar }, d, []);
  expect(restart.steps[0]!.bar).toBe(2);
  expect(restart.steps.length).toBeLessThanOrEqual(4);
  expect(landing(restart.steps, 2, 0.9)).toBe(2);
});
it('schedules independent recall by local day, resetting for hints or misses', () => {
  const logs = [turn, { ...turn, ts: now - 1 }, { ...turn, ts: now - DAY_MS }];
  const review = memorySchedule(logs)[0]!;
  expect(review.days).toBe(2);
  expect(daysBetween(now, review.due)).toBe(3);
  for (const change of [{ assisted: true }, { clean: false }]) {
    const reset = memorySchedule([{ ...turn, ts: now + 2, ...change }, ...logs])[0]!;
    expect(reset.days).toBe(0);
    expect(reset.due).toBe(dayStart(now + DAY_MS));
  }
  expect(
    memorySchedule([...logs, { ...turn, selection: { ...s, part: 'left' } }])
  ).toHaveLength(2);
  expect(history([row(undefined, { ...turn, ts: now + 10 })], now)).toEqual([]);
});
it('puts recurring trouble or a due recall in the daily focus, respecting overrides and short sessions', () => {
  const rows = [row(perf(2)), row(perf(1))];
  expect(dailyRehearsal(settings, rows, now)).toMatchObject({
    kind: 'repair',
    bar: 2,
    step: 1,
  });
  // A tune and a repair take turns, so neither crowds the other out.
  expect(coachedPlan(settings, [], rows, now).tune).toBeDefined();
  const led = row(perf(0));
  led.studies = [];
  led.daily = {
    focus: '',
    phrases: 1,
    activeMs: 0,
    takeaway: '',
    next: '',
    coach: {
      tune: { id: 'mary', title: '', reason: '', review: false },
      outcome: 'practice',
      attempts: 1,
    },
  };
  expect(coachedPlan(settings, [], [...rows, led], now).rehearsal).toMatchObject({
    kind: 'repair',
    bar: 2,
  });
  expect(
    coachedPlan(settings, [], [...rows, led], now, 10, 'ear').rehearsal
  ).toBeUndefined();
  expect(coachedPlan(settings, [], rows, now, 3).rehearsal).toBeUndefined();
  expect(
    dailyRehearsal({ ...settings, songGoal: 'first-snow' }, rows, now)
  ).toBeUndefined();
  const due = [row(undefined, { ...turn, ts: now - 2 * DAY_MS })];
  expect(coachedPlan(settings, [], [...due, led], now).rehearsal).toMatchObject({
    kind: 'memory',
    selection: s,
  });
  expect(dailyRehearsal(settings, [...due, row(undefined, turn)], now)).toBeUndefined();
});
it('unscored recitals and screen or future takes cannot suggest clean runs or change the plan', () => {
  const recital: Performance = {
    ...perf(1),
    timed: false,
    recital: 'audience',
    trace: { bars: [], faults: [], changes: 3 },
  };
  expect(
    scores([row(recital), row({ ...perf(1), source: 'screen' }), row(perf(-1))], now)
  ).toEqual([]);
  const e = entry(recital);
  expect(coach(e, [], []).observation).toContain('Unscored');
  expect(changeSince(e, e)).toContain('Listen');
});
it('measures key overlap and real pedal events from the same input and channel only', () => {
  const event = (ts: number, raw: number[], portId = 'one') =>
    decodeMessage(raw, ts, { portId, seq: ts, now: () => ts })!;
  const start = event(100, [144, 76, 100]);
  const other = [
    event(110, [176, 64, 127], 'two'),
    event(112, [177, 64, 127]),
    event(113, [176, 66, 127]),
  ];
  expect(pedalTrace([start, ...other])).toBeUndefined();
  const pedal = pedalTrace(
    [
      start,
      ...other,
      event(140, [176, 64, 64]),
      event(180, [176, 64, 127]),
      event(800, [176, 64, 0]),
      event(1010, [176, 64, 127]),
    ],
    100,
    1000
  );
  expect(pedal).toEqual([
    { at: 0.04, down: true },
    { at: 0.7, down: false },
  ]);
  const e = entry({ ...perf(1), pedal });
  expect(articulation(e)?.detail).toContain('100 ms of overlap');
  expect(articulation(e)?.pedal).toContain('1 pedal');
  expect(articulation({ ...e, source: 'screen' })).toBeUndefined();
});
const rate = 22050;
function synth(low: number, high: number) {
  const tone = (pitch: number) => (2 * Math.PI * Note.freq(Note.fromMidi(pitch))!) / rate;
  const a = tone(60),
    b = tone(64);
  return Float32Array.from(
    { length: rate },
    (_, i) => (i < rate / 2 ? 1 : 0.5) * (low * Math.sin(a * i) + high * Math.sin(b * i))
  );
}
it('describes recorded level changes and isolated note balance in both directions', () => {
  const a = analyse(synth(0.1, 0.3), rate, [60, 64])!;
  expect(a.change).toBeCloseTo(-6, 0);
  expect(summary(a)).toContain('quieter');
  expect(a.bars).toHaveLength(48);
  expect(a.balance?.difference).toBeGreaterThan(8);
  expect(voice(a)).toContain('E4');
  expect(analyse(synth(0.3, 0.1), rate, [60, 64])?.balance?.difference).toBeLessThan(-8);
});
it('declines silence, clipping, likely harmonics and an absent pitch', () => {
  expect(analyse(new Float32Array(rate), rate)).toBeUndefined();
  expect(analyse(synth(0.1, 0), rate, [60, 64])?.balance).toBeUndefined();
  expect(analyse(synth(0.1, 0.1), rate, [60, 72])?.balance).toBeUndefined();
  const clipped = analyse(synth(0.9, 0.9), rate, [60, 64])!;
  expect(clipped.clipped).toBe(true);
  expect(clipped.balance).toBeUndefined();
});

it('compares two musical shapes while ignoring overall recording gain', () => {
  const a = analyse(synth(0.2, 0.1), rate, [60, 64])!;
  const b = analyse(synth(0.1, 0.2), rate, [60, 64])!;
  expect(compareSound(a, b, true)).toContain('12 dB stronger');
  expect(compareSound(a, analyse(synth(0.1, 0.05), rate), false)).toContain('similar');
  expect(compareSound(a, { ...b, clipped: true }, true)).toBeUndefined();
});
it('rebuilds a shortened loop after two clean turns and follows an explicit feedback bar', () => {
  const d = diagnosis([perf(1), perf(2), perf(3)], s);
  const initial = makeLoop(m, req, d, []);
  const success = {
    ...turn,
    kind: 'repair' as const,
    target: initial.pivot,
    start: initial.start,
    length: initial.steps.length,
    bar: initial.bar,
    assisted: true,
  };
  expect(makeLoop(m, req, d, [success]).compressed).toBe(true);
  expect(makeLoop(m, req, d, [success, { ...success, ts: now - 1 }]).compressed).toBe(
    false
  );
  expect(makeLoop(m, { ...req, pinned: true }, d, []).bar).toBe(1);
});
it('leaves whole-piece memory marathons in the studio', () => {
  expect(
    dailyRehearsal(
      settings,
      [row(undefined, { ...turn, ts: now - DAY_MS, length: 300 })],
      now
    )
  ).toBeUndefined();
});

it('connects the opening turn to the A at the start of bar two and keeps written fingerings', () => {
  const loop = makeLoop(m, { ...req, pivot: 6 }, undefined, []);
  expect(loop.steps.map((t) => t.right[0])).toEqual([76, 71, 74, 72, 69]);
  expect(suggestedDigits(loop, s, 'right')?.flat()).toEqual([5, 2, 4, 3, 1]);
  const simple = { ...s, full: false };
  const notes = material(simple, 60);
  const phrase = makeLoop(notes, { ...req, selection: simple }, undefined, []);
  const spelled = {
    ...phrase,
    steps: phrase.steps.map((t, i) => ({ ...t, rightFinger: i + 1 })),
  };
  expect(suggestedDigits(spelled, simple, 'right')?.flat()).toEqual(
    spelled.steps.map((t) => t.rightFinger)
  );
});

it('retires a repair after two clean turns on that exact change, keeping other targets independent', () => {
  const saved = [row(perf(4)), row(perf(3))];
  const success: History = {
    ...turn,
    kind: 'repair',
    ts: now - DAY_MS,
    bar: 2,
    step: 1,
    target: 8,
    assisted: true,
  };
  const runs = [
    ...saved,
    row(undefined, success),
    row(undefined, { ...success, ts: success.ts + 20 }),
  ];
  expect(dailyRehearsal(settings, runs, now)).toBeUndefined();
  expect(
    dailyRehearsal(
      settings,
      [...saved, row(undefined, { ...success, ts: now, step: 2 })],
      now
    )?.kind
  ).toBe('repair');
});
