import { expect, it } from 'vitest';
import { byId, lessons, stages, disciplines, projectFor, type Lesson } from './course.ts';
import {
  reading,
  pair,
  initialShape,
  focus,
  interpret,
  listeningNote,
  options,
  scoreFor,
  suggestion,
} from './music.ts';
import {
  musicalityPlan,
  independent,
  midiAttempt,
  versionId,
  type Version,
} from './plan.ts';
import { render, pieceFor, plain } from './piece.ts';
import { clipLength } from '../daily/music.ts';
import { DEFAULT_SETTINGS, type Settings, type SessionRow } from '../store/types.ts';
import { archive, material, earlier } from '../portfolio/model.ts';
import { changeSince } from '../portfolio/coach.ts';
import { coachedPlan } from '../daily/coach.ts';
import { DailyFlow } from '../daily/flow.ts';
import { counts } from '../store/weeks.ts';
import { isPathAttempt } from '../curriculum/progress.ts';
const day = 86400000;
const now = new Date(2026, 4, 10, 12).getTime();
const settings: Settings = { ...DEFAULT_SETTINGS, firstRunAt: now - day };
function version(l: Lesson, ts = now): Version {
  const notes = reading(l, l.target).map(({ pitch, at }) => ({
    pitch,
    at,
    duration: 0.09,
  }));
  return {
    ts,
    id: l.id,
    shape: [...l.target],
    targets: l.music.steps.flatMap((s, i) => s.keys.map(() => i)),
    firstTry: true,
    help: false,
    heard: true,
    source: 'screen',
    take: { notes, spanMs: 1000 * clipLength(notes), assisted: true, corrections: 0 },
  };
}
function row(v: Version): SessionRow {
  return {
    id: 'm',
    startTs: v.ts,
    endTs: v.ts + 2000,
    mode: 'free',
    plannedBudgetMin: null,
    returnMode: 'normal',
    durationMin: 0.03,
    trackMinutes: {},
    correct: 0,
    reps: 0,
    rollingAccuracy: 0,
    nodeIds: [],
    studies: [midiAttempt({ ...v, source: 'midi' }, 2000)],
  };
}
function state(...sketches: Version[]): Settings {
  return { ...settings, musicality: { sketches } };
}
const echo = lessons[0]!;
it('revisits all four aspects in every stage with unique bookmarked lessons', () => {
  expect(lessons).toHaveLength(32);
  expect(new Set(lessons.map((l) => l.id)).size).toBe(32);
  for (let i = 0; i < stages.length; i++)
    expect(lessons.filter((l) => l.stage === i).map((l) => l.skill)).toEqual(disciplines);
  expect(byId('unknown')).toBeUndefined();
  expect(projectFor('unknown')).toBeUndefined();
});
it.each(lessons)(
  'provides a playable blind pair and a reachable editing task for $id',
  (l) => {
    const len = l.music.steps.length;
    expect(l.target).toHaveLength(len);
    expect(l.contrast).toHaveLength(len);
    expect([...l.target, ...l.contrast].every((n) => !!options(l)[n])).toBe(true);
    expect(focus(l, initialShape(l))).toBeGreaterThanOrEqual(0);
    expect(suggestion(l, initialShape(l), 0)).toContain('group');
    expect(focus(l, l.target)).toBe(-1);
    for (let i = 0; i < 3; i++) {
      const a = reading(l, l.target, i),
        b = reading(l, l.contrast, i);
      expect(a).not.toEqual(b);
      expect(a.map((n) => n.pitch)).toEqual(b.map((n) => n.pitch));
      expect(a.map((n) => n.pitch)).toEqual(scoreFor(l, i).steps.flatMap((s) => s.keys));
      for (const n of [...a, ...b]) {
        expect(
          n.at >= 0 &&
            n.duration > 0 &&
            n.pitch >= 36 &&
            n.pitch <= 96 &&
            n.gain! > 0 &&
            n.gain! <= 1
        ).toBe(true);
      }
      const ab = pair(l, true, i);
      expect(ab.notes.slice(0, a.length)).toEqual(a);
      expect(ab.split).toBeGreaterThan(clipLength(a));
      expect(pair(l, false, i).notes.slice(0, b.length)).toEqual(b);
    }
    const app = projectFor(l.id)!;
    expect(material(app.selection).steps.length).toBeGreaterThan(0);
    const { music, bpm } = pieceFor(l);
    const original = structuredClone(music);
    const even = render(music, bpm, plain);
    for (const skill of disciplines) {
      const shaped = render(music, bpm, {
        ...plain,
        [skill]: skill === 'Pedalling' || skill === 'Phrasing' ? 2 : 1,
      });
      expect(shaped, skill).not.toEqual(even);
      expect(shaped.map((n) => n.pitch)).toEqual(even.map((n) => n.pitch));
      expect(
        shaped.every(
          (n) => Number.isFinite(n.at) && n.duration > 0 && n.pitch >= 36 && n.pitch <= 96
        )
      ).toBe(true);
    }
    expect(music).toEqual(original);
  }
);
it('simulates edited loudness without assigning dynamics to the actual take', () => {
  const v = version(echo);
  const copy = structuredClone(v.take);
  const result = interpret(echo, v.shape, 0, v.take, v.targets);
  expect(result[1]!.gain!).toBeLessThan(result[0]!.gain!);
  expect(result.map((n) => n.at)).toEqual(copy.notes.map((n) => n.at));
  expect(v.take).toEqual(copy);
  expect(v.take.notes[0]!.gain).toBeUndefined();
});
it('isolates the chosen inner line and handles chords even when played in reverse order', () => {
  const l = byId('inside')!;
  expect(reading(l, l.target, 0, true).map((n) => n.pitch)).toEqual([64, 65, 67]);
  const v = version(l);
  const notes = v.take.notes;
  [notes[0], notes[1]] = [notes[1]!, notes[0]!];
  const voiced = interpret(l, v.shape, 0, v.take, v.targets);
  expect(voiced[0]!.gain!).toBeGreaterThan(voiced[1]!.gain!);
});
it('holds through the old harmony, clears on the new one and models a shorter pedal', () => {
  const l = byId('clear')!;
  const v = version(l);
  const wet = interpret(l, l.contrast, 0, v.take, v.targets),
    dry = interpret(l, l.target, 0, v.take, v.targets);
  expect(wet[0]!.duration).toBeGreaterThan(dry[0]!.duration);
  expect(dry[0]!.duration).toBeCloseTo(dry[3]!.at);
  expect(dry[1]!.duration).toBeCloseTo(dry[0]!.duration);
  const s = byId('shallow')!;
  expect(reading(s, s.target)[0]!.duration).toBeLessThan(
    reading(s, s.contrast)[0]!.duration
  );
});
it('reports the played breath, keeps real timing, and recovers borrowed time in the example', () => {
  const l = byId('breath')!,
    v = version(l);
  expect(interpret(l, l.target, 0, v.take, v.targets)).toEqual(v.take.notes);
  expect(listeningNote(l, v.take, v.shape)).toContain('ms of space');
  const rubato = byId('borrow')!;
  expect(clipLength(reading(rubato, rubato.target))).toBeCloseTo(
    clipLength(reading(rubato, rubato.contrast))
  );
});
it('keeps hints, alternative interpretations, self-report and piano feedback distinct', () => {
  const v = version(echo);
  for (const change of [
    { firstTry: false },
    { help: true },
    { shape: echo.contrast },
    { heard: false },
  ])
    expect(independent(echo, { ...v, ...change })).toBe(false);
  expect(independent(echo, v)).toBe(true);
  const s = state({ ...v, help: true });
  s.musicality!.reviews = [
    {
      id: v.id,
      ts: now,
      source: 'teacher',
      text: 'Make the reply quieter.',
      clear: false,
    },
  ];
  expect(musicalityPlan(s, [], now)).toMatchObject({ completed: 0, tried: 1, piano: 1 });
  expect(() => midiAttempt(v, 4000)).toThrow();
  const r = row(v);
  expect(counts(r)).toBe(true);
  expect(isPathAttempt(r.studies![0]!)).toBe(false);
  expect(r.studies![0]!.result).toBe('practice');
});
it('schedules one due review, ignores future results and honours explicit revisits', () => {
  const a = version(echo, now - day),
    b = version(lessons[1]!, now - day + 100);
  expect(musicalityPlan(state(a, b), [], now).next.lesson.id).toBe(echo.id);
  const s = state(
    a,
    b,
    version(echo),
    version(echo, now - 5),
    version(lessons[2]!, now + 1)
  );
  const p = musicalityPlan(s, [], now);
  expect(p.completed).toBe(2);
  expect(p.next.lesson.id).toBe(lessons[2]!.id);
  expect(p.progress[0]).toMatchObject({ days: 2, due: -3 });
  expect(
    musicalityPlan(state(a, b, { ...version(lessons[9]!), heard: false }), [], now).next
      .lesson.id
  ).toBe(lessons[9]!.id);
});
it('can finish all studies and still suggest a review', () => {
  const all = state(...lessons.map((l, i) => version(l, now - 1000 + i)));
  const plan = musicalityPlan(all, [], now);
  expect(plan.completed).toBe(lessons.length);
  expect(plan.next.lesson.id).toBe(echo.id);
});
it('keeps like-for-like portfolio comparisons and the example available', () => {
  const a = version(echo, now - 2000),
    b = version(echo);
  const items = archive(state(a, b, version(lessons[1]!, now - 3000)), [
    row(version(echo, now - 1500)),
  ]);
  const current = items[0]!;
  expect(current.id).toBe(versionId(b));
  const prior = earlier(items, current);
  expect(prior.map((e) => e.id)).toEqual([versionId(a)]);
  expect(changeSince(prior[0]!, current)).toContain('interpretations');
  expect(current.example).toEqual(reading(echo, echo.target));
  expect(current.take.notes[1]!.gain).toBeLessThan(current.take.notes[0]!.gain!);
});
it('uses one eligible long warm-up, returns to review and leaves a skipped warm-up uncredited', () => {
  const prefer = { ...settings, musicality: { daily: true } };
  expect(coachedPlan(settings, [], [], now).musicality).toBeUndefined();
  expect(coachedPlan(prefer, [], [], now, 3).musicality).toBeUndefined();
  expect(coachedPlan(state(version(echo, now - day)), [], [], now).musicality).toBe(echo);
  const p = coachedPlan(prefer, [], [], now);
  expect(p.musicality?.id).toBe(echo.id);
  expect(p.study).toBeUndefined();
  expect(p.technique).toBeUndefined();
  for (const keep of [false, true]) {
    const f = new DailyFlow(
      10,
      p.focus,
      true,
      false,
      false,
      undefined,
      undefined,
      p.study,
      p
    );
    f.begin(100);
    f.tick(7000);
    expect(f.stage).toBe(0);
    f.continueMusic(7100, keep ? 1200 : 0, keep);
    f.tick(7200);
    expect(f.stage).toBe(1);
    expect(f.work.musicality?.id).toBe(keep ? echo.id : undefined);
  }
});

it('prioritises piano feedback, counting successful days separately from listening', () => {
  const s = state(version(echo));
  const note = {
    id: lessons[2]!.id,
    ts: now - day,
    source: 'self' as const,
    text: 'I hear the tune.',
    clear: true,
  };
  s.musicality!.reviews = [note, { ...note, ts: now - day + 100 }];
  expect(musicalityPlan(s, [], now).pianoNext).toMatchObject({
    pianoDays: 1,
    lesson: { id: note.id },
  });
  s.musicality!.reviews.push({
    ...note,
    id: lessons[1]!.id,
    ts: now - 100,
    clear: false,
  });
  expect(musicalityPlan(s, [], now).pianoNext?.lesson).toBe(lessons[1]);
  s.musicality!.reviews.push(
    { ...note, id: lessons[1]!.id, ts: now },
    { ...note, ts: now }
  );
  const p = musicalityPlan(s, [], now);
  expect(p.progress[2]).toMatchObject({ pianoDays: 2, days: 0 });
  expect(p.pianoNext?.lesson).toBe(echo);
});
