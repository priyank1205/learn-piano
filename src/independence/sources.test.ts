import { expect, it } from 'vitest';
import { sources, systems, work } from '../artistry/scores.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import { familiar } from '../exam/draw.ts';
import { engraved, load } from '../lesson/score.ts';
import { stageOf } from '../mastery/repertoire.ts';
import { DEFAULT_SETTINGS, type Settings } from '../store/types.ts';
import { update } from './plan.ts';
import { collection, matching, validSource, type MusicSource } from './sources.ts';

const now = new Date(2026, 11, 26, 10).getTime();
const settings: Settings = { ...DEFAULT_SETTINGS, firstRunAt: now - 1 };
const library: MusicSource = { kind: 'work', id: 'fur-elise', title: work('fur-elise') };
const book: MusicSource = { kind: 'paper', title: 'Beethoven – Fur Elise' };
const start = (source: MusicSource) =>
  update(undefined, { type: 'start', source, solo: false }, now);

it('searches in either word order and starts with a short whole work near the reading level', async () => {
  const { works } = collection(settings, [], now);
  expect(works.length).toBeGreaterThan(200);
  expect(matching(works, 'Elise Beethoven')).toContain('fur-elise');
  expect(matching(works, 'fur elise')).toContain('fur-elise');
  expect(matching(works, 'BWV 113')).toContain('mutopia-74');
  expect(matching(works, 'Missing title')).toEqual([]);
  const id = works[0]!;
  const experienced = collection(
    { ...settings, path: { start: syllabus.at(-1)!.id } },
    [],
    now
  );
  expect(stageOf(experienced.works[0]!)).toBeGreaterThan(stageOf(id));
  await load(id);
  const score = engraved(id);
  const parts = systems(id, score);
  expect(parts.reduce((n, s) => n + s.bars, 0)).toBe(score.bars);
  expect(parts.flatMap((s) => s.marks).every((m) => !m.fingers && !m.hint)).toBe(true);
});

it('rechecks freshness when starting, including saved pieces, previously read paper scores and renamed library entries', () => {
  expect(validSource(library, settings, [], now)).toBe(true);
  expect(validSource({ ...library, title: 'New title' }, settings, [], now)).toBe(false);
  expect(validSource({ ...book, title: '  — ' }, settings, [], now)).toBe(false);
  expect(validSource(book, settings, [], now)).toBe(true);
  const saved = { ...settings, songGoal: library.id };
  expect(validSource(book, saved, [], now)).toBe(false);
  expect(validSource(library, saved, [], now)).toBe(false);
  const prior = {
    ...settings,
    independent: {
      current: { source: book, stage: 2, started: now - 1, updated: now - 1 },
    },
  };
  expect(validSource(library, prior, [], now)).toBe(false);
  expect(validSource({ ...book, title: 'BEETHOVEN · Für Elise' }, prior, [], now)).toBe(
    false
  );
});

it('keeps opened, paused and closed scores out of future exams and artistry in either format', () => {
  for (const source of [library, book]) {
    const active = start(source);
    for (const independence of [
      active,
      update(active, { type: 'park' }, now + 1),
      { history: [active.current!] },
    ]) {
      const saved = { ...settings, independence };
      expect(familiar([], saved)).toContain(library.id);
      expect(sources(saved, [], now + 2).works).not.toContain(library.id);
      expect(validSource(book, saved, [], now + 2)).toBe(false);
      expect(validSource(library, saved, [], now + 2)).toBe(false);
    }
  }
});

it('excludes a selected project even before the first recorded take', () => {
  const saved: Settings = {
    ...settings,
    musicianship: {
      applications: {
        0: [
          {
            kind: 'choose',
            ts: now,
            work: library.title,
            passage: 'Bars 1–4',
            note: 'Sing the melody.',
            selection: {
              song: library.id,
              part: 'together',
              from: 1,
              to: 4,
              full: true,
              compact: true,
            },
          },
        ],
      },
    },
  };
  expect(validSource(library, saved, [], now)).toBe(false);
  expect(familiar([], saved)).toContain(library.id);
});
