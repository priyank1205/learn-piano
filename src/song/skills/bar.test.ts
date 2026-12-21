import { describe, it, expect } from 'vitest';
import { keyboardRange } from '../../curriculum/check.ts';
import { DEFAULT_SETTINGS } from '../../store/types.ts';
import { SongFlow } from '../flow.ts';
import { barOf } from '../score.ts';
import { piece, songIds } from '../catalog.ts';
import { courses, isCourse } from '../course/plan.ts';
import { studyBar, playNotes, newEnding } from './bar.ts';
import { Attempt, callAndResponse } from './attempt.ts';
import {
  barUrl,
  linkedBar,
  dailyPlace,
  latestBar,
  locationKey,
  remember,
  suggested,
  type Point,
} from './progress.ts';

const first: Point = {
  song: 'fur-elise',
  bar: 1,
  full: true,
  compact: true,
  side: 'right',
};
it('links a daily recap to the exact hand and edition, and rejects invalid bar numbers', () => {
  for (const point of [
    first,
    { ...first, bar: 101, compact: false },
    { ...first, bar: 8, full: false, side: 'left' as const },
  ]) {
    const params = new URLSearchParams(barUrl(point).split('?')[1]);
    expect(linkedBar(point.song, params)).toEqual(point);
  }
  for (const params of [
    'bar=0',
    'bar=126',
    'bar=2.5',
    'bar=9&edition=easy',
    'bar=NaN',
    '',
  ]) {
    expect(linkedBar(first.song, new URLSearchParams(params))).toBeUndefined();
  }
});
const opening = studyBar(first);
const now = new Date(2026, 1, 5, 10).getTime();

describe('the same bar across four skills', () => {
  it('includes the two-note pickup and respects the easier arrangement', () => {
    expect(opening.pitches).toEqual([76, 75, 76, 75, 76, 71, 74, 72]);
    expect(opening.both).toBe(false);
    expect(opening.echo.map((n) => n.pitch)).toEqual([76, 75, 76]);
    expect(opening.theory.pitches).toEqual([76, 75, 76]);
    expect(opening.theory.why).toContain('D♯');
    expect(opening.line.slice(0, 3).map((t) => t.at)).toEqual([-1, -0.5, 0]);
    expect(playNotes(opening.echo, 60).map((t) => t.at)).toEqual([0, 0.5, 1]);
    expect(studyBar({ ...first, side: 'left' }).point.side).toBe('right');
    const easy = studyBar({ ...first, full: false, side: 'left' });
    expect(easy.pitches[0]).toBe(52);
    expect(easy.both).toBe(true);
  });
  it('traces real triads, the left-hand pedal point, octave adaptation and descent', () => {
    const bar = (n: number) => studyBar({ ...first, bar: n });
    expect(bar(2).theory).toMatchObject({
      pitches: [57, 60, 64],
      why: expect.stringContaining('A minor'),
    });
    expect(bar(3).theory).toMatchObject({
      pitches: [64, 68, 71],
      why: expect.stringContaining('G♯'),
    });
    const bass = studyBar({ ...first, bar: 82, side: 'left' });
    expect(bass.theory.why).toContain('pedal point');
    expect(bass.theory.pitches).toEqual([45, 45, 45]);
    expect(bar(82).reduced).toBe(true);
    const written = studyBar({ ...first, bar: 101, compact: false });
    expect(Math.max(...written.pitches)).toBe(100);
    expect(written.pitches.map((n) => n - 12)).toEqual(bar(101).pitches);
    expect(bar(102).theory.pitches).toEqual([94, 93, 92]);
    expect(bar(102).flats).toBe(true);
    expect(bar(103).theory.title).toContain('chromatic');
  });
  for (const song of songIds) {
    it(
      'has a playable line, theory task and changed ending in every bar of ' + song,
      () => {
        const editions = [{ full: false, compact: true, bars: piece(song).bars.length }];
        if (isCourse(song))
          for (const compact of [true, false])
            editions.push({ full: true, compact, bars: courses[song].bars });
        for (const { full, compact, bars } of editions)
          for (let bar = 1; bar <= bars; bar++)
            for (const side of ['left', 'right'] as const) {
              const study = studyBar({ song, full, compact, side, bar });
              const label = locationKey(study.point);
              const { notes, pitches, line, echo, theory, palette } = study;
              expect(line.length, label).toBeGreaterThan(0);
              expect(
                notes.every((t) => t.duration > 0 && Number.isFinite(t.at)),
                label
              ).toBe(true);
              expect(echo, label).toEqual(line.slice(0, study.opening ? 3 : 4));
              const voice = notes.filter((n) => n.side === study.point.side);
              expect(line.length, label).toBe(new Set(voice.map((n) => n.at)).size);
              expect(
                line.every((n, i) => voice.includes(n) && (!i || n.at > line[i - 1]!.at)),
                label
              ).toBe(true);
              const changed = newEnding(line, 1);
              expect(changed.slice(0, -1), label).toEqual(line.slice(0, -1));
              expect(changed.at(-1)!.pitch, label).not.toBe(pitches.at(-1));
              expect(palette.length, label).toBeGreaterThanOrEqual(2);
              expect(theory.pitches.length, label).toBeGreaterThan(0);
              expect(theory.prompt + theory.why, label).not.toMatch(/NaN|undefined/);
              const keys = [
                ...pitches,
                ...palette,
                ...theory.pitches,
                changed.at(-1)!.pitch,
              ];
              expect(
                keys.every(
                  (p) =>
                    Number.isInteger(p) &&
                    p >= (compact ? 36 : 21) &&
                    p <= (compact ? 96 : 108)
                ),
                label
              ).toBe(true);
              const { range } = keyboardRange(Math.min(...keys), Math.max(...keys));
              expect(
                keys.every((p) => p >= range[0] && p <= range[1]),
                label
              ).toBe(true);
            }
      }
    );
  }
});

it('plays a picked second bar before the whole phrase and only credits the full phrase', () => {
  const flow = new SongFlow(0, 72, true, 'fur-elise');
  flow.fromBar(6, 'left');
  expect(flow.stage).toBe(7);
  expect(flow.singleBar).toBe(true);
  expect(flow.steps.every((step) => barOf(step) === 1)).toBe(true);
  const play = () => {
    let ts = 100;
    for (const step of flow.steps)
      for (const pitch of step.keys) {
        flow.key({ pitch, down: true, ts });
        flow.key({ pitch, down: false, ts: ts + 100 });
        ts += 500;
      }
  };
  play();
  expect(flow.result).toBe('change');
  flow.next();
  expect(flow.isolated).toBe(false);
  expect(flow.singleBar).toBe(false);
  expect(flow.stage).toBe(7);
  expect(barOf(flow.steps[0]!)).toBe(0);
  play();
  expect(flow.result).toBe('part');
});

function hit(a: Attempt, pitch: number, ts = 50) {
  a.key({ down: true, pitch, ts });
  a.key({ down: false, pitch, ts: ts + 120 });
}
it('waits for the sound, corrects the direction and keeps the same target after a slip', () => {
  const a = new Attempt(opening, 'ear');
  hit(a, 76);
  expect(a.cursor).toBe(0);
  a.hear();
  hit(a, 76);
  hit(a, 74);
  expect(a.message).toContain('too low');
  expect(a.next).toBe(75);
  expect(a.evidence(now)).toBeUndefined();
  hit(a, 75);
  hit(a, 76);
  expect(a.evidence(now)).toEqual({ helped: true, ts: now, misses: 1, listens: 1 });
});
it('distinguishes a new ending from a guided reading and does not overwrite the score', () => {
  const reading = new Attempt(opening, 'reading', 1);
  expect(reading.target.at(-1)).toBe(74);
  expect(opening.pitches.at(-1)).toBe(72);
  for (const p of reading.target) hit(reading, p);
  expect(reading.evidence(now)).toMatchObject({ fresh: true, helped: false });
  const guided = new Attempt(opening, 'reading');
  guided.guide();
  guided.guide();
  for (const p of guided.target) hit(guided, p);
  expect(guided.evidence(now)?.helped).toBe(true);
});
it('leaves room for a reply, cuts out pauses and keeps its rhythm on playback', () => {
  const a = new Attempt(opening, 'improv');
  a.finish(0);
  expect(a.finished).toBe(false);
  a.key({ pitch: 76, down: true, ts: 100 });
  a.suspend(300);
  hit(a, 60, 400);
  a.resume(60300);
  hit(a, 75, 60600);
  hit(a, 71, 60800);
  a.finish(61100);
  expect(a.take.map((n) => n.at)).toEqual([0, 0.5, 0.7]);
  expect(a.take[0]?.duration).toBeCloseTo(0.2);
  expect(a.feedback).toContain('changed note 3');
  expect(a.evidence(now)?.take).toEqual(a.take);
  const call = playNotes(opening.line, 90);
  const both = callAndResponse(call, a.take);
  expect(both.slice(0, call.length)).toEqual(call);
  expect(both[call.length]!.at).toBeGreaterThan(call.at(-1)!.at + call.at(-1)!.duration);
  expect(both.at(-1)!.at - both[call.length]!.at).toBeCloseTo(0.7);
});
it('keeps work separate by hand, score, keyboard range and skill and returns to assisted work tomorrow', () => {
  const entry = { ts: now, misses: 1, helped: true, listens: 1 };
  const h = remember(undefined, first, 'ear', entry);
  const h2 = remember(h, first, 'reading', {
    ...entry,
    ts: now + 1,
    helped: false,
    misses: 0,
  });
  const h3 = remember(h2, { ...first, bar: 2, side: 'left' }, 'theory', {
    ...entry,
    ts: now + 2,
  });
  const work = h3[locationKey(first)]!.work;
  expect(h[locationKey(first)]!.work.reading).toBeUndefined();
  expect(latestBar(h3, first)).toMatchObject({ bar: 2, side: 'left' });
  expect(latestBar(h3, { ...first, full: false })).toBeUndefined();
  expect(latestBar(h3, { ...first, compact: false })).toBeUndefined();
  expect(suggested(work, now + 3)).toBe('theory');
  expect(suggested(work, now + 86400000)).toBe('ear');
  const settings = { ...DEFAULT_SETTINGS, firstRunAt: now - 86400000, barPractice: h3 };
  expect(dailyPlace(settings, [], now + 3)).toMatchObject({ bar: 2, side: 'left' });
  expect(dailyPlace(settings, [], now)).toEqual(first);
  expect(dailyPlace({ ...settings, songGoal: 'arabesque' }, [], now + 3)).toMatchObject({
    song: 'arabesque',
    full: true,
    bar: 1,
  });
});
