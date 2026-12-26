import { expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../store/types.ts';
import { keysOf } from './measure.ts';
import { follow, octaveChange, probe, type Probe } from './play.ts';
import {
  checkedPiano,
  compactScore,
  correction,
  measured,
  nextTransfer,
  remember,
  sizeOf,
  switchPiano,
  transferPlan,
} from './range.ts';
import { fold, type RawScore } from '../lesson/auto/raw.ts';

const port = { id: 'usb', name: 'Digital' };
const keyboard = { low: 36, high: 96, at: 10, delayMs: null, spreadMs: 6, shiftMs: 43 };
const piano = { ...keyboard, low: 21, high: 108, shiftMs: 8 };
const song = 'fur-elise';
const bars = [89, 99, 101, 125];
it('round trips existing progress and restores separate timing checks after reload', () => {
  const before = {
    ...DEFAULT_SETTINGS,
    songGoal: song,
    keyboard,
    transfer: remember(undefined, song, bars, 89, { fingering: 'LH 5' }),
  };
  const large = { ...before, ...switchPiano(before, 88) };
  expect(sizeOf(large)).toBe(88);
  expect(compactScore(large)).toBe(false);
  expect(large.keyboard).toBeUndefined();
  const measured = { ...large, ...checkedPiano(large, piano, port) };
  expect(correction(measured, port.id)).toBe(8);
  expect(correction(measured, 'someone else')).toBe(0);
  const restored = JSON.parse(JSON.stringify(measured));
  const small = { ...restored, ...switchPiano(restored, 61) };
  expect(compactScore(small)).toBe(true);
  expect(small.keyboard).toEqual(keyboard);
  expect(small.transfer).toEqual(before.transfer);
  expect(small.songGoal).toBe(song);
  expect(switchPiano(small, 88).keyboard).toEqual(piano);
  expect(switchPiano(small, 88, { port: 'different' }).keyboard).toBeUndefined();
  expect(before.keyboard.shiftMs).toBe(43);
});
it('reads old measurements, keeps optional practice copies, and rejects transposed endpoints', () => {
  expect(sizeOf({})).toBe(61);
  expect(compactScore({}, false)).toBe(false);
  expect(sizeOf({ keyboard: piano })).toBe(88);
  expect(sizeOf(checkedPiano({ keyboard }, piano, port))).toBe(88);
  expect(measured(22, 109)).toBeUndefined();
  expect(keysOf(20, 107).moved).toBe(-1);
  expect(measured(36, 84)).toBeUndefined();
  expect(compactScore({ piano: { profiles: {}, size: 88, compact: true } })).toBe(true);
});
it('keeps annotations, written notes, voicing and pedal independent per bar', () => {
  const note = remember(undefined, song, bars, 89, {
    printed: 'p. 3 b. 44',
    fingering: 'L5',
  });
  const clear = { by: 'midi', ts: 55, clear: true } as const;
  const checked = remember(note, song, bars, 89, {
    range: clear,
    pedal: { ...clear, by: 'teacher', clear: false },
  });
  const s = {
    ...DEFAULT_SETTINGS,
    ...switchPiano({}, 88),
    transfer: { ...checked, active: song as typeof song },
  };
  expect(nextTransfer(s, 54)?.bar).toBe(89);
  expect(nextTransfer(s, 55)?.bar).toBe(99);
  expect(nextTransfer({ ...s, ...switchPiano(s, 61) }, 55)).toBeUndefined();
  const q = transferPlan(checked, song, bars, 56);
  expect(q.progress.map((p) => p.count)).toEqual([1, 0, 0]);
  expect(q.checks[89]?.printed).toBe('p. 3 b. 44');
  expect(q.checks[89]?.fingering).toBe('L5');
  expect(note.pieces?.[song]?.checks[89]?.range).toBeUndefined();
  expect(() => remember(checked, song, bars, 10, {})).toThrow();
  const one = remember(undefined, song, [89], 89, { range: clear });
  expect(transferPlan(one, song, [89], 55).goal?.aspect).toBe('voicing');
  const done = remember(one, song, [89], 89, {
    pedal: { ...clear, by: 'self' },
    voicing: { ...clear, by: 'teacher' },
  });
  expect(transferPlan(done, song, [89], 55).next).toBeUndefined();
});
const on = (pitch: number, ts = 0) => ({
  type: 'on' as const,
  channel: 1,
  portId: port.id,
  pitch,
  velocity: 100,
  ts,
});
it('checks both ends on one input and needs a real pedal cycle and varying attacks', () => {
  let s: Probe = { ends: 0 };
  const play = (e: Parameters<typeof probe>[1]) => (s = probe(s, e, 88, port.id));
  expect(play(on(36)).issue).toBeTruthy();
  play(on(21));
  play({ ...on(108), portId: 'other' });
  expect(s.ends).toBe(1);
  play(on(108));
  play(on(60));
  play(on(60));
  expect(s.touch).toBeFalsy();
  play({ ...on(60), velocity: 42 });
  const pedal = (val: number) => play({ ...on(-1), type: 'cc', cc: { num: 64, val } });
  pedal(0);
  pedal(127);
  expect(s.pedal).toBeFalsy();
  pedal(0);
  expect(s).toMatchObject({ ends: 2, touch: true, pedal: true });
});
it('requires every attack in the correct octave and groups chords on a single input', () => {
  const steps = [{ keys: [21, 33] }, { keys: [60] }, { keys: [108] }];
  const play = (
    e: ReturnType<typeof on>,
    s = { at: 0 } as Parameters<typeof follow>[1]
  ) => follow(steps, s, e, port.id);
  expect(play(on(45)).issue).toBeTruthy();
  const one = play(on(33));
  expect(play(on(33), one).issue).toBeTruthy();
  expect(play(on(21, 400), one).issue).toBeTruthy();
  expect(play({ ...on(21), channel: 2 }, one)).toEqual(one);
  const two = play(on(21, 60), one);
  const three = play(on(60, 1200), two);
  expect(three.at).toBe(2);
  expect(play(on(96, 1500), three).issue).toBeTruthy();
  expect(play(on(108, 2800), three).at).toBe(3);
});
it('unfolds collapsed octaves in uploads without overwriting the source', () => {
  const raw: RawScore = {
    time: [4, 4],
    meter: 4,
    unit: 4,
    tempo: 60,
    notes: [21, 33, 45, 96, 108].map((pitch) => ({
      pitch,
      at: 0,
      length: 1,
      hand: 'bass',
    })),
  };
  const copy = fold(raw);
  expect(copy.notes.map((n) => n.pitch)).toEqual([45, 96]);
  expect(copy.moved).toEqual([1]);
  expect(fold(raw, false).notes.map((n) => n.pitch)).toEqual([21, 33, 45, 96, 108]);
  expect(raw.notes.length).toBe(5);
});

it('shows the restored bass octave without repeating an unchanged melody', () => {
  expect(octaveChange([45, 60, 69], [33, 45, 60, 69])).toBe('A2 → A1 + A2');
  expect(octaveChange([60], [60])).toBeUndefined();
});
