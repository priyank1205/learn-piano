import { expect, it } from 'vitest';
import { arrangement, compose, example, newPage, type Score } from './music.ts';
import { levels, readingPlan, type Level } from './levels.ts';
import { barOf, passesRead, notesFeedback, timedFeedback } from './check.ts';
import { decodeMessage } from '../midi.ts';
import { keyboardFor } from '../curriculum/check.ts';
import { Rehearsal } from '../daily/music.ts';
import { journey, type StudyAttempt } from '../curriculum/progress.ts';
import { DAY_MS, type SessionRow } from '../store/index.ts';

const settings = { splitPoint: 60, legatoBandMs: [10, 60] as [number, number] };
const find = (id: Level['id']) => levels.find((l) => l.id === id)!;
const scoreFor = (id: Level['id']) => arrangement(compose(find(id), 10989123));
function performanceFor(score: Score, bpm: number) {
  return example(score, bpm)
    .flatMap((n, i) =>
      [true, false].map((down) => {
        const time = (n.at + (down ? 0 : n.duration)) * 1000 + 5000;
        return decodeMessage([down ? 144 : 128, n.pitch, down ? 100 : 64], time, {
          portId: 'test',
          seq: i * 2 + Number(!down),
          now: () => time,
        })!;
      })
    )
    .sort((a, b) => a.ts - b.ts);
}

it('introduces treble C D E and the two bass landmarks on the actual staff', () => {
  const intro = (id: Level['id']) =>
    arrangement(compose(find(id), 37, true))
      .steps.slice(0, 4)
      .map((s) => s.keys[0]);
  expect(intro('middle')).toEqual([60, 62, 64, 62]);
  expect(intro('steps')[0]).toBe(67);
  expect(intro('bass')[0]).toBe(53);
  expect(intro('low')[0]).toBe(48);
});

it.each(levels)('writes complete playable bars with one timeline for $title', (level) => {
  const phrases = new Set<string>();
  for (let i = 0; i < 18; i++) {
    const page = compose(level, i * 91245871 + 168123);
    const score = arrangement(page);
    phrases.add(page.phrase);
    const keys = score.steps.flatMap((s) => s.keys);
    expect(Math.min(...keys)).toBeGreaterThanOrEqual(36);
    expect(Math.max(...keys)).toBeLessThanOrEqual(96);
    expect(
      score.steps.every(
        (s) =>
          s.keys.length === new Set(s.keys).size &&
          !s.keys.some((k) => s.continuing.includes(k))
      )
    ).toBe(true);
    const board = keyboardFor(score.study);
    expect(keys.every((k) => board.bindings[k])).toBe(true);
    for (const staff of page.staves) {
      for (let bar = 0; bar < level.bars; bar++) {
        const marks = score.marks.filter((m) => m.bar === bar && m.staff === staff);
        expect(marks.reduce((sum, m) => sum + m.length, 0)).toBe(page.meter * page.unit);
      }
    }
    const player = new Rehearsal();
    for (const step of score.steps) {
      for (const pitch of step.keys) {
        player.play({ pitch, ts: step.at * 1000, down: true }, step, true);
      }
    }
    expect(player.cursor).toBe(score.steps.length);
    if (level.bpm) {
      const feedback = timedFeedback(
        score,
        level.bpm,
        5000,
        performanceFor(score, level.bpm),
        settings
      );
      expect(feedback).toMatchObject({ clear: true, accuracy: 1, pulse: 1 });
    }
  }
  expect(phrases.size).toBeGreaterThan(6);
  expect(phrases.has(newPage(level, phrases).phrase)).toBe(false);
});

it('keeps ties as a single sound and carries a held key across the other hand', () => {
  const score = scoreFor('tie');
  const right = arrangement(score.page, 'treble', 0);
  expect(right.marks[2]!.tie).toBe(true);
  expect(right.sounds[1]!.duration).toBe(1.5);
  expect(right.steps.map((s) => s.at)).toEqual([0, 0.5, 2, 3]);
  expect(score.steps.find((s) => s.at === 1)!.continuing).toEqual(right.steps[1]!.keys);
  expect(arrangement(score.page, 'bass', 2).steps[0]!.at).toBe(0);
  expect(barOf(arrangement(score.page, 'both', 2), 0)).toBe(2);
});
it('preserves first attempts, separates timing from pitch and checks releases', () => {
  const score = scoreFor('pulse');
  const play = () => performanceFor(score, 60);
  const assess = (events: ReturnType<typeof play>) =>
    timedFeedback(score, 60, 5000, events, settings);
  expect(notesFeedback(score, new Set([0, 1]))).toMatchObject({
    accuracy: 0.75,
    clear: false,
    trouble: 0,
  });
  const late = assess(play().map((e) => ({ ...e, ts: e.ts + 155 })));
  expect(late).toMatchObject({ focus: 'pulse', accuracy: 1, pulse: 0, clear: false });
  // Right keys, a third of a beat behind. That is a timing problem, and like
  // any other late note, one is a slip and two are not a pass.
  const behind = (...on: number[]) =>
    assess(play().map((e, i) => (on.includes(i) ? { ...e, ts: e.ts + 330 } : e)));
  expect(behind(2)).toMatchObject({ focus: 'pulse', accuracy: 1, trouble: 1 });
  expect(behind(2).cue).toContain('330 ms late');
  expect(behind(2, 6)).toMatchObject({ focus: 'pulse', accuracy: 1, clear: false });
  const lost = assess(play().map((e, i) => (i === 2 ? { ...e, ts: e.ts + 700 } : e)));
  expect(lost).toMatchObject({ focus: 'notes', clear: false });
  const miss = assess(play().slice(2));
  expect(miss).toMatchObject({ focus: 'notes', trouble: 0, clear: false });
  const notes = scoreFor('hold');
  const short = performanceFor(notes, 60).map((e) =>
    e.type === 'off' ? { ...e, ts: e.ts - 500 } : e
  );
  expect(timedFeedback(notes, 60, 5000, short, settings)).toMatchObject({
    focus: 'holds',
    clear: false,
  });
});

it('counts distinct first reads, keeps the main path intact and brings back a spaced review', () => {
  const ts = Date.now() - DAY_MS * 2;
  const entry = (phrase: string): StudyAttempt => ({
    key: 'reading/middle',
    mode: 'independent',
    ts,
    ms: 3000,
    result: 'pass',
    reading: { id: 'middle', seed: 1, phrase, accuracy: 1 },
  });
  const studies: StudyAttempt[] = [
    entry('a'),
    entry('a'),
    entry('b'),
    { ...entry('c'), mode: 'guided' },
    { ...entry('d'), result: 'practice' },
  ];
  const row = { studies } as SessionRow;
  expect(readingPlan([row], ts).next.count).toBe(2);
  studies.push(entry('c'));
  expect(readingPlan([row], ts).next.index).toBe(1);
  expect(readingPlan([row], ts).due).toBeUndefined();
  expect(readingPlan([row], ts + DAY_MS).due?.index).toBe(0);
  expect(journey({}, [row], ts).completed.size).toBe(0);
});

it('reserves credit for a complete, unaided, first MIDI take at the target pace', () => {
  const page = scoreFor('concert');
  const ok = { clear: true, accuracy: 1, pulse: 1, cue: '' };
  const first = { fresh: true, silent: false, preview: false, bpm: page.page.level.bpm };
  expect(passesRead(page, ok, first)).toBe(true);
  for (const patch of [
    { fresh: false },
    { preview: true },
    { silent: true },
    { bpm: undefined },
    { bpm: first.bpm - 1 },
  ])
    expect(passesRead(page, ok, { ...first, ...patch })).toBe(false);
  expect(passesRead(arrangement(page.page, 'bass'), ok, first)).toBe(false);
  expect(passesRead(arrangement(page.page, 'both', 4), ok, first)).toBe(false);
  expect(passesRead(page, { ...ok, pulse: undefined }, first)).toBe(false);
  expect(
    passesRead(
      scoreFor('middle'),
      { ...ok, pulse: undefined },
      { ...first, bpm: undefined }
    )
  ).toBe(true);
});

it('reconstructs the problem bar of a saved check and resumes the chosen level', () => {
  const page = scoreFor('compound').page;
  const at = Date.now();
  const retry: StudyAttempt = {
    key: 'reading/compound',
    mode: 'timed',
    result: 'retry',
    bpm: 58,
    ms: 9000,
    ts: at,
    reading: {
      id: 'compound',
      accuracy: 0.7,
      pulse: 0.6,
      bar: 3,
      seed: page.seed,
      phrase: page.phrase,
    },
  };
  const next = readingPlan([{ studies: [retry] } as SessionRow], at).next;
  const evidence = next.last!.reading!;
  const replay = arrangement(compose(next.level, evidence.seed), 'both', evidence.bar);
  expect(replay.page.phrase).toBe(evidence.phrase);
  expect(replay.marks).toEqual(page.marks.filter((m) => m.bar === 3));
  expect(replay.study.beats).toBe(2);
});
