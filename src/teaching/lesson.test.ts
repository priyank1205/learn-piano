import { expect, it } from 'vitest';
import {
  attacks,
  correction,
  listenBack,
  unpack,
  rhythmOnly,
  handoff,
  contrast,
  describe,
  excerpt,
  landmark,
  source,
  type Lesson,
} from './lesson.ts';
import { coaching, pathLesson } from './path.ts';
import { lessons as path } from '../curriculum/syllabus.ts';
import { lessons as ear } from '../ear/lessons.ts';
import { generate, clip as earClip } from '../ear/music.ts';
import { earLesson } from './ear.ts';
import { levels } from '../reading/levels.ts';
import { arrangement, compose } from '../reading/music.ts';
import { readingLesson } from './reading.ts';
import { topics } from '../theory/course.ts';
import { build } from '../theory/check.ts';
import { theoryLesson } from './theory.ts';
import { lessons as improv } from '../improv/lessons.ts';
import { setupFor, score } from '../improv/score.ts';
import { improvLesson } from './improv.ts';
import { lab, lessons as technique } from '../technique/course.ts';
import { techniqueLesson } from './technique.ts';
import { lessons as musicality } from '../musicality/course.ts';
import { expressionLesson } from './expression.ts';
import { SongFlow } from '../song/flow.ts';
import { songIds } from '../song/catalog.ts';
import { courses, type CourseId } from '../song/course/plan.ts';
import { passage, pathFor } from '../song/course/music.ts';
import { songLesson } from './song.ts';
import { scoreLesson } from './score.ts';
import { DailyFlow } from '../daily/flow.ts';
import { Rehearsal } from '../daily/music.ts';

function check(l: Lesson) {
  const { steps } = source(l);
  expect(steps.length, l.title).toBeGreaterThan(0);
  expect([l.action, l.listen, l.apply, l.why].every(Boolean), l.title).toBe(true);
  expect(
    [...l.notes, ...(l.compare?.notes ?? [])].every(
      (n) =>
        n.pitch >= 21 &&
        n.pitch <= 108 &&
        n.duration > 0 &&
        n.at >= 0 &&
        Number.isFinite(n.at + n.duration)
    ),
    l.title
  ).toBe(true);
  if (l.details) expect(l.details.length, l.title).toBe(steps.length);
  expect(
    steps.every((s, i) => !describe(s, steps[i - 1], l.study).includes('undefined')),
    l.title
  ).toBe(true);
}
it('teaches every path variation, using separate listening examples in blind mode', () => {
  expect(Object.keys(coaching).sort()).toEqual(path.map((l) => l.id).sort());
  for (const l of path)
    l.studies.forEach((s, i) => {
      const lesson = pathLesson(l, i, s.bpm ?? 70, true);
      check(lesson);
      expect(source(lesson).steps.map((s) => s.keys)).toEqual(
        s.steps.map((s) => [...s.keys].sort((a, b) => a - b))
      );
      if (l.kind === 'ear') {
        const other = pathLesson(l, i, 70, false);
        check(other);
        expect(source(other).phrase).not.toBe(source(lesson).phrase);
      }
    });
});
it('maps technique fingering and musicality contrasts to real attacks', () => {
  for (const l of [...technique, lab()]) check(techniqueLesson(l, l.exercise, 65));
  for (const l of musicality) {
    const lesson = expressionLesson(l);
    check(lesson);
    expect(lesson.compare?.notes).not.toEqual(lesson.notes);
  }
});
it('preserves the beats and pitches of the score in all reading levels', () => {
  for (const l of levels) {
    const staff = arrangement(compose(l, 13576, true));
    const lesson = readingLesson(staff, l.bpm);
    check(lesson);
    expect(source(lesson).steps.map((s) => s.keys)).toEqual(
      staff.steps.map((s) => s.keys)
    );
  }
});
it('models listening on another prompt and never mutates the challenge', () => {
  for (const l of ear) {
    const item = generate(l, 145234);
    const copy = structuredClone(item);
    const lesson = earLesson(item);
    check(lesson);
    expect(lesson.separate).toBe(true);
    expect(item).toEqual(copy);
    expect(attacks(lesson.notes), l.id).not.toEqual(
      attacks(earClip(item.prompt, item.bpm))
    );
  }
});
it('provides both examples at the piano on every theory topic', () => {
  for (const t of topics)
    for (let variant = 0; variant < 3; variant++) {
      const l = build(t, variant);
      check(theoryLesson(t, l, 0));
      check(theoryLesson(t, l, 1));
    }
});
it('uses real musical ideas from every improv band', () => {
  for (const l of improv) {
    const s = setupFor(l);
    check(improvLesson(l, score(s), s.tempo));
  }
});
it('can teach a phrase of each arrangement and every full course', () => {
  for (const id of songIds) check(songLesson(new SongFlow(0, 65, true, id)));
  for (const id of Object.keys(courses) as CourseId[]) {
    const t = pathFor(id)[0]!;
    const p = passage(id, t, t.part, true);
    const lesson = scoreLesson(id, p, 60);
    check(lesson);
    expect(source(lesson).steps.length).toBe(p.steps.length);
  }
});
it('preserves the Für Elise pickup, finger guidance, slow spacing and bookmarked change', () => {
  const l = scoreLesson(
    'fur-elise',
    passage('fur-elise', { from: 1, to: 2 }, 'right', true),
    60
  );
  const { steps, phrase } = source(l);
  expect(steps.slice(0, 3).map((s) => s.keys)).toEqual([[76], [75], [76]]);
  expect(steps[1]?.finger).toContain('4');
  expect(l.forGroup?.(0, 5).why).toContain('D♯');
  expect(l.forGroup?.(4, 9).why).toContain('drops to B');
  const two = excerpt(l.notes, steps, 1, 3, 0.5);
  expect(two.map((n) => n.pitch)).toEqual([75, 76]);
  expect(two[0]!.at).toBe(0);
  expect(two[1]!.at).toBeCloseTo(2 * (steps[2]!.at - steps[1]!.at));
  expect(source(l, { phrase, index: 4 }).focus).toBe(4);
  expect(source({ ...l, focus: 2 }, { phrase, index: 4 }).focus).toBe(2);
  expect(source(l, { phrase: 'other', index: 4 }).focus).toBe(0);
});
it('locates slips in either direction and finds the common notes between shapes', () => {
  for (let i = 21; i <= 108; i++) expect(landmark(i)).toBeTruthy();
  expect(correction(61, [60])).toContain('one key left');
  expect(correction(48, [60])).toContain('octave right');
  expect(correction(66, [60, 67])).toContain('one key right');
  expect(
    describe({ at: 1, keys: [60, 63, 67] }, { at: 0, keys: [60, 64, 67] })
  ).toContain('Stay over C4 + G4');
  expect(describe({ at: 1, keys: [60] }, { at: 0, keys: [60] })).toContain('key rise');
});
it('keeps daily practice time, guided taps and the original hand separate', () => {
  const flow = new DailyFlow(10, 'keys', true, false);
  flow.begin(100);
  const time = flow.activeMs;
  const example = new Rehearsal();
  for (const pitch of [61, 60, 64, 67])
    for (const down of [true, false])
      example.play(
        { pitch, ts: 200 + pitch, down },
        { keys: [60, 64, 67] },
        true,
        true,
        true
      );
  expect(example.cursor).toBe(1);
  expect(example.corrections).toBe(1);
  expect(flow.hand.cursor).toBe(0);
  flow.resetPracticeClock(60800);
  flow.tick(60820);
  expect(flow.activeMs - time).toBe(20);
  expect(flow.paused).toBe(false);
});
it('listens for relative hesitations and key releases without imposing a tempo', () => {
  const l = pathLesson(path[0]!, 0, 60, true);
  const { steps } = source(l);
  const slow = l.notes.map((n) => ({ ...n, at: n.at * 2 }));
  expect(listenBack(steps, slow, l, false)).toBeUndefined();
  const gap = slow.map((n, i) => ({ ...n, at: n.at + (i > 2 ? 4 : 0) }));
  expect(listenBack(steps, gap, l, false)?.at).toBe(3);
  expect(listenBack(steps, slow, { ...l, joined: true }, true)?.tip).toContain('silence');
  expect(listenBack(steps, slow, { ...l, joined: true }, false)).toBeUndefined();
  expect(listenBack(steps, slow.slice(0, 3), l, true)).toBeUndefined();
});
it('isolates a chord, a bass line, and the written rhythm with rests', () => {
  const l = pathLesson(path[0]!, 0, 60, true);
  const chord = unpack([60, 64, 67]);
  expect(attacks(chord).map((s) => s.keys)).toEqual([[60], [64], [67], [60, 64, 67]]);
  const pair = [
    ...chord.slice(3),
    ...unpack([60, 63, 67])
      .slice(3)
      .map((n) => ({ ...n, at: n.at + 2 })),
  ];
  const steps = attacks(pair);
  expect(contrast(pair)?.notes.map((n) => n.pitch)).toEqual([60, 60]);
  expect(handoff(steps, 1, l)).toContain('C4 + G4');
  expect(rhythmOnly(steps, 0.5).map((n) => n.at)).toEqual([0, 4]);
});
it('keeps guided previews out of the original song take', () => {
  const song = new SongFlow(0, 70, true);
  const first = song.steps[0]!.keys[0]!;
  song.hand.play({ pitch: first, ts: 400, down: true }, { keys: [first] }, true);
  song.beginWalkthrough(510);
  song.hand.resume(10510);
  song.hand.play({ pitch: first, ts: 10700, down: true }, { keys: [first] }, true);
  expect(song.hand.take().spanMs).toBe(300);
  expect(song.hand.take().notes).toHaveLength(2);
});
