import { describe, expect, it } from 'vitest';
import { pitch } from '../../curriculum/patterns.ts';
import { arrangement } from '../../reading/music.ts';
import { courses, type CourseId } from '../../song/course/plan.ts';
import { drillFor } from '../drills.ts';
import { sectionPage } from '../music.ts';
import { taught } from '../pieces/index.ts';
import { pageOf } from '../score.ts';
import { suggest } from './fingering.ts';
import { make } from './index.ts';
import { fromLibrary } from './library.ts';
import { HIGH, LOW } from './raw.ts';

// A spread of the library, plus pieces that have caught mistakes before: odd
// pickups, long last chords, rushed ornaments and hardly any notes.
const awkward: CourseId[] = [
  'fur-elise',
  'mutopia-1612',
  'mutopia-225',
  'mutopia-445',
  'mutopia-39',
  'mutopia-471',
];
const spread = (Object.keys(courses) as CourseId[]).filter((_, i) => i % 20 === 7);

describe.each([...new Set([...awkward, ...spread])])('%s', (id) => {
  const raw = fromLibrary(id);
  const { score, lesson } = make(id, raw);
  it('writes out every note on 61 keys', () => {
    expect(score.bars - (score.first ? 0 : 1)).toBe(courses[id].bars);
    const page = pageOf(id, score.first, score.bars, '');
    const written = arrangement(page).steps.flatMap((s) => s.keys);
    expect(Math.min(...written)).toBeGreaterThanOrEqual(LOW);
    expect(Math.max(...written)).toBeLessThanOrEqual(HIGH);
    // Two hands on one key make one note, and ornaments are drawn as signs.
    const keys = new Set(
      raw.notes.filter((n) => !n.small).map((n) => n.at.toFixed(1) + '/' + (n.pitch % 12))
    );
    expect(written.length).toBeGreaterThan(keys.size * 0.97);
  });
  it('covers the piece in order, with something to do in every new section', () => {
    let next = 1;
    for (const s of lesson.sections) {
      expect(s.from).toBe(next);
      next = s.to + 1;
      if (s.same)
        expect(lesson.sections.some((o) => o.id === s.same && !o.same)).toBe(true);
      else expect(s.spots.length, s.id).toBeGreaterThan(0);
      expect(() => sectionPage(lesson, s)).not.toThrow();
    }
    expect(next - 1).toBe(courses[id].bars);
    expect(new Set(lesson.sections.map((s) => s.id)).size).toBe(lesson.sections.length);
    expect(JSON.stringify(lesson)).not.toMatch(/undefined|NaN|null|[–—]/);
  });
  it('only sets exercises that can be played', () => {
    for (const section of lesson.sections)
      for (const spot of section.spots) {
        expect(spot.bars.every((b) => b >= section.from && b <= section.to)).toBe(true);
        for (const drill of spot.drills) {
          const { page, part, bpm } = drillFor(lesson, drill);
          expect(arrangement(page, part).steps.length).toBeGreaterThan(1);
          expect(bpm).toBeGreaterThanOrEqual(30);
        }
      }
  });
});

it('cuts pieces much where a person did', () => {
  let found = 0;
  let all = 0;
  for (const piece of taught) {
    const mine = make(piece.id, fromLibrary(piece.id)).lesson.sections.map((s) => s.from);
    for (const { from } of piece.sections.slice(1)) {
      all++;
      if (mine.some((m) => Math.abs(m - from) <= 1)) found++;
    }
  }
  // Cutting at random gets about a quarter of them.
  expect(found / all).toBeGreaterThan(0.6);
}, 20_000);

it('uses the fingers a teacher would for a scale', () => {
  const run = (names: string) =>
    names.split(' ').map((n) => ({ keys: [pitch(n)], held: [], loose: 1 }));
  const play = (names: string, left = false) =>
    suggest(run(names), left)
      .flatMap((x) => x.fingers)
      .join('');
  expect(play('C4 D4 E4 F4 G4 A4 B4 C5')).toBe('12312345');
  expect(play('C4 D4 E4 F4 G4 A4 B4 C5', true)).toBe('54321321');
  expect(play('F4 G4 A4 Bb4 C5 D5 E5 F5')).toBe('12341234');
  // Coming down, the same fingers land on the same notes.
  expect(play('C5 B4 A4 G4 F4 E4 D4 C4')).toBe('54321321');
});
