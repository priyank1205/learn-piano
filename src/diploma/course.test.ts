import { it, expect } from 'vitest';
import { load, engraved } from '../lesson/score';
import { drillFor, parse } from '../lesson/drills';
import { arrangement } from '../reading/music';
import { sectionPage, wholePage } from '../lesson/music';
import { works } from './course';
import { courses } from '../song/course/plan';

it.each(works)(
  '$id covers all bars with playable exercises',
  async (w) => {
    await load(w.id);
    const sc = engraved(w.id);
    expect(sc.bars).toBe(courses[w.id].bars);
    expect(w.sections[0]?.from).toBe(1);
    expect(w.sections.at(-1)?.to).toBe(sc.bars);
    const whole = arrangement(wholePage(w, w.name));
    const steps = whole.steps;
    expect(steps.every((s) => s.keys.every((k) => k >= 36 && k <= 96))).toBe(true);
    expect(
      new Set(steps.map((s) => Math.floor((s.at + 0.00001) / whole.page.meter))).size
    ).toBe(sc.bars);
    const gaps = steps.slice(1).map((s, i) => s.at - steps[i]!.at);
    expect(gaps.every((n) => n > 0)).toBe(true);
    expect(Math.max(...steps.map((s) => s.keys.length))).toBeLessThanOrEqual(10);
    expect(w.sections.some((s) => s.from <= w.recover && w.recover <= s.to)).toBe(true);
    expect(new Set(w.sections.map((s) => s.id)).size).toBe(w.sections.length);
    for (const [i, s] of w.sections.entries()) {
      expect(s.from).toBe(i ? w.sections[i - 1]!.to + 1 : 1);
      const page = sectionPage(w, s);
      for (const part of ['treble', 'bass', 'both'] as const)
        expect(arrangement(page, part).steps.length, s.title + part).toBeGreaterThan(1);
      for (const d of s.spots.flatMap((s) => s.drills)) {
        const drill = drillFor(w, d);
        const a = arrangement(drill.page, drill.part);
        expect(a.steps.length, JSON.stringify(d)).toBeGreaterThan(1);
        expect(
          a.steps.every((s) => s.keys.length && s.keys.every((k) => k >= 36 && k <= 96))
        ).toBe(true);
        expect(parse(String(d)).to).toBeLessThanOrEqual(s.to);
      }
    }
  },
  15000
);
