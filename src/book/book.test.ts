import { Note } from 'tonal';
import { describe, expect, it } from 'vitest';
import { backing, changes, pageOf, scoreOf, voicings } from './notation.ts';
import { stageIdOf, tuneById, tunes, tunesFor } from './tunes.ts';

const midi = (name: string) => Note.midi(name)!;

describe('the tune book', () => {
  it('gives every early stage enough music, one id each', () => {
    expect(new Set(tunes.map((t) => t.id)).size).toBe(tunes.length);
    for (const [stage, least] of [
      ['notes', 6],
      ['hands', 8],
      ['shapes', 8],
      ['patterns', 8],
      ['independence', 7],
    ] as const)
      expect(tunesFor(stage).length).toBeGreaterThanOrEqual(least);
    expect(tunes.every((t) => stageIdOf(t))).toBe(true);
  });
  it.each(tunes)('$title is complete and playable', (tune) => {
    const page = pageOf(tune);
    const span = page.meter * page.unit;
    for (const staff of page.staves)
      for (let bar = 0; bar < page.level.bars; bar++) {
        const marks = page.marks.filter((m) => m.staff === staff && m.bar === bar);
        expect(marks.reduce((n, m) => n + m.length, 0)).toBe(span);
      }
    const bars = new Set(changes(tune).map((c) => c.bar)).size;
    expect(bars).toBe(page.level.bars);
    for (const m of page.marks) {
      const keys = m.names.map(midi);
      for (const key of keys) expect(key >= 36 && key <= 96).toBe(true);
      // Nothing wider than an octave under one hand.
      if (keys.length) expect(Math.max(...keys) - Math.min(...keys)).toBeLessThan(13);
      if (m.fingers) expect(m.fingers).toHaveLength(m.names.length);
    }
    const score = scoreOf(page);
    for (const step of score.steps) {
      expect(new Set(step.keys).size).toBe(step.keys.length);
      // Neither hand asks for a key the other is still holding.
      expect(step.keys.some((k) => step.continuing.includes(k))).toBe(false);
    }
    for (const bar of Array(page.level.bars).keys()) {
      const pitches = (staff: string) =>
        page.marks
          .filter((m) => m.staff === staff && m.bar === bar)
          .flatMap((m) => m.names.map(midi));
      const upper = pitches('treble');
      const under = pitches('bass');
      if (upper.length && under.length)
        expect(Math.max(...under)).toBeLessThan(Math.min(...upper));
    }
  });
  it('plays its own part under a one-handed tune, out of the way', () => {
    for (const tune of tunes.filter((t) => pageOf(t).staves.length === 1)) {
      const page = pageOf(tune);
      const own = scoreOf(page).sounds.map((n) => n.pitch);
      const other = backing(tune, page, 90).map((n) => n.pitch);
      expect(other.length).toBeGreaterThan(0);
      if (page.staves[0] === 'treble')
        expect(Math.max(...other)).toBeLessThan(Math.min(...own));
      else expect(Math.min(...other)).toBeGreaterThan(Math.max(...own));
    }
  });
  it('moves the left hand as little as it can', () => {
    expect(voicings(['C', 'F', 'G7', 'C'], 41, 59)).toEqual([
      ['C3', 'E3', 'G3'],
      ['C3', 'F3', 'A3'],
      ['B2', 'F3', 'G3'],
      ['C3', 'E3', 'G3'],
    ]);
  });
  it('writes real key signatures and compound time', () => {
    expect(pageOf(tuneById('happy-birthday')!).signature).toBe(-1);
    expect(pageOf(tuneById('canon')!).signature).toBe(2);
    expect(pageOf(tuneById('greensleeves')!).signature).toBe(0);
    expect(pageOf(tuneById('drunken-sailor')!).signature).toBe(0);
    expect(pageOf(tuneById('morning-mood')!)).toMatchObject({ meter: 2, unit: 6 });
  });
  it('says which bar is wrong when a tune doesn’t add up', () => {
    expect(() =>
      pageOf({ ...tuneById('mary')!, title: 'Short', right: 'C4 D4 | C4w' })
    ).toThrow('Short: bar 1 has 8 of 16');
  });
});
it('prints a finger for each new left-hand root', () => {
  const fingers = scoreOf(pageOf(tuneById('mary-two')!)).marks.flatMap((m) =>
    m.staff === 'bass' && m.fingers ? [m.names[0] + ' ' + m.fingers] : []
  );
  expect(fingers).toEqual(['C3 2', 'G2 5']);
});
