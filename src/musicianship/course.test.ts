import { it, expect } from 'vitest';
import { studies, chapters, followUps, briefs, type Task } from './course.ts';
import {
  contrast,
  model,
  keys,
  passage,
  writing,
  together,
  outline,
  mismatch,
  response,
  type Take,
  type Passage,
} from './music.ts';
import {
  start,
  plan,
  finish,
  standing,
  record,
  saveDraft,
  clearDraft,
  saveProject,
  type Work,
  type State,
} from './plan.ts';
import { Line, pulse } from './player.ts';
import { DEFAULT_SETTINGS } from '../store/types.ts';
import type { KeyInput } from '../first/Instrument.tsx';

const first = studies[0]!;
const today = new Date(2026, 11, 26, 20).getTime();
const tomorrow = new Date(2026, 11, 27, 10).getTime();
const input = (
  pitch: number,
  ts: number,
  down = true,
  portId = 'usb',
  channel = 1
): KeyInput => ({
  pitch,
  ts,
  down,
  event: {
    pitch,
    ts,
    type: down ? 'on' : 'off',
    portId,
    channel,
    seq: ts,
    statusByte: down ? 144 : 128,
    velocity: 100,
    raw: [],
  },
});
function reading(p: Passage, mode: 'echo' | 'short' | 'sing') {
  const line = new Line(p, mode, 100, 'usb');
  const notes = model(p, mode === 'echo' ? 'solo' : mode).filter((n) => n.gain === 0.89);
  for (const n of notes) {
    const time = n.at * 1000 + 110;
    line.push(input(n.pitch, time));
    line.push(input(n.pitch, time + n.duration * 1000, false));
  }
  return line.finish(DEFAULT_SETTINGS)!;
}
function idea(p: Passage, pitches: number[]): Take {
  return {
    notes: pitches.map((pitch, i) => ({
      at: (p.starts[i]! * pulse) / 1000,
      duration: 0.38,
      pitch,
    })),
    timed: true,
    screen: false,
  };
}
function work(ts = today, key = 0, transfer = false, study = first): Work {
  const p = passage(study, key, transfer);
  return {
    id: study.id,
    phase: 3,
    started: ts,
    ts,
    key,
    transfer,
    short: reading(p, 'short'),
    sing: reading(p, 'sing'),
    echo: reading(p, 'echo'),
    analysis: p.answer,
    prefer: 'sing',
    idea: idea(p, [p.tonic + 4, p.tonic + 2, p.tonic + 7, p.tonic]),
    reflect: 'clear',
  };
}
it('provides every chapter with four studies and a fresh transfer prompt', () => {
  expect(new Set(keys).size).toBe(12);
  expect(new Set(studies.map((s) => s.id)).size).toBe(4 * chapters.length);
  expect(Object.keys(followUps).sort()).toEqual(studies.map((s) => s.id).sort());
  for (const s of studies) {
    const a = passage(s, 0),
      b = passage(s, 1, true);
    expect(a.voice).not.toBe(b.voice);
    expect(a.question).not.toBe(b.question);
    expect(b.options[b.answer]).toBe(followUps[s.id]![1]);
    expect(a.options[a.answer]).toBe(s.answers[0]);
  }
});
it.each(studies)('$title keeps all voices playable on 61 keys in all 12 keys', (s) => {
  for (let k = 0; k < 12; k++) {
    const p = passage(s, k);
    expect(
      p.voices.every(
        (line) => line.length === p.chords.length && line.every((n) => n >= 36 && n <= 96)
      )
    ).toBe(true);
    expect(p.starts).toHaveLength(p.chords.length);
    for (let i = 0; i < p.starts.length; i++) {
      const frame = p.voices.map((line) => line[i]!);
      expect(frame[0]).toBeLessThan(frame[1]!);
      expect(frame[1]).toBeLessThan(frame[2]!);
    }
    expect(model(p).length).toBe(3 * p.starts.length);
    expect(model(p, 'bed').length).toBe(2 * p.starts.length);
    expect(model(p, 'solo').map((n) => n.pitch)).toEqual(p.target);
    expect(
      model(p).every((n) => n.at >= 0 && n.duration > 0 && Number.isFinite(n.pitch))
    ).toBe(true);
    const w = writing(p);
    expect(w.voice).toBe(2);
    expect(w.target).toEqual(p.voices[2]);
  }
});
it('checks the intended contrast from key timing for both voices, including uneven rhythms', () => {
  for (const s of studies)
    for (const other of [false, true]) {
      const p = passage(s, 2, other);
      const a = reading(p, 'short'),
        b = reading(p, 'sing');
      expect(a.matched, s.id).toBe(true);
      expect(b.matched, s.id).toBe(true);
      expect(contrast(p, a, b).distinct, s.id).toBe(true);
      expect(contrast(p, a, a).distinct).toBe(false);
      expect(contrast(p, a, { ...b, unreliable: true }).distinct).toBe(false);
      expect(together(p, a).length).toBe(a.notes.length * 3);
    }
});
it('waits for release and ignores the wrong device, channel and count-in', () => {
  const p = passage(first, 0);
  const line = new Line(p, 'echo', 100, 'usb');
  line.push(input(50, 20));
  line.push(input(43, 101, true, 'elsewhere'));
  for (const [i, n] of p.target.entries()) {
    expect(line.push(input(n, i * 600 + 150))).toBe(false);
    line.push(input(58, i * 600 + 160, true, 'usb', 2));
    expect(line.push(input(n, i * 600 + 410, false))).toBe(i === 3);
  }
  const t = line.finish(DEFAULT_SETTINGS)!;
  expect(t.matched).toBe(true);
  expect(t.notes).toHaveLength(4);
  expect(t.notes[0]!.duration).toBeCloseTo(0.26);
  expect(line.finish(DEFAULT_SETTINGS)).toBeUndefined();
});
it('keeps simulated keys separate, names the first error and rejects a missing live take', () => {
  const p = passage(first, 0);
  const screen = new Line(p, 'echo', 1);
  screen.push(input(42, 10));
  screen.push({ ts: 12, pitch: p.target[0]! - 12, down: true });
  screen.push({ ts: 92, pitch: p.target[0]! - 12, down: false });
  const t = screen.finish(DEFAULT_SETTINGS)!;
  expect(t.screen).toBe(true);
  expect(mismatch(p, t.notes)?.message).toContain('octave');
  expect(new Line(p, 'live', 400, 'usb').finish(DEFAULT_SETTINGS)).toBeUndefined();
});
it('measures only the performed cycle, with extra notes and gaps left audible', () => {
  const p = passage(first, 0);
  const line = new Line(p, 'live', 1000, 'usb');
  for (const [beat, key] of [
    [-0.5, 59],
    [0, 67],
    [0.6, 69],
    [1, 65],
    [2, 64],
    [3, 60],
    [4, 62],
  ] as const) {
    line.push(input(key, 1000 + beat * pulse));
    line.push(input(key, 1100 + beat * pulse, false));
  }
  const t = line.finish(DEFAULT_SETTINGS)!;
  expect(t.notes).toHaveLength(5);
  expect(outline(p, t)).toEqual([67, 65, 64, 60]);
  expect(response(p, t).ok).toBe(true);
  // The pickup at beat 0.6 still covers the first harmony. Remove both attacks to leave it empty.
  expect(response(p, { ...t, notes: t.notes.slice(1) }).ok).toBe(true);
  expect(response(p, { ...t, notes: t.notes.slice(2) }).ok).toBe(false);
  expect(response(p, idea(p, p.target)).ok).toBe(false);
  expect(response(p, idea(p, [60, 60, 60, 60])).ok).toBe(false);
});
it('gives actionable feedback on all creative constraints', () => {
  const patterns: Record<Task, number[]> = {
    home: [64, 65, 62, 60],
    open: [63, 64, 65, 67],
    step: [60, 64, 63, 62],
    hold: [60, 60, 59, 62],
    contrary: [69, 67, 65, 69],
    pivot: [60, 64, 64, 60],
    answer: [60, 64, 62, 66],
    arc: [60, 64, 72, 67],
    line: [60, 62, 63, 65],
    return: [60, 61, 65, 60],
    invert: [60, 63, 65, 62],
  };
  for (const key of Object.keys(briefs) as Task[]) {
    const p = passage({ ...first, task: key }, 0);
    const result = response(p, idea(p, patterns[key]));
    expect(result.ok, key + result.text).toBe(true);
  }
});
it('separates practice from evidence and requires another day and a different key', () => {
  const s = finish(undefined, work());
  expect(record(work()).clean).toBe(true);
  expect(plan(s, today).count).toBe(0);
  expect(plan(s, today).next.study).toBe(studies[1]);
  expect(start(s, first, today).transfer).toBe(false);
  expect(start(s, first, tomorrow, 0).transfer).toBe(false);
  expect(start(s, first, tomorrow)).toMatchObject({ key: 1, transfer: true });
  expect(plan(s, tomorrow).next.due).toBe(true);
  expect(plan(finish(s, work(today + 5, 1, true)), tomorrow).count).toBe(0);
  expect(plan(finish(s, work(tomorrow, 0, true)), tomorrow).count).toBe(0);
  const transfer = work(tomorrow, 1, true);
  for (const patch of [
    { helped: true },
    { misses: 1 },
    { guesses: 1 },
    { echo: { ...transfer.echo, screen: true } },
    { sing: transfer.short },
    { idea: { ...transfer.idea, timed: false } },
    { reflect: 'again' as const },
  ]) {
    expect(plan(finish(s, { ...transfer, ...patch }), tomorrow).count).toBe(0);
  }
  const passed = finish(s, transfer);
  expect(plan(passed, tomorrow).count).toBe(1);
  expect(plan(passed, tomorrow).areaCounts).toEqual([1, 1, 1, 1]);
  expect(plan(passed, today).count).toBe(0);
});
it('retains a place, bounded recordings and saved transfer evidence', () => {
  let s: State = { active: true };
  s = finish(s, work());
  s = finish(s, work(tomorrow, 1, true));
  for (let i = 1; i <= 6; i++) s = finish(s, { ...work(tomorrow + i), misses: 1 });
  const d = start(s, studies[3]!, tomorrow + 10);
  const state = saveDraft(s, { ...d, phase: 2 });
  expect(plan(state, tomorrow + 12).next.draft?.phase).toBe(2);
  expect(clearDraft(state, d.id).drafts?.[d.id]).toBeUndefined();
  expect(state.active).toBe(true);
  expect(state.recordings?.[first.id]).toHaveLength(3);
  expect(standing(state, first, tomorrow + 30).transferred).toBeTruthy();
});
it('offers a repertoire project after four explorations and keeps self-report separate', () => {
  let s: State = {};
  for (const study of studies.slice(0, 4)) s = finish(s, work(today, 0, false, study));
  expect(plan(s, today).project?.i).toBe(0);
  s = saveProject(s, 0, {
    work: 'Bar 2',
    ts: today,
    intention: 'Sing',
    heard: 'Clear',
    change: 'Release',
    listener: false,
  });
  expect(plan(s, today).project).toBeUndefined();
  expect(plan(s, today).count).toBe(0);
});

it('prevents laundering an assisted attempt by restarting or changing key and coming back', () => {
  const guided = saveDraft(undefined, {
    ...start(undefined, first, today),
    helped: true,
  });
  const cleared = clearDraft(guided, first.id);
  expect(start(cleared, first, today + 1, 0).helped).toBe(true);
  expect(start(cleared, first, today + 1, 2).helped).toBe(false);
  expect(start(cleared, first, tomorrow, 0).helped).toBe(false);
});
it('a screen sketch does not replace the latest measured MIDI evidence', () => {
  const midi = finish(undefined, work());
  const w = work(today + 5);
  const screen = finish(midi, { ...w, echo: { ...w.echo, screen: true }, misses: 1 });
  expect(plan(screen, tomorrow).areaCounts).toEqual([1, 1, 1, 1]);
  expect(plan(screen, tomorrow).count).toBe(0);
});

it('accepts a slower tempo but flags a stretched beat in an otherwise correct transfer', () => {
  const transfer = work(tomorrow, 1, true);
  const p = passage(first, 1, true);
  for (const pause of [0, 700]) {
    const line = new Line(p, 'echo', 0, 'usb');
    p.target.forEach((n, i) => {
      const time = 1000 * i + (i >= 2 ? pause : 0);
      line.push(input(n, time));
      line.push(input(n, time + 500, false));
    });
    const echo = line.finish(DEFAULT_SETTINGS)!;
    expect(echo.matched).toBe(true);
    expect(echo.rhythm).toBe(pause ? 70 : 0);
    if (pause) expect(echo.change).toBe(3);
    expect(record({ ...transfer, echo }).clean).toBe(!pause);
  }
});
