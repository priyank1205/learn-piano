import { describe, expect, it } from 'vitest';
import { adjust, planDay } from '../daily/schedule.ts';
import { familiar } from '../exam/draw.ts';
import { load, engraved } from '../lesson/score.ts';
import { levels } from '../reading/levels.ts';
import { DEFAULT_SETTINGS } from '../store/types.ts';
import {
  keep,
  order,
  phrases,
  plan,
  same,
  update,
  type State,
  type Source,
  type Take,
  type Action,
} from './plan.ts';
import { drawPage, sources, study, systems } from './scores.ts';
import { card } from './notes.ts';
import { Phrase } from './take.ts';

const day = (n: number) => new Date(2026, 2, 7 + n, 15).getTime();
const sheet: Source = { kind: 'paper', title: 'My étude, Op. 3' };
const map = {
  spot: 'bar four',
  intent: 'expectation',
  colour: 'Timing',
  first: 'lean on the pickup',
} as const;
const other = 'keep a strict pulse';
const choice = { pick: 1, why: 'the line survived' } as const;
const rehearsal = 'Join from a beat before';
const report = {
  result: 'clear',
  recall: 'I could hear the breath',
  change: 'try a different attack',
} as const;
const take: Take = { mode: 'self' };
const actions: Action[] = [
  { type: 'map', map },
  { type: 'first', take },
  { type: 'contrast', other },
  { type: 'second', take, flipped: true },
  { type: 'listen', choice },
  { type: 'plan', rehearsal, landmark: 'Before the return' },
  { type: 'away' },
];
const begin = (s: State = {}, n = 0, source: Source = sheet) =>
  update(s, { type: 'start', source }, day(n));
const play = (s: State = begin(), n = 0) =>
  actions.reduce((state, a) => update(state, a, day(n)), s);
const check: Action = { type: 'return', recall: report.recall, result: 'clear' };
const reflect: Action = { type: 'reflect', change: report.change };
const submit = (s: State, now: number) => update(update(s, check, now), reflect, now);
const settings = { ...DEFAULT_SETTINGS, firstRunAt: day(-50) };
describe('Independent study', () => {
  it('protects the order, waits until a different local day and preserves failed returns', () => {
    expect(() => update(begin(), { type: 'away' }, day(0))).toThrow();
    const first = play();
    expect(keep(first.current!)).toBe(other);
    expect(plan(first, day(0)).step).toBe('wait');
    expect(() => update(first, check, day(0))).toThrow();
    expect(() => update(first, check, day(-1))).toThrow();
    const stored = update(first, { ...check, result: 'lost' }, day(1));
    expect(plan(stored, day(1)).step).toBe('reflect');
    expect(() => update(stored, check, day(1))).toThrow();
    const back = update(stored, reflect, day(1));
    expect(plan(back, day(1)).step).toBe('away');
    expect(plan(back, day(1)).count).toBe(0);
    const again = update(back, { type: 'away' }, day(2));
    expect(() => update(again, check, day(2))).toThrow();
    const done = submit(again, day(3));
    expect(done.history?.[0]?.returns?.map((r) => r.result)).toEqual(['clear', 'lost']);
    expect(plan(done, day(3)).count).toBe(1);
    expect(plan(done, day(2)).count).toBe(0);
    expect(plan(done, day(3)).available).toBe(false);
    expect(plan(done, day(4)).available).toBe(true);
    expect(() => begin(done, 4, { kind: 'paper', title: ' MY ETUDE op 3 ' })).toThrow();
  });
  it('requires whole pieces in the last two projects, then the whole rehearsal offline', () => {
    let s: State = {};
    for (let i = 0; i < 3; i++) {
      const start = begin(s, i, { kind: 'paper', title: 'Piece ' + i });
      s = submit(play(start, i), day(i + 1));
      if (i >= 1) expect(() => begin(s, i + 1, drawPage(8, new Set())!)).toThrow();
    }
    const own = begin(s, 3);
    expect(plan(own, day(3)).step).toBe('away');
    expect(() => update(own, { type: 'map', map }, day(3))).toThrow();
    const ready = update(own, { type: 'away' }, day(3));
    const completeWork = (active: State, n: number) => {
      const ts = day(n);
      expect(() => submit(active, ts)).toThrow();
      const recall = update(active, check, ts);
      expect(plan(recall, ts).step).toBe('details');
      const detail = update(recall, { type: 'details', map }, ts);
      const a: Action = { type: 'alternatives', other, why: 'Clearer ending', rehearsal };
      expect(() => update(detail, { ...a, other: map.first }, ts)).toThrow();
      const compared = update(detail, a, ts);
      expect(plan(compared, ts).step).toBe('reflect');
      return update(compared, reflect, ts);
    };
    const supported = update(
      update(ready, { ...check, result: 'help' }, day(4)),
      reflect,
      day(4)
    );
    const retry = completeWork(update(supported, { type: 'away' }, day(5)), 6);
    expect(plan(retry, day(6)).count).toBe(3);
    const complete = completeWork(ready, 4);
    expect(plan(complete, day(5))).toMatchObject({ count: 4, available: false });
    expect(
      plan(begin(complete, 6, { kind: 'paper', title: 'Another' }), day(6)).step
    ).toBe('away');
  });
  it('parks a partially saved score and never promotes a duplicate project to a new stage', () => {
    const s = update(begin(), { type: 'map', map }, day(0));
    const parked = update(s, { type: 'park' }, day(0));
    expect(() => begin(parked, 1)).toThrow();
    const second = begin(parked, 1, { kind: 'paper', title: 'Test' });
    const done = submit(play(second, 1), day(2));
    const resume = update(done, { type: 'resume', started: day(0) }, day(2));
    expect(resume.current).toEqual(s.current);
    expect(plan(resume, day(2)).step).toBe('first');
    const also = submit(
      actions.slice(1).reduce((state, a) => update(state, a, day(2)), resume),
      day(3)
    );
    expect(plan(also, day(3)).count).toBe(1);
    expect(plan(also, day(3)).history.length).toBe(2);
  });
  it('rejects blank decisions and duplicate interpretations', () => {
    expect(() => begin({}, 0, { kind: 'paper', title: '   ' })).toThrow();
    const s = update(begin(), { type: 'map', map }, day(0));
    expect(() =>
      update(s, { type: 'first', take: { mode: 'midi', notes: [] } }, day(0))
    ).toThrow();
    const first = update(s, { type: 'first', take }, day(0));
    expect(() =>
      update(first, { type: 'contrast', other: 'Lean ON the pickup!' }, day(0))
    ).toThrow();
  });
  it('keeps hidden order stable across reloads, allows replacement, and distinguishes self reports', () => {
    const notes = [
      { pitch: 60, at: 0, duration: 0.4 },
      { pitch: 65, at: 0.3, duration: 0.5 },
    ];
    const midi: Take = { mode: 'midi', notes };
    const a = update(begin(), { type: 'map', map }, day(0));
    const b = update(
      update(a, { type: 'first', take: midi }, day(0)),
      { type: 'contrast', other },
      day(0)
    );
    const c = update(b, { type: 'second', take: midi, flipped: true }, day(0));
    expect(order(JSON.parse(JSON.stringify(c.current)))).toEqual([1, 0]);
    expect(
      order(update(b, { type: 'second', take, flipped: true }, day(0)).current!)
    ).toEqual([0, 1]);
    const redo = update(c, { type: 'redo' }, day(1));
    expect(redo.current?.map).toEqual(map);
    expect(redo.current?.a).toBeUndefined();
    expect(redo.current?.b).toBeUndefined();
  });
});
it('resumes in the daily coach only when enabled, with room, off rest days and after the wait', () => {
  const independent = play(begin({ active: true }));
  const daily = (i?: State, n = 1) => ({
    settings: { ...settings, independent: i },
    now: day(n),
    reps: [],
    rows: [],
  });
  expect(planDay(daily()).lead).toBeUndefined();
  expect(planDay(daily({ active: true })).lead?.area).toBe('artistry');
  expect(planDay(daily(independent, 0)).lead).toBeUndefined();
  expect(planDay(daily(independent)).lead).toMatchObject({
    area: 'artistry',
    href: '#/artistry',
    title: 'Play before looking back',
  });
  expect(planDay(daily(independent), { minutes: 3 }).lead).toBeUndefined();
  const input = daily(independent);
  expect(
    planDay({
      ...input,
      settings: { ...input.settings, coach: adjust(undefined, day(1), { rest: true }) },
    }).mode
  ).toBe('rest');
});
it('hands off the chosen idea, personal fix and restart without app prompts', () => {
  const text = card(play().current!);
  expect(text).toContain(other);
  expect(text).toContain('Before the return');
  expect(text).toContain(rehearsal);
  expect(text).not.toContain(map.first);
});
it('rebuilds all levels from their seed and keeps used pages out of later draws', () => {
  levels.forEach((_, i) => {
    const source = drawPage(i, new Set())!;
    if (source.kind !== 'page') throw new Error();
    const score = study(source)!;
    expect(score.page.phrase).toBe(source.phrase);
    expect(score.marks.every((m) => !m.fingers && !m.hint)).toBe(true);
    const s = begin({}, 0, source);
    expect(phrases(s)).toContain(source.phrase);
    const another = drawPage(i, new Set(phrases(s)));
    if (another) expect(same(source, another)).toBe(false);
  });
});
it('excludes familiar and reserved works in both directions, and renders all bars of a whole score', async () => {
  const library = sources(settings, [], day(0));
  expect(library.works.length).toBeGreaterThan(200);
  const id = library.works[0]!;
  const independent = begin({}, 0, { kind: 'work', id, title: 'Test' });
  expect(familiar([], { ...settings, independent }).has(id)).toBe(true);
  expect(sources({ ...settings, independent }, [], day(0)).works).not.toContain(id);
  expect(sources({ ...settings, savedSongs: [id] }, [], day(0)).works).not.toContain(id);
  await load(id);
  const score = engraved(id);
  const first = score.first + 1;
  const bars: [number, number] = [first, first + 1];
  const focused = update(independent, { type: 'focus', bars }, day(0));
  const mapped = update(focused, { type: 'map', map }, day(0));
  expect(mapped.current?.bars).toEqual(bars);
  expect(() => update(mapped, { type: 'focus' }, day(0))).toThrow();
  expect(systems(id, score, bars)[0]!.page.first).toBe(first);
  expect(systems(id, score, bars).reduce((n, part) => n + part.bars, 0)).toBe(2);
  expect(systems(id, score).reduce((n, part) => n + part.bars, 0)).toBe(score.bars);
});
it('records polyphony in free time and ignores the wrong port, channel, stale events and stuck keys', () => {
  const phrase = new Phrase(100, 'one');
  function play(pitch: number, ts: number, down: boolean, channel = 1, portId = 'one') {
    return phrase.push({
      pitch,
      ts,
      down,
      event: {
        type: down ? 'on' : 'off',
        portId,
        pitch,
        channel,
        ts,
        seq: 1,
        velocity: 100,
        statusByte: 0,
        raw: [],
      },
    });
  }
  play(50, 99, true);
  play(51, 100, true, 1, 'two');
  play(60, 150, true);
  play(61, 170, true, 2);
  play(62, 200, true);
  play(60, 250, false);
  expect(phrase.finish()).toBeUndefined();
  play(62, 450, false);
  expect(phrase.finish()).toEqual({
    mode: 'midi',
    notes: [
      { pitch: 60, at: 0, duration: 0.1 },
      { pitch: 62, at: 0.05, duration: 0.25 },
    ],
  });
  expect(phrase.finish()).toBeUndefined();
  expect(new Phrase(0).push({ pitch: 60, ts: 90001, down: true })).toBe('long');
});
