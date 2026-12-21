import { describe, it, expect } from 'vitest';
import { Note } from 'tonal';
import { keyboardRange } from '../curriculum/check.ts';
import { journey } from '../curriculum/progress.ts';
import { Rehearsal } from '../daily/music.ts';
import { decodeMessage } from '../midi.ts';
import { DAY_MS, type SessionRow } from '../store/index.ts';
import { build, physicalMatch } from './check.ts';
import { independent, topics, theoryPlan, type Check, type Id } from './course.ts';
import { bounds, notesOf, studyOf, pc, pretty } from './music.ts';
import { arrangement, opening, validDraft, numerals } from './studio.ts';
import { circle } from './tonality.ts';

const get = (id: Id, v = 0) =>
  build(
    topics.find((t) => t.id === id)!,
    v
  );
const event = (pitch: number, seq: number, ts: number, down = true) =>
  decodeMessage([down ? 144 : 128, pitch, down ? 100 : 64], ts, {
    portId: 'test',
    seq,
    now: () => ts,
  })!;
describe('Every theory lesson', () => {
  it.each(topics)(
    '$title has fair choices, playable audio and a solvable transfer',
    (topic) => {
      for (let i = 0; i < 12; i++) {
        const lesson = build(topic, i);
        expect(new Set(lesson.choices.map(pretty)).size).toBe(3);
        expect(lesson.choices).toContain(lesson.correct);
        expect(JSON.stringify(lesson)).not.toContain('undefined');
        expect(lesson.task).toBeTruthy();
        const board = keyboardRange(...bounds(topic.id, lesson));
        for (const cells of [...lesson.pair.map((c) => c.cells), lesson.target]) {
          const clip = notesOf(cells, 80, !!lesson.rhythm);
          expect(clip.notes.length).toBeGreaterThan(0);
          expect(
            clip.notes.every(
              (n) =>
                n.pitch >= 36 &&
                n.pitch <= 96 &&
                n.duration > 0 &&
                n.at >= 0 &&
                (board.bindings[n.pitch] || (lesson.rhythm && n.pitch === 43))
            )
          ).toBe(true);
          expect(clip.starts).toHaveLength(cells.length);
        }
        if (lesson.rhythm) {
          expect(lesson.rhythm.map((x) => x === 'x')).toEqual(
            lesson.target.map((c) => !!c.notes.length)
          );
          continue;
        }
        const { steps } = studyOf(lesson.target);
        const screen = new Rehearsal();
        const piano = new Rehearsal();
        for (const [idx, s] of steps.entries()) {
          expect(new Set(s.keys).size).toBe(s.keys.length);
          expect(s.keys.length).toBeGreaterThan(0);
          const raw = s.keys.map((key, j) => event(key, j, 4000 + idx * 800 + j * 10));
          expect(physicalMatch(lesson, idx, raw, topic.id)).toBe(true);
          for (const e of raw) {
            screen.play({ pitch: e.pitch, ts: e.ts, down: true }, s, true, false, true);
            piano.play({ pitch: e.pitch, ts: e.ts, down: true }, s, false, false, true);
          }
          for (const e of raw) piano.release(e.pitch, e.ts + 320);
        }
        expect(screen.cursor).toBe(steps.length);
        expect(piano.cursor).toBe(steps.length);
      }
    }
  );
});
it('teaches real notes, intervals, dominant resolution, inversions and voice leading', () => {
  expect(studyOf(get('middle').target).steps.map((s) => s.keys)).toEqual([[60], [72]]);
  expect(get('half').target.map((c) => c.notes[0])).toEqual(['B3', 'C4']);
  expect(get('triad').target[0]!.notes).toEqual(['C4', 'E4', 'G4']);
  expect(get('invert').target[0]!.notes).toEqual(['E4', 'G4', 'C5']);
  expect(get('turn', 3).target.map((c) => c.notes)).toEqual([
    ['F4', 'C5'],
    ['F4', 'B4'],
    ['E4', 'B4'],
  ]);
  expect(get('dominant', 3).target.map((c) => c.notes)).toEqual([
    ['B3', 'F4'],
    ['C4', 'E4'],
  ]);
  expect(get('secondary', 3).target[0]!.notes).toEqual(['D4', 'F#4', 'A4', 'C5']);
  expect(
    physicalMatch(
      get('triad'),
      0,
      [event(60, 1, 2100), event(63, 2, 2120), event(67, 3, 2130)],
      'triad'
    )
  ).toBe(false);
});
it('keeps held notes distinct from rests and preserves the compound pulse', () => {
  const duration = (id: Id) => notesOf(get(id).pair[1].cells, 60).notes[0]!.duration;
  expect(duration('length')).toBeCloseTo(2 * duration('space'));
  const six = notesOf(get('compound').target, 60, true);
  expect(six.notes.filter((n) => n.pitch === 43).map((n) => n.at)).toEqual([0, 1]);
  expect(six.length).toBeCloseTo(2);
});
it('writes all voicings and melody degrees in twelve keys without crossing or out-of-range pitches', () => {
  for (const key of circle) {
    for (const idx of numerals.keys()) {
      const draft = {
        ...opening,
        key,
        chords: [idx, idx, idx, idx],
        tune: [1, 2, 3, 4, 5, 6, 7, 8],
      };
      const { bars, melody, cells } = arrangement(draft);
      expect(melody.map(pc)[0]).toBe(key);
      expect(new Set(melody.map(pc)).size).toBe(7);
      expect(bars[0]!.tones.every((n) => Note.midi(n)! < Note.midi(key + '4')!)).toBe(
        true
      );
      const clip = notesOf(cells, 60);
      expect(clip.length).toBe(16);
      expect(clip.notes.every((n) => n.pitch >= 36 && n.pitch <= 96)).toBe(true);
    }
  }
  expect(validDraft(opening)).toBe(true);
  expect(validDraft({ ...opening, tune: [0, 2] })).toBe(false);
  expect(validDraft({ ...opening, key: 'bad' })).toBe(false);
});
it('tracks the unfinished step and separates assisted work from delayed recall', () => {
  const ts = Date.now();
  const check: Check = {
    id: 'middle',
    ts,
    variant: 0,
    source: 'screen',
    prediction: 'first',
    helped: false,
    mistakes: 0,
  };
  expect(theoryPlan(undefined, [], ts).next.index).toBe(0);
  expect(
    theoryPlan({ pending: { id: 'triad', ts, variant: 2, prediction: 'first' } }, [], ts)
      .next.topic.id
  ).toBe('triad');
  for (const patch of [
    { helped: true },
    { mistakes: 1 },
    { prediction: 'retry' as const },
    { prediction: 'shown' as const },
  ]) {
    const guided = { ...check, ...patch };
    expect(independent(guided)).toBe(false);
    expect(theoryPlan({ checks: [guided] }, [], ts).completed).toBe(0);
  }
  const state = { checks: [check] };
  expect(theoryPlan(state, [], ts).next.index).toBe(1);
  expect(theoryPlan(state, [], ts + DAY_MS).review?.topic.id).toBe('middle');
  const rows = [
    {
      studies: [
        {
          key: 'theory/middle',
          ts: ts + DAY_MS,
          theory: { ...check, source: 'midi', ts: ts + DAY_MS, variant: 1 },
          result: 'pass',
        },
      ],
    },
  ] as SessionRow[];
  expect(theoryPlan(state, rows, ts + DAY_MS * 2).review).toBeUndefined();
  expect(theoryPlan(state, rows, ts + DAY_MS * 4).review?.days).toBe(2);
  expect(journey({}, rows, ts + DAY_MS * 4).completed.size).toBe(0);
});
