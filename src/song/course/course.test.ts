import { describe, expect, it } from 'vitest';
import { Rehearsal } from '../../daily/music.ts';
import { decodeMessage } from '../../midi.ts';
import { gradeSequence } from '../../grade/sequence.ts';
import { repertoire } from '../score.ts';
import { collection } from '../library.ts';
import { masteryPlan } from '../mastery.ts';
import type { SessionRow } from '../../store/types.ts';
import { courseProgress, courses, type CourseId } from './plan.ts';
import {
  passage,
  performanceClip,
  timedScore,
  pathFor,
  nextTask,
  keyboard,
  type Passage,
} from './music.ts';

function perform(music: Passage, bpm: number) {
  const notes = performanceClip(music, bpm);
  return notes
    .flatMap((n) => [
      { down: true, pitch: n.pitch, ts: 5000 + n.at * 1000 },
      { down: false, pitch: n.pitch, ts: 5000 + (n.at + n.duration) * 1000 },
    ])
    .sort((a, b) => a.ts - b.ts);
}
describe.each(Object.keys(courses) as CourseId[])('%s full score', (id) => {
  const path = pathFor(id);
  const course = courses[id];
  const run = path.at(-1)!;
  it('has independent hand lessons, a join per section and a continuous final run', () => {
    expect(new Set(path.map((t) => t.key)).size).toBe(path.length);
    const all = passage(id, run, 'together', false);
    const joins = path.filter((t) => t.kind === 'join');
    expect(joins.length).toBe(course.chapters.length);
    expect(
      joins.flatMap((t) =>
        passage(id, t, t.part, false).steps.map((s) => [s.bar, s.beat, s.keys])
      )
    ).toEqual(all.steps.map((s) => [s.bar, s.beat, s.keys]));
    expect(all.steps.at(-1)?.bar).toBe(course.bars);
    expect(
      path
        .filter((t) => t.kind === 'learn' && t.part !== 'together')
        .reduce((n, t) => n + passage(id, t, t.part, false).notes.length, 0)
    ).toBe(all.notes.length);
    const done = new Set<string>();
    for (const task of path) {
      expect(nextTask(path, done).key).toBe(task.key);
      done.add(task.key);
    }
  });
  it('plays every mini lesson, join and run on 61 keys with real note releases', () => {
    for (const task of path) {
      const m = passage(id, task, task.part, true);
      expect(m.steps.length).toBeGreaterThan(0);
      expect(
        m.notes.every(
          (n) =>
            n.pitch >= 36 &&
            n.pitch <= 96 &&
            n.duration > 0 &&
            n.at >= 0 &&
            n.at < m.beats
        ),
        task.key
      ).toBe(true);
      const { range, windows } = keyboard(m);
      expect(
        m.steps.every((s) => {
          const [lo, hi] = windows.get(s.bar) ?? range;
          return s.keys.every((p) => p >= lo && p <= hi);
        })
      ).toBe(true);
      const hand = new Rehearsal();
      for (const input of perform(m, course.tempo)) {
        const step = m.steps[hand.cursor];
        if (step) hand.play(input, step, false, true, true, step.held);
      }
      expect(hand.cursor, task.key).toBe(m.steps.length);
      expect(hand.corrections, task.key).toBe(0);
    }
  });
  it('matches a complete performance against the shared timing grader, including ornaments', () => {
    const m = passage(id, run, 'together', false);
    const events = perform(m, course.tempo).map(({ down, pitch, ts }, seq) =>
      decodeMessage([down ? 144 : 128, pitch, down ? 100 : 64], ts, {
        portId: 'test',
        seq,
        now: () => ts,
      })!
    );
    const spec = timedScore(id, m, course.tempo, 5000, 60);
    expect(
      gradeSequence(events, spec).perEvent.every((e) => e.status === 'on-time')
    ).toBe(true);
    expect(gradeSequence([], spec).correct).toBe(false);
  });
});
it('unfolds both repeats, alternative endings, fast variations and the final A', () => {
  const full = passage('fur-elise', { from: 1, to: 125 }, 'together', false);
  expect(full.notes).toHaveLength(1041);
  expect(full.beats).toBe(375);
  const bar = (n: number) => full.steps.filter((s) => s.bar === n);
  expect(bar(1).map((s) => s.right[0])).toEqual([76, 75, 76, 75, 76, 71, 74, 72]);
  expect(bar(2).flatMap((s) => s.left)).toEqual([45, 52, 57]);
  expect(bar(8).flatMap((s) => s.right)).toEqual([69]);
  expect(bar(9).map((s) => s.at)).toEqual(bar(1).map((s) => s.at + 24));
  expect(bar(16).flatMap((s) => s.right)).toEqual([69, 71, 72, 74]);
  expect(bar(30).flatMap((s) => s.right)).toEqual([69, 71, 72, 74]);
  expect(bar(44).some((s) => s.right.length === 3 && s.left.length === 3)).toBe(true);
  expect(bar(52)).toHaveLength(12);
  expect(bar(82)[0]?.right).toHaveLength(4);
  expect(bar(101)).toHaveLength(9);
  expect(bar(101).flatMap((s) => s.right)).toContain(100);
  expect(bar(125)[0]).toMatchObject({ right: [69], left: [33, 45] });
});
it('keeps the left chord in place when the high triplets move down on 61 keys', () => {
  const span = { from: 101, to: 101 };
  const original = passage('fur-elise', span, 'together', false);
  const compact = passage('fur-elise', span, 'together', true);
  expect(compact.steps.map((s) => s.left)).toEqual(original.steps.map((s) => s.left));
  expect(compact.steps.flatMap((s) => s.right)).toEqual(
    original.steps.flatMap((s) => s.right.map((p) => p - 12))
  );
});
it('resumes a saved score independently of the eight-bar version', () => {
  const id = 'fur-elise';
  const rows: SessionRow[] = [
    {
      id: 'visit',
      startTs: 1,
      endTs: 2,
      mode: 'free',
      durationMin: 1,
      plannedBudgetMin: null,
      returnMode: 'normal',
      nodeIds: [],
      trackMinutes: {},
      reps: 0,
      correct: 0,
      rollingAccuracy: 0,
      song: {
        id,
        bpm: 75,
        completed: [],
        course: { completed: ['1-right'], last: '1-right', compact: true },
      },
    },
  ];
  const progress = courseProgress(rows, id);
  expect(nextTask(pathFor(id), progress.completed, progress.last).key).toBe('1-left');
  expect(collection(undefined, [], rows, 10).classicalPick.id).toBe(id);
  expect(repertoire(rows, id).completed.size).toBe(0);
  expect(repertoire(rows, id).bpm).toBeUndefined();
  expect(masteryPlan(rows, 10, id).phase).toBe('Learn');
});
