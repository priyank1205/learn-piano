import { expect, it } from 'vitest';
import { syllabus } from '../curriculum/syllabus.ts';
import { blueprintOf, draw } from './draw.ts';
import { prepLinks, techniquePrep } from './prepare.ts';

it.each(syllabus)('matches all four papers to practice at $id', ({ id }) => {
  const actual = blueprintOf(id);
  expect(prepLinks(id, 'reading').map((x) => x.href)).toEqual(
    actual.reading.map((key) => '#/reading?level=' + key)
  );
  expect(prepLinks(id, 'ear').map((x) => x.href)).toEqual(
    actual.ear.ids.map((key) => '#/ear?lesson=' + key)
  );
  expect(prepLinks(id, 'piece')[0]!.href).toMatch(/^#\/(path|piece)\?/);
  const choices = techniquePrep(id);
  expect(choices.length).toBe(
    actual.technique.reduce(
      (n, pool) => n + pool.hands.length * pool.roots.split(' ').length,
      0
    ) || 4
  );
  expect(new Set(choices.map((c) => c.id)).size).toBe(choices.length);
  for (const choice of choices) {
    const lesson = choice.build();
    expect(lesson.details).toHaveLength(lesson.study!.steps.length);
    expect(lesson.study!.bpm).toEqual(choice.bpm);
    expect(lesson.notes.length).toBeGreaterThan(0);
    expect(
      lesson.study!.steps.flatMap((s) => s.keys).every((k) => k >= 36 && k <= 96)
    ).toBe(true);
  }
});
it('teaches the first left-hand position and the new sharp keys before the papers', () => {
  const [left] = techniquePrep('notes').filter((x) => x.label.includes('Left'));
  expect(left!.build().study!.steps[0]!.keys).toEqual([48]);
  expect(techniquePrep('shapes').map((x) => x.label)).toContain(
    'D major scale · Left hand'
  );
});
it('keeps the first unfamiliar piece on the staff the pupil has studied', async () => {
  const task = await draw('notes', 'piece', [], {}, Date.now(), () => 0.4);
  if (task.paper !== 'piece') throw Error();
  expect(task.score.page.staves).toEqual(['treble']);
  expect(task.score.marks.every((m) => m.staff === 'treble')).toBe(true);
});
