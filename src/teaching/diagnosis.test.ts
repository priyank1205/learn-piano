import { CoachingTurn } from './turn.ts';
import { expect, it } from 'vitest';
import {
  graded,
  refocus,
  slips,
  isolate,
  exercise,
  measure,
  bridge,
  model,
  concerns,
  type Concern,
} from './diagnosis.ts';
import {
  compare,
  latest,
  remember,
  nextCheck,
  nextDay,
  validVisit,
  checkUrl,
} from './returns.ts';
import { pathLesson } from './path.ts';
import { readingLesson } from './reading.ts';
import { levels } from '../reading/levels.ts';
import { arrangement, compose } from '../reading/music.ts';
import { lessons } from '../curriculum/syllabus.ts';
import { DEFAULT_SETTINGS, type Settings } from '../store/types.ts';
import type { NormalizedEvent } from '../midi.ts';
import type { EventGrade } from '../grade/types.ts';
import type { Lesson, Preferences } from './lesson.ts';
const example = (...pitches: (number | number[])[]): Lesson => ({
  title: 'Example',
  action: 'Move',
  why: 'Find it',
  listen: 'Listen',
  apply: 'Repeat',
  notes: pitches.flatMap((p, at) =>
    [p].flat().map((pitch) => ({ pitch, at, duration: 0.75 }))
  ),
});
const piece = example(60, 62, 71, 71, [60, 64, 67], 60, 61);
const leap = isolate('a', piece, { at: 2, played: [70] });
const chord = isolate('a', piece, { at: 4, played: [60] });
const now = new Date(2026, 11, 26, 20).getTime();
const settings = (teaching: Preferences): Settings => ({
  ...DEFAULT_SETTINGS,
  firstRunAt: 1,
  teaching,
});
function on(pitch: number, seq: number, velocity = 100): NormalizedEvent {
  return {
    portId: 'usb',
    channel: 1,
    ts: seq * 400,
    seq,
    pitch,
    velocity,
    type: 'on',
    statusByte: 144,
    raw: [144, pitch, velocity],
  };
}
it('uses the most corrected step without counting matching members of a chord', () => {
  const signal = slips(
    [{ keys: [60] }, { keys: [64, 67] }],
    example(62, 60, 65, 65, 64, 67).notes,
    [0, 0, 1, 1, 1, 1]
  );
  expect(signal).toEqual({ at: 1, played: [65], count: 2 });
  expect(slips([{ keys: [60] }], example(60).notes, [0])).toBeUndefined();
  expect(isolate('a', piece, signal!).observation).toContain('2 corrections');
});
it('distinguishes octave confusion, leaps, repeated notes and partial chords', () => {
  expect(leap.kind).toBe('leap');
  expect(isolate('a', piece, { at: 2, played: [59] }).kind).toBe('octave');
  expect(isolate('a', piece, { at: 3 }).kind).toBe('repeat');
  expect(chord.kind).toBe('chord');
  expect(exercise(chord, 0).steps.map((s) => s.keys)).toEqual([
    [60],
    [64],
    [67],
    [60, 64, 67],
  ]);
  expect(exercise(chord, 1).steps.map((s) => s.keys)).toEqual([[60], [67], [60, 64, 67]]);
  expect(exercise(leap, 0).steps.map((s) => s.keys)).toEqual([[62], [71]]);
  expect(exercise(leap, 1).steps.map((s) => s.keys)).toEqual([[71], [62], [71]]);
});
it('uses measured offsets and reserves setup advice for a consistent lean', () => {
  const event: EventGrade = {
    index: 2,
    expected: [71],
    played: [71],
    status: 'early',
    onsetTs: 500,
    timingErrorMs: -99.4,
    spreadMs: null,
  };
  expect(graded(event)).toEqual({ at: 2, kind: 'pulse', ms: -99 });
  expect(graded(event, -80)).toMatchObject({ kind: 'setup', ms: -80 });
  expect(graded({ ...event, status: 'on-time' })).toBeUndefined();
  expect(graded({ ...event, status: 'extra', index: -1 }, undefined, 3)?.at).toBe(3);
  expect(isolate('a', piece, graded(event)!).observation).toContain('99 ms early');
});
it('keeps every path study and printed reading focus in a playable, bounded window', () => {
  for (const l of lessons)
    l.studies.forEach((study, i) => {
      const lesson = pathLesson(l, i, study.bpm ?? 60, true);
      const spot = isolate(l.id, lesson, { at: study.steps.length - 1 });
      expect(spot.steps.length).toBeLessThanOrEqual(5);
      expect(spot.steps[spot.focus]!.keys).toEqual(
        study.steps.at(-1)!.keys.toSorted((a, b) => a - b)
      );
    });
  for (const l of levels) {
    const staff = arrangement(compose(l, 13576, true));
    const spot = isolate('score', readingLesson(staff, l.bpm), {
      at: staff.steps.length - 1,
    });
    expect(spot.steps[spot.focus]!.keys).toEqual(staff.steps.at(-1)!.keys);
    expect(spot.steps[0]!.at).toBe(0);
    expect(spot.label).toMatch(/Bar|Pickup/);
  }
});
it('has playable examples on successive attempts even at the start or end of a lesson', () => {
  for (const spot of [leap, chord, isolate('s', example(60), { at: 3 })]) {
    for (const kind of Object.keys(concerns) as Concern[])
      for (let i = 0; i < 3; i++) {
        const notes = model(exercise({ ...spot, kind }, i).steps);
        expect(notes.length).toBeGreaterThan(0);
        expect(notes[0]!.at).toBe(0);
        expect(notes.every((n) => n.duration > 0 && n.at >= 0)).toBe(true);
      }
  }
});
it('measures rhythmic proportions at any tempo and identifies the affected landing', () => {
  const spot = isolate('b', example(60, 62, 65, 63), { at: 2, kind: 'pulse' });
  spot.steps[2]!.at = 3;
  spot.steps[3]!.at = 4;
  const beats = exercise(spot, 0).steps;
  const notes = model(beats);
  expect(notes.map((n) => n.pitch)).toEqual([60, 60, 60, 60]);
  const ons = notes.map((n, i) => on(n.pitch, i));
  const targets = [0, 1, 2, 3];
  const heard = measure(beats, notes, targets, ons);
  expect(heard.rhythm).toBe(0);
  expect(bridge(spot, 0, heard)).toContain('one key');
  expect(bridge(spot, 0, {})).not.toContain('held');
  notes[3]!.at += 1;
  expect(measure(beats, notes, targets, ons)).toMatchObject({ rhythm: 154, slowAt: 4 });
  expect(measure(beats, notes, targets, ons.slice(1))).toEqual({});
  expect(
    measure(beats, notes, targets, [{ ...ons[0]!, tsSynthetic: true }, ...ons.slice(1)])
  ).toEqual({});
});
it('keeps the absence of pedal or velocity evidence distinct from zero', () => {
  const steps = [{ keys: [60, 64], at: 0 }];
  const notes = example(64, 60).notes;
  notes[1]!.at = 0.09;
  const events = [on(64, 0), on(60, 1)];
  expect(measure(steps, notes, [0, 0], events)).toEqual({ spread: 90 });
  const pedal = (val: number): NormalizedEvent => ({
    ...on(-1, 2),
    type: 'cc',
    cc: { num: 64, val },
  });
  const heard = measure(
    steps,
    notes,
    [0, 0],
    [on(64, 0, 75), on(60, 1, 55), pedal(127), pedal(80), pedal(0)]
  );
  expect(heard).toEqual({ spread: 90, balance: 20, lifts: 1, down: false });
  expect(compare('balance', { balance: 0 }, heard)[0]).toContain('0 → 20');
  expect(
    measure(steps, notes, [0, 0], [...events, { ...pedal(0), portId: 'other' }])
  ).toEqual({});
  expect(
    measure(steps, notes, [0, 0], [{ ...events[0]!, channel: 4 }, events[1]!])
  ).toEqual({});
});
it('requires an unaided return on another day and keeps earlier comparable measurements', () => {
  const first = remember({ automatic: true }, leap, 0, 'rejoined', now, { gap: 70 });
  const repeat = remember(first, leap, 1, 'retained', now + 10);
  expect(repeat.checks![0]).toMatchObject({
    outcome: 'rejoined',
    tries: 2,
    heard: { gap: 70 },
    created: now,
  });
  expect(nextCheck(settings(repeat), now + 100)).toBeUndefined();
  const later = nextDay(now);
  const due = nextCheck(settings(repeat), later)!;
  expect(due).toEqual(repeat.checks![0]);
  const cold = remember(repeat, leap, 1, 'retained', later);
  expect(cold.automatic).toBe(true);
  expect(nextCheck(settings(cold), later + 86400000)).toBeUndefined();
  expect(latest(cold, leap, later)?.outcome).toBe('retained');
  expect(latest(cold, leap, now)).toBeUndefined();
  expect(
    remember(remember(first, leap, 0, 'simplified', now + 5), leap, 1, 'retained', later)
      .checks![0]!.outcome
  ).toBe('rejoined');
});
it('separates unlike examples, concerns, changed fingerings and equipment without saving takes', () => {
  const high = isolate('a', example(100), { at: 0 });
  const teaching = remember(undefined, high, 0, 'retry', now);
  const small = settings(teaching);
  const big: Settings = { ...small, piano: { size: 88, profiles: {} } };
  const url = checkUrl(teaching.checks![0]!);
  expect(validVisit(url, big)).toBe(true);
  expect(validVisit(url, small)).toBe(false);
  expect(nextCheck(small, nextDay(now))).toBeUndefined();
  expect(nextCheck(big, nextDay(now))?.spot).toEqual(high);
  expect(latest(teaching, { ...high, kind: 'memory' }, now)).toBeUndefined();
  expect(latest(teaching, isolate('a', example(99), { at: 0 }), now)).toBeUndefined();
  expect(
    latest(
      teaching,
      isolate('a', { ...example(100), details: [{ finger: '3' }] }, { at: 0 }),
      now
    )
  ).toBeUndefined();
  expect(JSON.stringify(teaching)).not.toMatch(/velocity|raw|portId/);
  expect(
    nextCheck(settings(remember(undefined, chord, 0, 'listen', now)), nextDay(now))
  ).toBeUndefined();
});
it('bounds the notebook and preserves other teaching preferences', () => {
  let prefs: Preferences = { places: { a: { phrase: 'x', index: 1 } } };
  for (let i = 0; i < 30; i++)
    prefs = remember(prefs, { ...leap, key: String(i) }, 1, 'retry', now + i);
  expect(prefs.checks).toHaveLength(24);
  expect(prefs.places?.a?.index).toBe(1);
});

it('moves coaching to the new landing without overwriting the former one', () => {
  const p = isolate('a', example(60, 61, 62, 63, 65), { at: 0 });
  const shifted = refocus(p, 2);
  expect(shifted).toMatchObject({ kind: 'pitch', focus: 2, label: 'Change 3' });
  expect(exercise(shifted, 0).steps[0]!.keys).toEqual([62]);
  const prefs = remember(undefined, p, 1, 'retry', now);
  expect(latest(prefs, shifted, now)).toBeUndefined();
  expect(remember(prefs, shifted, 0, 'simplified', now + 1).checks).toHaveLength(2);
});
const key = (
  turn: CoachingTurn,
  pitch: number,
  ts: number,
  down = true,
  portId = 'usb',
  channel = 1
) =>
  turn.play({
    pitch,
    ts,
    down,
    event: { ...on(pitch, ts), type: down ? 'on' : 'off', ts, portId, channel },
  });
it('waits for a complete chord and all releases from one selected MIDI input', () => {
  const turn = new CoachingTurn([{ keys: [60, 64], at: 0 }], false, true, 'usb');
  expect(key(turn, 60, 0)).toBeUndefined();
  expect(key(turn, 64, 10, true, 'other')).toBeUndefined();
  expect(key(turn, 64, 20, true, 'usb', 2)).toBeUndefined();
  expect(turn.hand.cursor).toBe(0);
  expect(key(turn, 64, 30)).toBeUndefined();
  turn.pedal({ ...on(-1, 40), type: 'cc', cc: { num: 64, val: 127 } });
  turn.pedal({ ...on(-1, 55), type: 'cc', cc: { num: 64, val: 0 } });
  expect(key(turn, 60, 120, false)).toBeUndefined();
  const done = key(turn, 64, 150, false)!;
  expect(done.miss).toBeUndefined();
  expect(done.heard).toEqual({ spread: 30, lifts: 1, down: false });
  expect(key(turn, 61, 250)).toBeUndefined();
});
it('flags partial chords, repeated attacks and extra notes after the final cue', () => {
  const pair = () => new CoachingTurn([{ keys: [60, 64], at: 0 }], false, true, 'usb');
  const partial = pair();
  key(partial, 60, 0);
  expect(key(partial, 60, 100, false)?.miss).toContain('together');
  const double = pair();
  key(double, 60, 0);
  key(double, 60, 2);
  key(double, 64, 5);
  key(double, 60, 100, false);
  expect(key(double, 64, 125, false)?.miss).toContain('together');
  const last = pair();
  key(last, 60, 0);
  key(last, 64, 2);
  key(last, 62, 50);
  key(last, 60, 80, false);
  key(last, 64, 90, false);
  expect(key(last, 62, 110, false)?.miss).toContain('extra');
});
it('keeps tap-built chords available in preview without MIDI evidence', () => {
  const turn = new CoachingTurn([{ keys: [60, 64], at: 0 }], true, true);
  const press = (pitch: number, ts: number, down = true) =>
    turn.play({ pitch, ts, down });
  expect(key(turn, 61, 0)).toBeUndefined();
  press(60, 0);
  expect(press(60, 80, false)).toBeUndefined();
  press(64, 200);
  const done = press(64, 300, false)!;
  expect(done.heard).toEqual({});
  expect(done.miss).toBeUndefined();
});
it('ends a blind miss on release, while guided corrections still require the right key', () => {
  const steps = [{ keys: [60], at: 0 }];
  for (const blind of [true, false]) {
    const turn = new CoachingTurn(steps, false, blind, 'usb');
    key(turn, 62, 0);
    const miss = key(turn, 62, 30, false);
    if (blind) expect(miss?.missedAt).toBe(0);
    else {
      expect(miss).toBeUndefined();
      key(turn, 60, 100);
      expect(key(turn, 60, 160, false)?.miss).toContain('D4');
    }
  }
});
