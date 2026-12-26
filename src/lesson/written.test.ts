import { it, expect } from 'vitest';
import { taught } from './pieces/index.ts';
import { engraved, load, writtenScore, pageOf } from './score.ts';
import { pitch } from '../curriculum/patterns.ts';
import { passage } from '../song/course/music.ts';
import { works } from '../diploma/course.ts';
import { arrangement } from '../reading/music.ts';
import { courses } from '../song/course/plan.ts';
import { wholePage } from './music.ts';
for (const piece of [...taught, ...works]) {
  const { id } = piece;
  it(
    'checks both copies of ' + id,
    async () => {
      await load(id);
      const e = engraved(id);
      const base = JSON.stringify(e.marks);
      const w = await writtenScore(id, e);
      expect(w.first).toBe(e.first);
      expect(w.bars).toBe(e.bars);
      expect(JSON.stringify(e.marks)).toBe(base);
      const full = passage(id, { from: 1, to: courses[id].bars }, 'together', false);
      const all = arrangement(wholePage(piece, 'test', w));
      const outside = (n: number) => n < 36 || n > 96;
      const real = full.steps.flatMap((s) => s.keys.filter(outside));
      const used = all.steps.flatMap((s) => s.keys.filter(outside));
      expect(used.sort(), id).toEqual(real.sort());
      for (const bar of e.moved) {
        const score = arrangement(pageOf(id, bar, bar, '', w));
        const original = passage(id, { from: bar, to: bar }, 'together', false);
        // A single bar reattacks a tie that began on an earlier page.
        // Check each newly required octave *with* its other sounding key.
        const pairs = (keys: number[]) =>
          keys
            .filter((k) => outside(k))
            .map((k) => [k, keys.includes(k + (k < 24 ? 24 : k < 36 ? 12 : -12))]);
        const wanted = original.steps.flatMap((s) => pairs(s.keys));
        expect(
          score.steps.flatMap((s) => pairs(s.keys)),
          id + ' bar ' + bar
        ).toEqual(expect.arrayContaining(wanted));
        if (id === 'fur-elise')
          expect(score.steps.map((s) => s.keys)).toEqual(
            original.steps.map((s) => s.keys.toSorted((a, b) => a - b))
          );
        expect(
          score.steps.some((s) => s.keys.some(outside)),
          id + ':' + bar
        ).toBe(true);
        for (const m of w.marks[bar - w.first]!)
          for (const name of m.names)
            expect(pitch(name) >= 21 && pitch(name) <= 108).toBe(true);
      }
    },
    15000
  );
}
