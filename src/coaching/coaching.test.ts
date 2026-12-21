import { expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../store/types.ts';
import {
  movements,
  forLesson,
  movementPlan,
  type MovementEntry,
} from '../technique/movement.ts';
import { techniquePlan } from '../technique/plan.ts';
import { sample } from '../technique/music.ts';
import { byId, lessons } from '../technique/course.ts';
import { coachedPlan } from '../daily/coach.ts';
import {
  arcs,
  artistry,
  artForBar,
  artPlan,
  type ArtReview,
  type Shape,
} from '../musicality/artistry.ts';
import { byId as musicalityById } from '../musicality/course.ts';
import { musicalityPlan } from '../musicality/plan.ts';
import { interpret, difference, artProject, axes } from '../musicality/interpretation.ts';
import { passage } from '../song/course/music.ts';
import { material } from '../portfolio/model.ts';

const day = 86400000;
const now = new Date(2026, 5, 3, 12).getTime();
const free: MovementEntry = {
  id: 'feet',
  ts: now - day,
  source: 'self',
  note: 'Supported',
  clear: true,
  before: 'At ease',
  after: 'easy',
};

it('gives each physical check a playable phrase and every technique lesson a relevant reset', () => {
  expect(new Set(movements.map((t) => t.id)).size).toBe(12);
  expect(new Set(movements.map((t) => t.group)).size).toBe(4);
  for (const t of movements) {
    const ex = byId(t.drill)!.exercise;
    const notes = sample(ex, 46).slice(0, t.count);
    expect(notes, t.id).toHaveLength(t.count);
    expect(ex.steps.slice(0, t.count).every((s) => s.keys.length === 1)).toBe(true);
    for (const [i, n] of notes.entries()) {
      expect(n.pitch).toEqual(ex.steps[i]!.keys[0]);
      expect(n.duration).toBeGreaterThan(0);
      expect(ex.fingers[i]).toBeTruthy();
    }
  }
  for (const l of lessons) expect(forLesson(l).reset).toBeTruthy();
});

it('reopens tension, keeps previous notes, spaces different days and ignores future checks', () => {
  const tense: MovementEntry = {
    ...free,
    after: 'tense',
    area: 'Wrist',
    clear: false,
    ts: now,
  };
  const plan = movementPlan([tense, free, { ...free, ts: now + 1 }], now);
  expect(plan.count).toBe(0);
  expect(plan.next.last).toEqual(tense);
  expect(plan.next.days).toBe(1);
  expect(plan.next.history).toHaveLength(2);
  const next = movementPlan(
    [free, tense, { ...free, ts: now + 10 }, { ...free, ts: now + 20 }],
    now + 21
  );
  expect(next.count).toBe(1);
  expect(next.next.topic.id).not.toBe('feet');
  expect(next.progress[0]).toMatchObject({ days: 2, due: -3 });
  expect(movementPlan([free], now).next.topic.id).toBe('feet');
  expect(techniquePlan([], now, { movement: [free] }).completed).toBe(0);
});

it('honours today’s rest in the movement room, technique plan and daily warm-up', () => {
  const stop: MovementEntry = { ...free, after: 'stop', ts: now, clear: false };
  const technique = {
    restAt: now,
    movement: [stop],
    daily: true,
    focus: { id: 'relay', since: now - day },
  };
  const settings = { ...DEFAULT_SETTINGS, technique, firstRunAt: now - day };
  expect(movementPlan([stop], now).stop).toBe(true);
  expect(techniquePlan([], now, technique).pause).toBe(true);
  expect(coachedPlan(settings, [], [], now, 10).technique).toBeUndefined();
  expect(coachedPlan(settings, [], [], now + day, 10).technique?.id).toBe('relay');
  expect(movementPlan([stop], now + day).stop).toBe(false);
  expect(techniquePlan([], now - 1, technique).pause).toBe(false);
});

it('teaches a single audible contrast per study on a matching playable score', () => {
  expect(new Set(artistry.map((t) => t.id)).size).toBe(12);
  expect(new Set(artistry.map((t) => t.song)).size).toBe(6);
  for (const l of artistry) {
    expect(musicalityById(l.prep), l.id).toBeTruthy();
    const music = passage(l.song, l, 'together', true);
    expect(['peak' as const, ...axes].filter((k) => l.a[k] !== l.b[k])).toEqual([
      difference(l).axis,
    ]);
    const a = interpret(l, l.a),
      b = interpret(l, l.b);
    expect(a.clip, l.id).not.toEqual(b.clip);
    expect(a.clip.map((n) => n.pitch)).toEqual(music.notes.map((n) => n.pitch));
    expect(b.clip.map((n) => n.pitch)).toEqual(a.clip.map((n) => n.pitch));
    expect(interpret(l, l.a, true).span).toBeGreaterThan(a.span);
    for (const bar of a.bars) expect(artForBar(l.song, bar.bar)).toBe(l);
    const project = artProject(l.id)!;
    expect(material(project.selection).steps.length).toBe(music.steps.length);
    expect(project.back).toContain(l.id + '&perform');
  }
  expect(artProject('invalid')).toBeUndefined();
  expect(artForBar('fur-elise', 75)).toBeUndefined();
});
it('preserves chords, clear pedal transitions and a monotonic clock even with a peak at either edge', () => {
  for (const l of artistry) {
    for (const peak of [l.from, l.a.peak, l.to]) {
      for (const time of [0, 1, 2] as const) {
        const shape: Shape = { ...l.a, time, peak, ring: 2, touch: 2 };
        const played = interpret(l, shape);
        const plain = interpret(l, { ...shape, time: 0 });
        if (time === 1) expect(played.span).toBeCloseTo(plain.span);
        if (time === 2) expect(played.span).toBeGreaterThan(plain.span);
        expect(played.clip[0]!.at).toBeCloseTo(0);
        expect(
          played.clip.every((n, i, notes) => {
            const previous = notes[i - 1];
            const next = notes.slice(i + 1).find((q) => q.pitch === n.pitch);
            return (
              n.pitch >= 36 &&
              n.pitch <= 96 &&
              n.duration > 0 &&
              n.gain > 0 &&
              n.gain <= 1 &&
              (!previous || n.at >= previous.at) &&
              (!next || n.at + n.duration <= next.at + 1e-6) &&
              (i === 0 ||
                (plain.clip[i - 1]!.at === plain.clip[i]!.at) === (previous!.at === n.at))
            );
          }),
          l.id
        ).toBe(true);
      }
    }
  }
});

it('resumes unfinished readings, then prioritises human feedback without awarding independent listening checks', () => {
  const study = artistry[5]!;
  const entry: ArtReview = {
    ts: now - 100,
    id: study.id,
    shape: study.b,
    intention: 'One gesture',
    clear: false,
    note: 'Listen for a pause',
    source: 'teacher',
  };
  const draft = artistry[8]!;
  const state = {
    reviews: [entry],
    drafts: { [draft.id]: { shape: draft.a, intention: 'Sing', ts: now - 10 } },
  };
  expect(artPlan(state, now).next.topic).toBe(draft);
  const reviewed = {
    ...state,
    reviews: [entry, { ...entry, id: draft.id, ts: now, clear: true }],
  };
  const plan = artPlan(reviewed, now);
  expect(plan.next.topic).toBe(study);
  expect(plan.next.last?.note).toBe('Listen for a pause');
  expect(plan.count).toBe(1);
  expect(
    musicalityPlan(
      { ...DEFAULT_SETTINGS, firstRunAt: now - day, musicality: { artistry: reviewed } },
      [],
      now
    ).completed
  ).toBe(0);
});

it('gives each piece three playable landmarks from the same full score', () => {
  for (const { song } of artistry) {
    const arc = arcs[song]!;
    expect(arc.points).toHaveLength(3);
    for (const [bar] of arc.points) {
      const phrase = passage(song, { from: bar, to: bar + 2 }, 'together', true);
      expect(phrase.steps.length).toBeGreaterThan(0);
      expect(phrase.steps[0]!.bar).toBe(bar);
    }
  }
});
