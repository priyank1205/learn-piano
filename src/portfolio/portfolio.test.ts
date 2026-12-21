import { expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type SessionRow } from '../store/types.ts';
import { Rehearsal } from '../daily/music.ts';
import { lessons } from '../improv/lessons.ts';
import { setupFor } from '../improv/score.ts';
import { original, songIds } from '../song/catalog.ts';
import { isCourse } from '../song/course/plan.ts';
import { timedScore } from '../song/course/music.ts';
import { dailyPlace } from '../song/skills/progress.ts';
import { gradeSequence } from '../grade/sequence.ts';
import { decodeMessage } from '../midi.ts';
import {
  archive,
  entry,
  material,
  baseline,
  canSlice,
  earlier,
  excerpt,
  firstBar,
  countBars,
} from './model.ts';
import {
  freeTrace,
  captureTimed,
  performanceOf,
  type Change,
  type Feedback,
} from './capture.ts';
import { changeSince, coach } from './coach.ts';

const settings = { ...DEFAULT_SETTINGS, firstRunAt: 0 };
const selection = { ...firstBar('fur-elise'), to: 2 };
const today = new Date(2026, 3, 6, 12).getTime();
const day = 86400000;
function perform(ts = today, wrong: number[] = []) {
  const hand = new Rehearsal();
  const { steps } = material(selection);
  for (const [i, cue] of steps.entries()) {
    const at = 100 + 500 * i;
    for (const pitch of [...(wrong.includes(i) ? [61] : []), ...cue.keys]) {
      const time = pitch === 61 ? at - 100 : at;
      hand.play({ pitch, down: true, ts: time }, cue, false);
      hand.release(pitch, time + 75);
    }
  }
  expect(hand.cursor).toBe(steps.length);
  const take = hand.take();
  return performanceOf(selection, take, freeTrace(hand, steps, take), 60, 'midi', ts);
}
it('uses the score pickup, the correct keyboard and resting hands', () => {
  expect(material(selection).steps.slice(0, 3)).toMatchObject([
    { at: 0, keys: [76] },
    { at: 0.5, keys: [75] },
    { at: 1, keys: [76] },
  ]);
  const peak = { ...selection, from: 101, to: 101 };
  const written = material({ ...peak, compact: false });
  expect(material(peak).example.map((n) => n.pitch)).toEqual(
    written.example.map((n) => n.pitch - 12)
  );
  expect(material({ ...selection, to: 1, part: 'left' }).steps).toHaveLength(0);
});
it('offers a playable part and matching example across the entire catalogue', () => {
  for (const song of songIds) {
    for (const full of isCourse(song) ? [false, true] : [false]) {
      const to = countBars(song, full);
      for (const part of ['left', 'right', 'together'] as const) {
        const m = material({ ...firstBar(song), to, full, part });
        expect(m.steps.length).toBeGreaterThan(0);
        expect(
          m.steps.every(
            (t) =>
              t.at >= 0 && t.at < m.beats && t.keys.length && t.bar >= 1 && t.bar <= to
          )
        ).toBe(true);
        expect(
          m.example.every(
            (n) => n.at >= 0 && n.duration > 0 && n.pitch >= 36 && n.pitch <= 96
          )
        ).toBe(true);
        expect(m.steps.flatMap((t) => t.keys.toSorted((a, b) => a - b))).toEqual(
          m.example
            .toSorted((a, b) => a.at - b.at || a.pitch - b.pitch)
            .map((n) => n.pitch)
        );
      }
    }
  }
});
it('keeps a correction in its actual bar including the release, even after a pause', () => {
  const p = perform(today, [8]);
  expect(p.trace.faults).toMatchObject([
    { kind: 'wrong', bar: 2, step: 1, played: [61], expected: [69] },
  ]);
  const second = excerpt(entry(p), 2);
  expect(second.map((n) => n.pitch)).toEqual([61, 69, 60, 64, 69]);
  expect(second[0]!.at).toBe(0);
  expect(second.at(-1)!.duration).toBeCloseTo(0.075);
  const h = new Rehearsal();
  h.record({ pitch: 60, down: true, ts: 100 }, false);
  h.suspend(350);
  h.suspend(1350);
  h.resume(5350);
  h.record({ pitch: 62, down: true, ts: 5700 }, false);
  expect(h.take().notes).toMatchObject([{ at: 0, duration: 0.25 }, { at: 0.6 }]);
  expect(h.take().spanMs).toBe(600);
});
it('respects written note lengths and describes unexpected space without timing grades', () => {
  const h = new Rehearsal();
  const steps = [0, 1, 4, 5, 6, 7].map((at) => ({ bar: 1, at, keys: [60] }));
  for (const cue of steps) {
    const ts = cue.at * 500;
    h.play({ pitch: 60, down: true, ts }, cue, false);
    h.release(60, ts + 100);
  }
  const t = h.take();
  expect(freeTrace(h, steps, t).faults).toEqual([]);
  t.notes.at(-1)!.at += 1;
  expect(freeTrace(h, steps, t).faults).toMatchObject([
    { kind: 'gap', step: 6, ms: 1000 },
  ]);
  expect(freeTrace(h, steps, t).onTime).toBeUndefined();
});
const steps: Change[] = [
  { at: 0, bar: 1, keys: [60] },
  { at: 1, bar: 1, keys: [62] },
  { at: 2, bar: 2, keys: [64, 67] },
  { at: 3, bar: 2, keys: [69] },
];
function timed(notes: [number, number][]) {
  const spec = timedScore('fur-elise', { steps }, 60, 2000, 60);
  const events = notes
    .flatMap(([pitch, on]) => [on, on + 100].map((ts, i) => ({ pitch, ts, i })))
    .sort((a, b) => a.ts - b.ts)
    .map(({ pitch, ts, i }, seq) =>
      decodeMessage([i ? 128 : 144, pitch, 100], ts, {
        portId: 'test',
        seq,
        now: () => ts,
      })!
    );
  return captureTimed(
    steps,
    events,
    gradeSequence(events, spec).perEvent,
    2000,
    6000,
    60
  );
}
it('excludes count-in notes and keeps a chord across the bar line together under the shared timing grade', () => {
  const p = timed([
    [72, 1000],
    [60, 2000],
    [64, 3000],
    [64, 3970],
    [67, 4010],
    [69, 5160],
  ])!;
  expect(p.trace.bars).toEqual([1, 1, 2, 2, 2]);
  expect(p.take.notes.map((n) => n.pitch)).toEqual([60, 64, 64, 67, 69]);
  expect(p.trace.onTime).toBe(2);
  expect(p.trace.faults).toMatchObject([
    { kind: 'wrong', bar: 1, step: 2 },
    { kind: 'late', bar: 2, step: 2, ms: 160 },
  ]);
  expect(p.take.corrections).toBe(2);
});
it('rejects silence and fragments but retains a missed change in a played passage', () => {
  expect(timed([])).toBeUndefined();
  expect(
    timed([
      [60, 2000],
      [62, 3000],
    ])
  ).toBeUndefined();
  const take = timed([
    [60, 2000],
    [64, 4000],
    [67, 4020],
    [69, 5000],
  ])!;
  expect(take.trace.faults).toMatchObject([{ kind: 'missing', bar: 1, step: 2 }]);
});
it('compares matching passages and defaults to a different day with matching help', () => {
  const p = perform();
  const now = entry(p);
  const yesterday = entry(perform(today - day, [0]));
  const previous = entry(perform(today - 2000));
  const other = [
    entry({ ...p, source: 'screen' }),
    ...[{ compact: false }, { full: false }, { from: 2 }, { part: 'left' as const }].map(
      (s) => entry({ ...p, selection: { ...p.selection, ...s } })
    ),
  ];
  const choices = earlier([now, previous, ...other, yesterday], now);
  expect(choices).toEqual([previous, yesterday]);
  expect(baseline(choices, now)).toEqual(yesterday);
  expect(changeSince(yesterday, now)).toContain('1 fewer correction');
  const assisted = { ...now, take: { ...now.take, assisted: true } };
  expect(changeSince(assisted, now)).toContain('Compare by ear');
  expect(
    changeSince({ ...now, timed: true, bpm: 69 }, { ...now, timed: true })
  ).toContain('Compare by ear');
});
const note: Feedback = {
  id: 'note',
  entry: perform(today - day).id,
  source: 'teacher',
  ts: today,
  text: 'Hold the last A.',
  bar: 2,
  next: true,
};
it('prioritises an open teacher comment, then a recurring change over a one-off mistake', () => {
  const e = entry(perform(today, [1, 8]));
  const past = [entry(perform(today - day, [8]))];
  expect(coach(e, past, [note]).observation).toBe(note.text);
  const focus = coach(e, past, [{ ...note, done: true }]);
  expect(focus.heading).toBe('Bar 2 · Change 1');
  expect(focus.observation).toContain('A4');
  expect(focus.observation).toContain('1 recent take');
  expect(coach(entry(perform()), past, []).bar).toBeUndefined();
});
it('imports earlier short songs, daily pairs and improv with honest replay boundaries', () => {
  const short = { ...firstBar(original), part: 'together' as const, to: 8 };
  const take = { ...perform().take, notes: material(short).example };
  const daily = {
    performance: { skill: 'keys', alternate: false, first: take, latest: take },
    phrases: 1,
  };
  const rows = [
    {
      id: 'old',
      startTs: 100,
      song: { id: original, bpm: 60, completed: [], performance: { timed: false, take } },
    },
    { id: 'day', startTs: 200, daily },
  ] as SessionRow[];
  const setup = setupFor(lessons[0]!);
  const items = archive(
    {
      ...settings,
      improv: {
        takes: [
          {
            ts: 300,
            source: 'screen',
            setup,
            notes: [{ pitch: 60, beat: 0, length: 1 }],
          },
        ],
      },
    },
    rows
  );
  expect(items.map((t) => t.kind)).toEqual(['improv', 'daily', 'daily', 'piece']);
  expect(earlier(items, items[1]!)).toEqual([items[2]]);
  expect(canSlice(items[3]!)).toBe(true);
  take.notes[0]!.pitch = 21;
  expect(canSlice(archive(settings, rows).at(-1)!)).toBe(false);
});
it('returns to a saved MIDI focus in daily practice while respecting goals and recency', () => {
  const p = perform(today - day, [0]);
  const rows = [
    { id: 'play', startTs: p.ts - 1000, endTs: p.ts, studies: [{ performance: p }] },
  ] as SessionRow[];
  expect(dailyPlace(settings, rows, today)?.bar).toBe(1);
  expect(
    dailyPlace({ ...settings, portfolio: { notes: [note] } }, rows, today)
  ).toMatchObject({ song: selection.song, bar: 2, side: 'right', full: true });
  expect(dailyPlace({ ...settings, songGoal: original }, rows, today)?.song).toBe(
    original
  );
  expect(dailyPlace(settings, rows, today - 2 * day)).toBeUndefined();
  expect(
    dailyPlace(
      { ...settings, portfolio: { sketches: [{ ...p, source: 'screen' }] } },
      [],
      today
    )
  ).toBeUndefined();
});
it('compares an isolated bar independently of the rest of the performance', () => {
  const first = entry(perform(today - day, [0, 8]));
  const next = entry(perform(today, [0]));
  expect(changeSince(first, next, 1)).toContain('Same number');
  expect(changeSince(first, next, 2)).toContain('1 fewer correction');
});
it('shares the recurring practice target with the daily coach across retakes', () => {
  const rows = [perform(today - day, [8]), perform(today, [0, 8])].map((p) => ({
    startTs: p.ts - 1000,
    endTs: p.ts,
    studies: [{ performance: p }],
  })) as SessionRow[];
  expect(dailyPlace(settings, rows, today)?.bar).toBe(2);
  const focus = { ...note, bar: 1, ts: today - 1000 };
  expect(
    dailyPlace({ ...settings, portfolio: { notes: [focus] } }, rows, today)?.bar
  ).toBe(1);
  expect(
    dailyPlace(
      { ...settings, portfolio: { notes: [{ ...focus, done: true }] } },
      rows,
      today
    )?.bar
  ).toBe(2);
});
it('offers a precise slower click for a timing problem', () => {
  const r = timed([
    [60, 2000],
    [62, 3160],
    [64, 4000],
    [67, 4020],
    [69, 5000],
  ])!;
  const p = entry(performanceOf(selection, r.take, r.trace, 60, 'midi', today));
  const advice = coach(p, [], []);
  expect(advice.observation).toContain('160 ms late');
  expect(advice.slowerBeat).toBe(48);
  expect(advice.action).toContain('48 bpm');
});
