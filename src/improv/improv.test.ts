import { describe, expect, it } from 'vitest';
import { circle } from '../theory/tonality.ts';
import { opening } from '../theory/studio.ts';
import {
  byId,
  chapters,
  grooves,
  jam,
  lessons,
  type Groove,
  type Id,
} from './lessons.ts';
import { clip, cycle, score, setupFor } from './score.ts';
import { improvPlan, type Take } from './path.ts';
import { Capture, observe } from './take.ts';

const config = (id: Id) => setupFor(byId(id)!);
const today = new Date(2026, 1, 8, 12).getTime();
const day = 86400000;
function take(id: Id, ts = today): Take {
  const setup = config(id);
  return { ts, setup, source: 'screen', notes: score(setup).example };
}

describe('the improvisation book', () => {
  it('has six chapters with stable lesson IDs and an ungraded jam', () => {
    expect(lessons.length).toBe(chapters.length * 5);
    expect(new Set(lessons.map((l) => l.id)).size).toBe(30);
    expect(byId('jam')).toBe(jam);
  });
  it.each(circle)(
    'keeps every demo, lead and accompaniment inside the keyboard and grid in %s',
    (key) => {
      for (const l of [...lessons, jam]) {
        const m = score({ ...setupFor(l), key });
        expect(m.bars).toHaveLength(l.bars);
        expect(m.example.length).toBeGreaterThan(0);
        expect(!!m.calls.length).toBe(!!l.turn);
        expect(!!m.backing.length).toBe(!l.solo);
        const all = [...m.example, ...m.calls, ...m.backing];
        expect(
          all.every(
            (n) =>
              Number.isInteger(n.pitch) &&
              n.pitch >= 36 &&
              n.pitch <= 96 &&
              n.length > 0 &&
              n.beat >= 0 &&
              n.beat + n.length <= m.beats
          )
        ).toBe(true);
        expect(
          m.bars.every((b) => b.melody.length && b.tones.length >= 3 && !!b.symbol)
        ).toBe(true);
        expect(m.calls.every((n) => m.bars[Math.floor(n.beat / m.meter)]!.listen)).toBe(
          true
        );
        expect(
          m.example.every((n) => !m.bars[Math.floor(n.beat / m.meter)]!.listen)
        ).toBe(true);
      }
    }
  );
  it('plays a matching one-key first example and leaves space', () => {
    const m = score(config('spark'));
    expect(m.bars[0]!.melody).toEqual([60]);
    expect(m.example.map((n) => n.pitch)).toEqual([60, 60, 60]);
    expect(m.example.at(-1)!.beat).toBeLessThan(m.beats - 2);
    expect(m.backing.every((n) => n.pitch < 60)).toBe(true);
  });
  it('alternates calls and open replies and varies the next prompt', () => {
    const s = config('trade');
    const a = score(s);
    const b = score({ ...s, variant: 1 });
    expect(a.calls).not.toEqual(b.calls);
    expect(a.bars.filter((b) => b.listen)).toHaveLength(8);
    expect(a.bars[4]!.section).toBe('Answer');
  });
  it('gives the player the bass, jazz shells or all the accompaniment', () => {
    expect(score(config('bass')).backing.every((n) => n.pitch >= 48)).toBe(true);
    expect(score(config('shell')).backing.every((n) => n.pitch < 48)).toBe(true);
    const solo = score(config('solo'));
    expect(solo.backing).toEqual([]);
    expect(solo.bars.map((b) => b.section[0]).join('')).toBe(
      'AAAAAAAAAAAAAAAABBBBBBBBAAAAAAAA'
    );
    expect(score(config('three')).beats).toBe(24);
    expect(score(config('chorus')).bars.map((b) => b.symbol)).toEqual([
      'C7',
      'C7',
      'C7',
      'C7',
      'F7',
      'F7',
      'C7',
      'C7',
      'G7',
      'F7',
      'C7',
      'G7',
    ]);
  });
  it('keeps draft chords intact through transposition and supports each jam style', () => {
    const s = { ...config('jam'), draft: opening, groove: 'draft' as const };
    expect(
      score(s)
        .bars.slice(0, 4)
        .map((b) => b.symbol)
    ).toEqual(['C', 'G', 'Am', 'F']);
    expect(
      score({ ...s, key: 'F' })
        .bars.slice(0, 4)
        .map((b) => b.symbol)
    ).toEqual(['F', 'C', 'Dm', 'Bb']);
    for (const groove of Object.keys(grooves) as Groove[]) {
      const m = score({ ...s, groove, bars: cycle(groove) * 2 });
      expect(m.bars.length).toBe(cycle(groove) * 2);
    }
  });
});

describe('performance time and recall', () => {
  it('keeps space, chords and releases, excludes count-in, and trims an interrupted bar', () => {
    const c = new Capture();
    const press = (beat: number, pitch = 60, down = true) =>
      c.push({ pitch, down, ts: beat * 1000 }, beat, 8);
    press(-0.2);
    press(1);
    press(1, 64);
    press(2, 60, false);
    press(4.2);
    c.rewind(4);
    press(6, 62);
    press(8);
    const { notes } = c.finish(8);
    expect(notes).toEqual([
      { pitch: 60, beat: 1, length: 1 },
      { pitch: 64, beat: 1, length: 3 },
      { pitch: 62, beat: 6, length: 2 },
    ]);
    expect(clip(notes, 120, 4, 8)).toEqual([{ pitch: 62, at: 1, duration: 1 }]);
    expect(clip(notes, 60, 0, 8)[0]!.at).toBe(1);
  });
  it('reports actual pauses and distinguishes answering from playing over a call', () => {
    const a = take('spark');
    expect(observe(a, score(a.setup), [], 60).fact).toContain('1.5 beats');
    const b = take('echo');
    const m = score(b.setup);
    expect(observe(b, m, [], 60).suggestion).toBeUndefined();
    expect(observe({ ...b, notes: m.calls }, m, [], 60).suggestion).toContain('Answer');
  });
  it('requires a previous key for an observed transfer', () => {
    const a = take('move');
    const m = score(a.setup);
    expect(observe(a, m, [a], 60).suggestion).toBeTruthy();
    expect(
      observe(a, m, [{ ...a, ts: a.ts - 1, setup: { ...a.setup, key: 'D' } }], 60)
        .suggestion
    ).toBeUndefined();
  });
  it('separates trying, keeping, free play and reviews on distinct dates', () => {
    const first = take('spark');
    const takes = [first, take('jam', today + 1), take('steps', today + 2)];
    const plan = improvPlan({ takes, kept: [today + 1] }, [], today + 3);
    expect(plan.next.lesson.id).toBe('steps');
    expect(plan.completed).toBe(0);
    const kept = [today, today + 2];
    expect(improvPlan({ takes, kept }, [], today + day).review?.lesson.id).toBe('spark');
    const all = {
      takes: [...takes, take('spark', today + day)],
      kept: [...kept, today + day],
    };
    expect(improvPlan(all, [], today + day * 3).progress[0]!.due).toBe(-1);
    expect(improvPlan(all, [], today + day * 4).progress[0]!.due).toBe(0);
    const saved = lessons.map((l, i) => take(l.id, today + i));
    expect(
      improvPlan({ takes: saved, kept: saved.map((t) => t.ts) }, [], today + day).finished
    ).toBe(true);
  });
});

it('preserves the tail of a held note in a slower four-bar replay', () => {
  const notes = clip([{ beat: 15, pitch: 60, length: 3 }], 90, 16, 32);
  expect(notes[0]!.at).toBe(0);
  expect(notes[0]!.duration).toBeCloseTo(4 / 3);
});

it('counts only distinct kept keys without lights on the six projects', () => {
  const guided = take('echo', today);
  const second = take('echo', today + 1);
  second.setup.lights = false;
  const takes = [guided, second, { ...second, ts: today + 2 }, take('solo', today + 3)];
  const plan = improvPlan({ takes, kept: [today, today + 1, today + 2] }, [], today + 4);
  expect(plan.projects.map((p) => p.keys.size)).toEqual([1, 0, 0, 0, 0, 0]);
  expect(plan.stretch.lesson.id).toBe('reply');
  expect(plan.completed).toBe(1);
});

it('models every lesson goal in its own example and keeps a partial recital open', () => {
  for (const l of lessons) {
    const t = take(l.id);
    const previous = { ...t, ts: t.ts - 1, setup: { ...t.setup, key: 'Db' } };
    expect(observe(t, score(t.setup), [previous], 60).suggestion, l.id).toBeUndefined();
  }
  const t = take('solo');
  expect(
    observe({ ...t, notes: t.notes.slice(0, 6) }, score(t.setup), [], 60).suggestion
  ).toContain('four sections');
});
