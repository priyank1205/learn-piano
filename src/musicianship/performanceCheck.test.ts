import { expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../store/types.ts';
import { studies } from './course.ts';
import { model, outline, passage, type Passage, type Take } from './music.ts';
import { exact, pulseCheck, usable } from './performanceCheck.ts';
import { Line, pulse, type Mode } from './player.ts';

function record(
  p: Passage,
  mode: Mode,
  source: 'midi' | 'screen' | 'synthetic' = 'midi'
) {
  const portId = source === 'screen' ? undefined : 'piano';
  const line = new Line(p, mode, 100, portId);
  const notes = model(p, mode === 'sing' || mode === 'short' ? mode : 'solo');
  for (const n of notes.filter((n) => n.gain === 0.89)) {
    for (const down of [true, false]) {
      const ts = 100 + (n.at + (down ? 0 : n.duration)) * 1000;
      line.push({
        down,
        ts,
        pitch: n.pitch,
        event: portId
          ? {
              pitch: n.pitch,
              ts,
              type: down ? 'on' : 'off',
              statusByte: down ? 144 : 128,
              channel: 1,
              portId,
              velocity: 100,
              raw: [],
              seq: ts,
              tsSynthetic: source === 'synthetic',
            }
          : undefined,
      });
    }
  }
  return line.finish(DEFAULT_SETTINGS)!;
}

const first = passage(studies[0]!, 0);

it('checks real line captures for both readings, adaptation and uneven live changes', () => {
  for (const [i, study] of studies.entries()) {
    const p = passage(study, i % 12, true);
    for (const mode of ['short', 'sing', 'echo'] as const) {
      const take = record(p, mode);
      expect(take.matched).toBe(true);
      expect(exact(p, take).ok).toBe(true);
    }
    const live = record(p, 'live');
    expect(pulseCheck(p, live).ok).toBe(true);
    expect(outline(p, live)).toEqual(p.target);
  }
});

it('allows screen practice while keeping sketches and unreliable timestamps out of live checks', () => {
  expect(exact(first, record(first, 'short', 'screen')).ok).toBe(true);
  expect(pulseCheck(first, record(first, 'live', 'screen')).ok).toBe(true);
  expect(pulseCheck(first, record(first, 'live', 'synthetic')).ok).toBe(false);
  expect(pulseCheck(first, record(first, 'sketch')).ok).toBe(false);
});

it('checks register, order, count and the MIDI verdict without revealing a hidden answer', () => {
  const take = record(first, 'echo');
  const [start, ...rest] = take.notes;
  const shifted = { ...start!, pitch: start!.pitch + 12 };
  const miss = exact(first, { ...take, notes: [shifted, ...rest] });
  expect(miss.ok).toBe(false);
  expect(miss.text).toMatch(/Change 1.*octave/);
  expect(miss.text).not.toContain(first.names[0]);
  expect(exact(first, { ...take, notes: rest }).ok).toBe(false);
  const extra = { ...start!, at: take.notes.at(-1)!.at + 1 };
  expect(exact(first, { ...take, notes: [...take.notes, extra] }).ok).toBe(false);
  expect(exact(first, { ...take, matched: false }).ok).toBe(false);
  expect(
    exact(first, {
      ...take,
      notes: take.notes.map((n, i) => ({
        ...n,
        pitch: first.target.at(-1 - i)!,
      })),
    }).ok
  ).toBe(false);
});

it('allows passing notes between distinct arrivals, but catches drift, gaps, competing arrivals and a changed ending', () => {
  const live = record(first, 'live');
  const beats = (...positions: number[]) => ({
    ...live,
    notes: positions.map((beat, i) => ({
      pitch: first.target[i % first.target.length]!,
      at: (beat * pulse) / 1000,
      duration: 0.1,
    })),
  });
  const passing = beats(0.1, 0.5, 0.85, 2.15, 3);
  expect(pulseCheck(first, passing).ok).toBe(true);
  expect(outline(first, passing)).toEqual(
    [0, 2, 3, 4].map((i) => passing.notes[i]!.pitch)
  );
  for (const t of [
    beats(0, 2, 3),
    beats(0, 0.6, 2, 3),
    beats(0, 1.3, 2, 3),
    beats(0, 0.9, 1, 2, 3),
  ]) {
    const check = pulseCheck(first, t);
    expect(check.ok).toBe(false);
    expect(check.text).toContain('change 2');
  }
  expect(pulseCheck(first, beats(0, 1, 2, 3, 3.5)).ok).toBe(false);
  expect(pulseCheck(first, beats(0, 1, 2, 3, 4)).ok).toBe(false);
});

it('rejects malformed recordings without throwing or accepting malformed extras', () => {
  const take = record(first, 'live');
  const [n, ...rest] = take.notes;
  const invalid = [
    { at: NaN },
    { at: -1 },
    { at: Infinity },
    { at: rest[0]!.at },
    { duration: 0 },
    { duration: Infinity },
    { duration: NaN },
    { pitch: 20 },
    { pitch: 109 },
    { pitch: 64.5 },
    { pitch: NaN },
    { gain: Infinity },
  ];
  for (const bad of [
    ...invalid.map((patch) => ({ ...take, notes: [{ ...n!, ...patch }, ...rest] })),
    { ...take, notes: [] },
    { ...take, rhythm: -1 },
    { ...take, change: NaN },
    { ...take, notes: [null, ...rest] } as unknown as Take,
    { ...take, notes: new Array(4) },
    { ...take, notes: [...take.notes].reverse() },
  ]) {
    expect(usable(bad)).toBe(false);
    expect(pulseCheck(first, bad).ok).toBe(false);
  }
  expect(
    pulseCheck(first, { ...take, notes: [{ ...n!, duration: 30 }, ...rest] }).ok
  ).toBe(false);
});
