import { it, expect } from 'vitest';
import { decodeMessage } from '../midi.ts';
import { keyboardRange } from '../curriculum/check.ts';
import { journey } from '../curriculum/progress.ts';
import { Rehearsal } from '../daily/music.ts';
import { DAY_MS, type SessionRow } from '../store/index.ts';
import { earPlan, lessons, type Lesson } from './lessons.ts';
import { clip, generate, draw, excerpt, isolate, type Exercise } from './music.ts';
import { assess, feedbackForKey, outcome, previewEvent, recordOf } from './check.ts';

const config = { splitPoint: 60, legatoBandMs: [10, 60] as [number, number] };
const find = (id: Lesson['id']) => lessons.find((l) => l.id === id)!;
const build = (id: Lesson['id'], seed = 391333677) => excerpt(generate(find(id), seed));
const independent = { preview: false, assisted: false, listens: 1, silent: false };
const good = { accuracy: 1, cue: '' };
const origin = 2580;
function input(exercise: Exercise, offset = 0) {
  return clip(exercise.answer, exercise.item.bpm)
    .flatMap((tone, i) =>
      [true, false].map((down) => {
        const time = origin + offset + (tone.at + (down ? 0 : tone.duration)) * 1000;
        return decodeMessage([down ? 144 : 128, tone.pitch, down ? 100 : 64], time, {
          portId: 'test',
          seq: i * 2 + Number(!down),
          now: () => time,
        })!;
      })
    )
    .sort((a, b) => a.ts - b.ts);
}

it.each(lessons)(
  'generates playable prompts with real MIDI and screen answers for $title',
  (lesson) => {
    const seen = new Set<string>();
    const base = generate(lesson, 10);
    const keyboard = keyboardRange(...base.range);
    for (let i = 1; i <= 24; i++) {
      const item = generate(lesson, (i * 228147113) >>> 0);
      expect(item.range).toEqual(base.range);
      expect(item.prompt.length).toBeGreaterThan(0);
      const exercise = excerpt(item);
      seen.add(item.fingerprint);
      expect(
        item.answer.every(
          (s) => s.pitch >= 36 && s.pitch <= 96 && keyboard.bindings[s.pitch]
        )
      ).toBe(true);
      expect(item.answer.every((s) => s.at >= 0 && s.at + s.duration <= item.beats)).toBe(
        true
      );
      const played = input(exercise);
      const result = assess(exercise, played, origin, config, new Set(), lesson.bpm);
      expect(result.accuracy).toBe(1);
      expect(
        outcome(exercise, result, {
          ...independent,
          listens: lesson.limit,
          bpm: lesson.bpm,
        })
      ).toBe('pass');
      const screen = new Rehearsal();
      for (const step of exercise.steps) {
        expect(step.keys.some((k) => step.continuing.includes(k))).toBe(false);
        for (const pitch of step.keys)
          screen.play(
            { pitch, down: true, ts: step.at * 800 },
            step,
            true,
            false,
            true,
            step.continuing
          );
      }
      expect(screen.cursor).toBe(exercise.steps.length);
      const hand = new Rehearsal();
      for (const event of played) {
        const step = exercise.steps[hand.cursor];
        if (!step || event.type === 'cc') continue;
        hand.play(
          { pitch: event.pitch, down: event.type === 'on', ts: event.ts },
          step,
          false,
          false,
          true,
          step.continuing
        );
      }
      expect(hand.cursor).toBe(exercise.steps.length);
      expect(hand.corrections).toBe(0);
    }
    expect(seen.size).toBeGreaterThanOrEqual(lesson.goal);
  }
);

it('starts on middle C and asks for the second sound only', () => {
  const first = draw(find('direction'), new Set(), undefined, true);
  expect(first.anchor).toContain('C4');
  expect(first.prompt[0]!.pitch).toBe(60);
  expect([59, 62]).toContain(first.answer[0]!.pitch);
  expect(first.answer[0]!.pitch).toBe(first.prompt[1]!.pitch);
  expect(first.answer.length).toBe(1);
  const exercise = excerpt(first);
  expect(feedbackForKey(exercise, 0, 70)).toContain('lower');
  expect(feedbackForKey(exercise, 0, 52)).toContain('higher');
});

it('separates what is heard from what must be supplied, including reference chords', () => {
  const home = build('home');
  expect(home.prompt.length).toBeGreaterThan(home.answer.length);
  expect(home.answer.length).toBe(1);
  expect(home.prompt.at(-1)!.pitch).toBe(home.answer[0]!.pitch);
  const bass = build('bass');
  expect(bass.steps).toHaveLength(4);
  for (const step of bass.steps)
    expect(step.keys[0]).toBe(
      Math.min(...bass.prompt.filter((n) => n.at === step.at).map((n) => n.pitch))
    );
  const move = build('move');
  expect(move.prompt[0]!.pitch).not.toBe(move.answer[0]!.pitch);
  const third = build('third');
  expect(third.answer[0]!.pitch).toBe(third.prompt[1]!.pitch);
});

it('keeps two-bar practice, hand isolation, reveals, extra listens and silent takes out of progress', () => {
  const full = build('song');
  const part = excerpt(full.item, 'melody', 4);
  expect(part.steps[0]!.at).toBe(0);
  expect(part.prompt.every((n) => n.part === 'melody' && n.at < 8)).toBe(true);
  expect(isolate(part, 1, 80).length).toBe(2);
  expect(outcome(part, good, independent)).toBe('practice');
  for (const patch of [
    { assisted: true },
    { silent: true },
    { preview: true },
    { listens: 0 },
    { listens: 6 },
  ])
    expect(outcome(full, good, { ...independent, ...patch })).toBe('practice');
  expect(outcome(build('transpose'), good, independent)).toBe('practice');
  expect(outcome(build('transpose'), good, { ...independent, listens: 0 })).toBe('pass');
});

it('grades first responses, wrong pitches and late beats independently', () => {
  const echo = build('echo');
  expect(assess(echo, input(echo), origin, config, new Set([1])).trouble).toBe(1);
  const solo = build('direction');
  const wrong = assess(
    solo,
    input(solo).map((e) => ({ ...e, pitch: 55 })),
    origin,
    config,
    new Set()
  );
  expect(wrong.accuracy).toBe(0);
  const timed = build('melody');
  const result = assess(
    timed,
    input(timed, 160),
    origin,
    config,
    new Set(),
    timed.item.bpm
  );
  expect(result).toMatchObject({ accuracy: 1, timing: 0, focus: 'rhythm' });
  expect(outcome(timed, result, { ...independent, bpm: timed.item.bpm })).toBe('retry');
  expect(outcome(timed, { ...good, timing: 1 }, { ...independent, bpm: 48 })).toBe(
    'practice'
  );
});

it('revisits mastered levels, counts distinct challenges and leaves Path and sight-reading alone', () => {
  const ts = Date.now() - DAY_MS * 2;
  const entries = [1, 1, 2].map((i) =>
    recordOf(build('direction', i * 247542389), good, independent, ts, 2000, 650)
  );
  const rows = [{ studies: entries }] as SessionRow[];
  expect(earPlan(rows, ts).next.count).toBe(2);
  entries.push(recordOf(build('direction', 4 * 247542389), good, independent, ts, 2000));
  expect(earPlan(rows, ts).next.index).toBe(1);
  expect(earPlan(rows, ts + DAY_MS).review?.index).toBe(0);
  expect(journey({}, rows, ts).completed.size).toBe(0);
});

it('retains the entire melody and its accompaniment across three new keys', () => {
  const original = build('song');
  const keys = new Set<string>();
  for (let i = 0; i < 3; i++) {
    const moved = draw(find('transpose'), keys);
    expect(keys.has(moved.fingerprint)).toBe(false);
    keys.add(moved.fingerprint);
    const distance = moved.answer[0]!.pitch - original.answer[0]!.pitch;
    expect(distance).toBeGreaterThan(0);
    expect(moved.answer).toEqual(
      original.answer.map((n) => ({ ...n, pitch: n.pitch + distance }))
    );
    expect(excerpt(moved).steps.length).toBe(96);
  }
});
it('checks screen taps against the count-in but keeps them out of saved passes', () => {
  const exercise = build('pulse');
  const taps = input(exercise).map((n, i) =>
    previewEvent({ pitch: n.pitch, ts: n.ts, down: n.type === 'on' }, i)
  );
  const bpm = exercise.item.bpm;
  const result = assess(exercise, taps, origin, config, new Set(), bpm);
  expect(result).toMatchObject({ accuracy: 1, timing: 1 });
  expect(taps.every((e) => e.portId === 'ear-screen-preview')).toBe(true);
  expect(outcome(exercise, result, { ...independent, preview: true, bpm })).toBe(
    'practice'
  );
});

it('retains the last unearned key after practising it, then rotates keys for review', () => {
  const lesson = find('transpose');
  const earned = new Set<string>();
  for (let i = 0; i < 2; i++) earned.add(draw(lesson, earned).fingerprint);
  const last = draw(lesson, earned).fingerprint;
  expect(draw(lesson, earned, last).fingerprint).toBe(last);
  earned.add(last);
  expect(draw(lesson, earned, last).fingerprint).not.toBe(last);
});

it('keeps the right bar after a last-bar correction in a four-bar excerpt', () => {
  const item = build('ensemble').item;
  const section = excerpt(item, 'full', 2);
  const trouble = section.steps.length - 1;
  const saved = recordOf(section, { ...good, trouble }, independent, 101, 2000);
  expect(saved.ear?.bar).toBe(3);
  const tail = excerpt(item, 'full', saved.ear!.bar);
  expect(tail.study.beats).toBe(4);
  expect(tail.steps[0]!.at).toBe(0);
  expect(tail.steps.at(-1)!.keys).toEqual(section.steps[trouble]!.keys);
});

it('builds new two-hand material in all twelve major and minor keys with playable voicings', () => {
  const keys = new Set<string>();
  for (let i = 1; i <= 240; i++) {
    const item = generate(find('arrange'), (i * 2654435761) >>> 0);
    keys.add(item.anchor);
    const lower = excerpt(item, 'left');
    const upper = excerpt(item, 'melody');
    expect(lower.steps).toHaveLength(4);
    expect(upper.steps.some((s) => s.at % 1 !== 0)).toBe(true);
    const board = keyboardRange(...item.range);
    expect(item.answer.every((s) => board.bindings[s.pitch])).toBe(true);
    for (const step of lower.steps) {
      expect(step.keys).toHaveLength(3);
      const top = Math.max(...step.keys);
      expect(top - Math.min(...step.keys)).toBeLessThan(12);
      expect(
        upper.steps
          .filter((s) => s.at >= step.at && s.at < step.at + 4)
          .every((s) => s.keys[0]! > top)
      ).toBe(true);
    }
  }
  expect(keys.size).toBe(24);
});

it('keeps the requested inner voice between the two sounding outer voices', () => {
  const { prompt, answer } = build('inside');
  for (const n of answer) {
    const sounding = prompt.filter((s) => s.at <= n.at && s.at + s.duration > n.at);
    const pitches = sounding.map((s) => s.pitch).sort((a, b) => a - b);
    expect(pitches).toHaveLength(3);
    expect(pitches[1]).toBe(n.pitch);
  }
});

it('tells a wrong key from a chord that arrives in pieces', () => {
  const chord = lessons
    .map((l) => build(l.id))
    .find(
      (e) => !e.item.lesson.bpm && e.steps.length === 1 && e.steps[0]!.keys.length > 2
    )!;
  const rolled = input(chord).map((e, i) => ({ ...e, ts: e.ts + i * 400 }));
  expect(assess(chord, rolled, origin, config, new Set()).cue).toContain('land');
  const wrong = assess(chord, input(chord), origin, config, new Set([0]));
  expect(wrong.accuracy).toBe(0);
  expect(wrong.cue).toContain('outside the chord');
  expect(wrong.cue).not.toContain('found the shape');
});
