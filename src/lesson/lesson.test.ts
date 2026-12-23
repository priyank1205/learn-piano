import { describe, expect, it } from 'vitest';
import { pitch } from '../curriculum/patterns.ts';
import { arrangement } from '../reading/music.ts';
import { courses } from '../song/course/plan.ts';
import { passage as notesOf } from '../song/course/music.ts';
import { drillFor } from './drills.ts';
import { repeats, sectionPage, spotFor, wholePage } from './music.ts';
import { setPieces, taught, taughtPiece } from './pieces/index.ts';
import { pass, passed, speedOf } from './plan.ts';
import { engraved, isEngraved } from './score.ts';

const named = taught.map((p) => [p.id, p] as const);
const elise = taughtPiece('fur-elise')!;

it('climbs RCM Levels 4 to 10 without a gap, two a stage', () => {
  const levels = Object.values(setPieces).map((all) => [
    ...new Set(all.map((p) => p.level)),
  ]);
  expect(levels).toEqual([[4, 5], [6, 7], [8, 9], [10]]);
  for (const level of [4, 5, 6, 7, 8, 9, 10]) {
    const here = taught.filter((p) => p.level === level);
    expect(new Set(here.map((p) => p.role)), 'Level ' + level).toEqual(
      new Set(['older', 'later', 'study'])
    );
    expect(here.some((p) => p.listed)).toBe(true);
  }
});

describe.each(named)('%s', (id, piece) => {
  it('asks for a speed that belongs to its level', () => {
    // Notes a second. RCM scales run at 5 in Level 7 and 7 in Level 9.
    const most = piece.level < 6 ? 5.5 : piece.level < 9 ? 6.6 : 7.5;
    const page = wholePage(piece, id);
    for (const part of ['treble', 'bass'] as const) {
      const at = arrangement(page, part).steps.map((s) => s.at);
      const run = Math.min(...at.slice(8).map((t, i) => t - at[i]!));
      expect((8 / run) * (speedOf(piece.tempo, 2) / 60)).toBeLessThan(most);
    }
  });
  it('prints exactly the notes of the full score', () => {
    expect(isEngraved(id)).toBe(true);
    const score = arrangement(wholePage(piece, id));
    const real = notesOf(id, { from: 1, to: courses[id].bars }, 'together', true);
    type Note = { at: number; key: number };
    const flat = (steps: { at: number; keys: number[] }[]): Note[] =>
      steps.flatMap((s) => s.keys.map((key) => ({ at: s.at - steps[0]!.at, key })));
    // A small note in front may nudge the next one by a hair in the plain data.
    const near = (a: Note) => (b: Note) =>
      a.key === b.key && Math.abs(a.at - b.at) < 0.14;
    const mine = flat(score.steps);
    const theirs = flat(real.steps);
    const bar = (n: Note) =>
      Math.floor((n.at + score.steps[0]!.at) / score.page.meter) + score.page.first!;
    const extra = mine.filter((n) => !theirs.some(near(n)));
    const missing = theirs.filter((n) => !mine.some(near(n)));
    // Where the two part company on purpose, and why.
    const known: Record<string, number[]> = {
      'fur-elise': [101], // The climb leaves the keyboard. Both fold it, in different places.
      // Bar 18 has a small note. In 22 the edition's bass climbs A, Bb, C, Db. The plain data slips to Ab.
      'mutopia-1778': [18, 22],
      // The plain data leaves a silent beat after the first half, so all of it is later.
      'mutopia-1612': Array.from({ length: 17 }, (_, i) => i + 12),
    };
    const odd = (n: Note) => !known[id]?.includes(bar(n));
    expect(extra.filter(odd).map((n) => [bar(n), n.key])).toEqual([]);
    const small = [...score.graces, ...score.ornaments];
    const plain = missing.filter(odd).filter(
      // Small notes and the inside of a trill are printed as signs.
      (n) =>
        !small.some(
          (g) =>
            Math.abs(g.at - score.steps[0]!.at - n.at) < 1.6 &&
            Math.abs(g.pitch - n.key) <= 7
        )
    );
    expect(plain.map((n) => [bar(n), n.key])).toEqual([]);
  });

  it('fits the keyboard and fills every bar', () => {
    const { marks, meter, unit } = engraved(id);
    for (const [bar, all] of marks.entries()) {
      for (const m of all)
        for (const n of m.names) {
          expect(pitch(n)).toBeGreaterThanOrEqual(36);
          expect(pitch(n)).toBeLessThanOrEqual(96);
        }
      const ends = all.map((m) => m.tick + m.length);
      expect(Math.max(...ends), 'bar ' + bar).toBeCloseTo(meter * unit, 1);
    }
  });

  it('teaches every bar once, in order', () => {
    let next = 1;
    const last = engraved(id).first + engraved(id).bars - 1;
    const { all } = repeats(id);
    const known = new Set<string>();
    for (const s of piece.sections) {
      expect(s.from, s.id).toBe(next);
      next = s.to + 1;
      const here = all.slice(s.from - 1, s.to);
      if (s.same) {
        // Only music that really comes back may be left out.
        const old = here.filter((b) => known.has(b)).length / here.length;
        expect(old, s.id).toBeGreaterThanOrEqual(0.7);
        expect(piece.sections.some((o) => o.id === s.same && !o.same)).toBe(true);
      } else {
        expect(s.spots.length, s.id).toBeGreaterThan(0);
        expect(s.look).toBeTruthy();
      }
      for (const b of here) known.add(b);
    }
    expect(next - 1).toBe(last);
    expect(new Set(piece.sections.map((s) => s.id)).size).toBe(piece.sections.length);
  });

  it('cuts every exercise from the score, with fingers that can reach', () => {
    for (const s of piece.sections)
      for (const spot of s.spots) {
        for (const bar of spot.bars) expect(bar, spot.title).toBeLessThanOrEqual(s.to);
        for (const source of spot.drills) {
          const label = [id, spot.title, JSON.stringify(source)].join(' · ');
          const drill = drillFor(piece, source);
          const score = arrangement(drill.page, drill.part);
          expect(score.steps.length, label).toBeGreaterThan(2);
          expect(score.steps.length, label).toBeLessThan(260);
          expect(drill.bpm, label).toBeGreaterThan(20);
          const span = drill.page.meter * drill.page.unit;
          for (const m of drill.page.marks) {
            expect(m.tick + m.length, label).toBeLessThanOrEqual(span + 0.02);
            if (m.fingers) expect(new Set(m.fingers).size, label).toBe(m.fingers.length);
          }
          if (typeof source === 'string' && source.startsWith('shapes')) {
            const keys = score.steps.reduce((n, t) => n + t.keys.length, 0);
            expect(keys / score.steps.length, label).toBeGreaterThan(1.7);
          }
        }
      }
  });

  it('says it plainly', () => {
    const text = JSON.stringify(piece);
    expect(text).not.toMatch(/[—–]|'|\bvirtuoso\b/);
  });
});

it('puts a finger on every note', () => {
  const blank: string[] = [];
  for (const [id] of named)
    for (const [bar, all] of engraved(id).marks.entries())
      for (const m of all) {
        const struck = m.names.filter((n) => !m.tie && !m.tied?.includes(n));
        const fingers = m.fingers ?? m.hint ?? '';
        // Two voices that share a key share its number.
        const shared = all.some(
          (o) => o !== m && o.tick === m.tick && o.names.some((n) => struck.includes(n))
        );
        if (fingers.length !== struck.length && !shared) blank.push(id + ' ' + bar);
      }
  expect(blank).toEqual([]);
});

it('sends a slip to the exercise for that bar', () => {
  const [opening] = elise.sections;
  expect(spotFor(opening!, 3)?.id).toBe('passing-the-line-between-hands');
  expect(
    spotFor(
      elise.sections.find((s) => s.id === 'runs')!,
      53
    )?.id
  ).toBe('up-over-and-down');
  expect(spotFor(opening!, 8)).toBeUndefined();
});

it('needs the notes, the beat and the speed', () => {
  const clean = { accuracy: 1, pulse: 1 };
  expect(passed(clean, 2)).toBe(true);
  expect(passed(clean, 1)).toBe(false);
  expect(passed({ ...clean, accuracy: 0.95 }, 2)).toBe(false);
  expect(passed({ ...clean, pulse: 0.8 }, 2)).toBe(false);
  expect([pass.takes, speedOf(144, 2)]).toEqual([2, 130]);
});

it('knows how much of the piece comes back', () => {
  const { bars, fresh } = repeats('fur-elise');
  expect({ bars, fresh }).toEqual({ bars: 125, fresh: 47 });
  expect(sectionPage(elise, elise.sections[0]!).first).toBe(0);
});
