import { it, expect } from 'vitest';
import { decodeMessage } from '../midi.ts';
import { DEFAULT_SETTINGS, type SessionRow } from '../store/types.ts';
import { material, archive, earlier } from '../portfolio/model.ts';
import { changeSince } from '../portfolio/coach.ts';
import { coachedPlan } from '../daily/coach.ts';
import { DailyFlow } from '../daily/flow.ts';
import {
  lessons,
  chapters,
  projects,
  byId,
  lab,
  nextLesson,
  projectFor,
  movementFor,
  rhythm,
} from './course.ts';
import {
  compactColumns,
  defaults,
  families,
  rootsFor,
  hands,
  patternId,
  readOptions,
  build,
  sample,
  turnCue,
  type Exercise,
} from './music.ts';
import { freeCheck, timedCheck } from './check.ts';
import { fromBar, sourceBar, studyForBar, prepReturn } from './passage.ts';
import { notesInBar } from '../song/skills/bar.ts';
import { advanced } from './advanced.ts';
import { toolsFor } from './practice.ts';
import {
  controlPlan,
  saveAttempt,
  techniquePlan,
  type Attempt,
  type Ease,
} from './plan.ts';

const day = 86400000;
const now = new Date(2026, 4, 10, 12).getTime();
const settings = { ...DEFAULT_SETTINGS, firstRunAt: now - day };
const start = 3000;
function play(s: Exercise, bpm = s.bpm!, duty?: number) {
  return sample(s, bpm)
    .flatMap(({ pitch, at, duration }, i) => {
      const on = start + at * 1000;
      const hold =
        duty === undefined
          ? duration * 1000
          : (duty * ((s.steps[i + 1]?.at ?? s.beats) - s.steps[i]!.at) * 60000) / bpm;
      return [
        { pitch, ts: on, down: true },
        { pitch, ts: on + hold, down: false },
      ];
    })
    .sort((a, b) => a.ts - b.ts)
    .map(({ pitch, ts, down }, seq) =>
      decodeMessage([down ? 144 : 128, pitch, 100], ts, {
        portId: 'test',
        seq,
        now: () => ts,
      })!
    );
}
function complete(s: Exercise) {
  return (
    s.fingers.length === s.steps.length &&
    s.steps.every(({ keys, at }, i) => {
      const { left = '', right = '' } = s.fingers[i]!;
      return (
        at > (s.steps[i - 1]?.at ?? -1) &&
        at < s.beats &&
        keys.length === left.length + right.length &&
        /^[1-5]+$/.test(left + right) &&
        keys.every(
          (k, j) => Number.isInteger(k) && k >= 36 && k <= 96 && k > (keys[j - 1] ?? 0)
        )
      );
    })
  );
}
it('gives each key a suggested finger and makes each authored check playable at the example tempo', () => {
  expect(new Set(lessons.map((l) => l.id)).size).toEqual(lessons.length);
  expect(projects.length).toBe(chapters.length);
  for (const l of lessons) {
    const s = l.exercise;
    expect(complete(s), l.id).toBe(true);
    expect(freeCheck(l, true, 0, 0).result, l.id).toBe('practice');
    expect(freeCheck(l, false, 0, 0).result, l.id).toBe(s.bpm ? 'practice' : 'pass');
    if (!s.bpm) continue;
    expect(timedCheck(l, play(s), s.bpm, start, settings), l.id).toMatchObject({
      result: 'pass',
      stats: { onTime: s.steps.length },
    });
    const slower = s.bpm - 6;
    expect(timedCheck(l, play(s, slower), slower, start, settings).result, l.id).toBe(
      'practice'
    );
  }
});
it('round trips all 1,296 practice settings and keeps every exercise on 61 keys', () => {
  const ids = new Set<string>();
  for (const family of families)
    for (const root of rootsFor(family))
      for (const hand of hands)
        for (const octaves of [1, 2] as const)
          for (const division of [1, 2, 4] as const) {
            const o = { family, root, hand, octaves, division };
            const id = patternId(o);
            ids.add(id);
            expect(readOptions(id)).toEqual(o);
            const s = build(o);
            const peak = (family.endsWith('arpeggio') ? 3 : 7) * octaves;
            expect(s.steps, id).toHaveLength(peak * 2 + 1);
            expect(complete(s), id).toBe(true);
            expect(s.steps[peak]!.keys[0]! - s.steps[0]!.keys[0]!, id).toBe(octaves * 12);
            expect(s.steps.at(-1)!.keys).toEqual(s.steps[0]!.keys);
            expect(
              s.steps.every(
                ({ keys }, i) =>
                  (hand === 'Both' ? keys[1]! - keys[0]! === 12 : keys.length === 1) &&
                  (!i || (keys[0]! - s.steps[i - 1]!.keys[0]!) * (i <= peak ? 1 : -1) > 0)
              ),
              id
            ).toBe(true);
          }
  expect(ids.size).toBe(1296);
  expect(byId('keys.0.C.Left.6.1')).toBeUndefined();
  expect(byId('keys.0.C.Left.1.1.more')).toBeUndefined();
});
it('changes the descending melodic minor, crosses each hand at a different place and preserves the teacher fingering at the octave', () => {
  const a = build({ ...defaults, root: 'A', family: 'Melodic minor' });
  expect(a.steps.map((s) => s.keys[0])).toEqual([
    69, 71, 72, 74, 76, 78, 80, 81, 79, 77, 76, 74, 72, 71, 69,
  ]);
  const c = build({ ...defaults, hand: 'Both', octaves: 2 });
  expect(
    c.fingers
      .slice(0, 15)
      .map((g) => g.left)
      .join('')
  ).toBe('543213214321321');
  expect(
    c.fingers
      .slice(0, 15)
      .map((g) => g.right)
      .join('')
  ).toBe('123123412312345');
  expect(turnCue(c, 3)).toContain('right thumb');
  expect(turnCue(c, 5)).toContain('left finger 3');
  expect(turnCue(byId('jump')!.exercise, 1)).toBeUndefined();
});
it.each([
  ['elise', 1, 'right', 5],
  ['repeat', 81, 'left', 6],
  ['chromatic', 102, 'right', 9],
  ['elise-flight', 99, 'right', 9],
] as const)(
  'links %s to the pitches in the actual 61-key score',
  (id, bar, part, count) => {
    const m = material({
      song: 'fur-elise',
      from: bar,
      to: bar,
      part,
      full: true,
      compact: true,
    });
    expect(
      byId(id)!
        .exercise.steps.slice(0, count)
        .map((s) => s.keys)
    ).toEqual(m.steps.slice(0, count).map((s) => s.keys));
  }
);
it('isolates a slip in both guided and timed playing, rejects silence and checks all chord notes', () => {
  const l = byId('pass')!;
  expect(freeCheck(l, true, 1, 2)).toMatchObject({
    result: 'practice',
    trouble: 2,
    message: expect.stringContaining('thumb'),
  });
  const s = l.exercise;
  const raw = play(s);
  raw[4] = { ...raw[4]!, pitch: 70 };
  expect(timedCheck(l, raw, s.bpm!, start, settings)).toMatchObject({
    result: 'retry',
    trouble: 2,
  });
  expect(timedCheck(l, [], s.bpm!, start, settings).result).toBe('retry');
  const scale = lab({ ...defaults, hand: 'Both' });
  const missing = play(scale.exercise).slice(1);
  expect(timedCheck(scale, missing, scale.exercise.bpm!, start, settings)).toMatchObject({
    result: 'retry',
    trouble: 0,
  });
});
it.each(['bounce', 'join', 'join-left'])(
  'checks the actual releases in %s, excluding count-in and last note',
  (id) => {
    const l = byId(id)!;
    const s = l.exercise;
    const check = (duty?: number) =>
      timedCheck(l, play(s, s.bpm, duty), s.bpm!, start, settings);
    expect(check().stats.release).toMatchObject({ matched: 8, total: 8 });
    expect(check(0.8)).toMatchObject({
      result: 'retry',
      trouble: 0,
      stats: { onTime: 9, release: { matched: 0, total: 8 } },
    });
    const held = play(s).filter((e) => e.type === 'on');
    expect(timedCheck(l, held, s.bpm!, start, settings).result).toBe('retry');
    const prior = play(s, s.bpm, 0.4)
      .slice(0, 2)
      .map((e) => ({ ...e, ts: e.ts - start }));
    expect(timedCheck(l, [...prior, ...play(s)], s.bpm!, start, settings).result).toBe(
      'pass'
    );
  }
);

function attempt(
  id: string,
  ts: number,
  ease: Ease = 'easy',
  result: Attempt['result'] = 'pass',
  bpm?: number
) {
  const l = byId(id)!;
  const speed = bpm ?? l.exercise.bpm ?? 60;
  return saveAttempt(
    l,
    {
      lesson: id,
      ease,
      message: l.focus,
      take: {
        notes: sample(l.exercise, speed),
        spanMs: 1000,
        corrections: 0,
        assisted: false,
      },
      onTime: l.exercise.steps.length,
    },
    result,
    l.exercise.bpm ? 'timed' : 'independent',
    undefined,
    speed,
    1000,
    ts
  );
}
function row(...studies: Attempt[]): SessionRow {
  return {
    id: 'test',
    startTs: studies[0]!.ts,
    endTs: studies.at(-1)!.ts,
    durationMin: 1,
    plannedBudgetMin: null,
    mode: 'scheduled',
    returnMode: 'normal',
    nodeIds: [],
    trackMinutes: {},
    reps: 0,
    correct: 0,
    rollingAccuracy: 0,
    studies,
  };
}
it('paces reviews by distinct days, gives overdue work one turn and ignores future results', () => {
  const first = attempt('first-touch', now - day);
  const second = attempt('left-thumb', now - day + 100);
  const history = [row(first, second, attempt('walking', now + 1000))];
  expect(techniquePlan(history, now).completed).toBe(2);
  expect(techniquePlan(history, now).next.lesson.id).toBe('first-touch');
  history.push(row(attempt('first-touch', now - 100), attempt('first-touch', now)));
  const plan = techniquePlan(history, now);
  expect(plan.progress[0]).toMatchObject({ days: 2, overdue: -3 });
  expect(plan.next.lesson.id).toBe('walking');
});
it('saves a comfortable tempo below target, steps back after tension and stops after pain', () => {
  const slow = attempt('parallel', now - 100, 'easy', 'practice', 48);
  expect(techniquePlan([row(slow)], now).next).toMatchObject({
    bestTempo: 48,
    speed: 54,
    done: false,
  });
  const tense = attempt('parallel', now - 50, 'tense');
  expect(tense.result).toBe('practice');
  expect(techniquePlan([row(slow, tense)], now).next).toMatchObject({
    bestTempo: 48,
    speed: 48,
    done: false,
    retry: true,
  });
  const history = [row(attempt('parallel', now, 'stop'))];
  expect(techniquePlan(history, now).pause).toBe(true);
  expect(techniquePlan(history, now + day).pause).toBe(false);
  expect(
    coachedPlan({ ...settings, technique: { daily: true } }, [], history, now).technique
  ).toBeUndefined();
});
it('alternates a new technique warm-up with Path and honours the shorter session', () => {
  const history = [row(attempt('first-touch', now - day))];
  expect(coachedPlan(settings, [], [], now).technique).toBeUndefined();
  expect(coachedPlan(settings, [], history, now).technique?.id).toBe('first-touch');
  expect(
    coachedPlan({ ...settings, technique: { daily: false } }, [], history, now).technique
  ).toBeUndefined();
  history[0]!.daily = {
    focus: 'warm-up',
    phrases: 0,
    activeMs: 1000,
    takeaway: '',
    next: '',
  };
  expect(coachedPlan(settings, [], history, now).technique).toBeUndefined();
  const prefer = { ...settings, technique: { daily: true } };
  expect(coachedPlan(prefer, [], [], now, 3).technique).toBeUndefined();
  const p = coachedPlan(prefer, [], [], now, 10);
  expect(p.technique?.id).toBe('first-touch');
  expect(p.study).toBeUndefined();
  function begin() {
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
    f.tick(5000);
    expect(f.stage).toBe(0);
    return f;
  }
  const flow = begin();
  flow.continueTechnique(5100, 1000);
  flow.tick(5200);
  expect(flow.stage).toBe(1);
  expect(flow.work.technique?.id).toBe('first-touch');
  const skip = begin();
  skip.continueTechnique(5200, 0);
  skip.tick(5250);
  expect(skip.stage).toBe(1);
  expect(skip.work.technique).toBeUndefined();
  const stop = begin();
  stop.continueTechnique(5200, 750, true);
  expect(stop.done).toBe(true);
  expect(stop.work.technique?.rest).toBe(true);
});
it('compares the same release exercise at the same tempo in the portfolio', () => {
  const a = attempt('bounce', now - 8000, 'easy', 'retry');
  const b = attempt('bounce', now);
  a.technique.release = { matched: 4, total: 8 };
  b.technique.release = { matched: 8, total: 8 };
  const items = archive(settings, [row(a, attempt('join', now - 2000), b)]);
  const current = items[0]!;
  const prior = earlier(items, current);
  expect(prior).toHaveLength(1);
  expect(current.url).toBe('#/technique?lesson=bounce');
  expect(changeSince(prior[0]!, current)).toContain('8 of 8 releases');
  expect(changeSince(prior[0]!, { ...current, bpm: 50 })).toContain('Different practice');
});

it('continues around the keys without repeating already checked settings', () => {
  const current = lab({ ...defaults, root: 'F', hand: 'Both' });
  const next = nextLesson(
    current,
    new Set([patternId({ ...defaults, root: 'C', hand: 'Both' })])
  );
  expect(next?.options).toEqual({ ...current.options, root: 'G' });
  expect(
    nextLesson(
      current,
      new Set(
        rootsFor(defaults.family).map((root) => patternId({ ...current.options!, root }))
      )
    )
  ).toBeUndefined();
  expect(nextLesson(lessons[0]!, new Set(['left-thumb']))?.id).toBe('walking');
  expect(rhythm(byId('bursts')!)).toBe('4 per beat');
  expect(rhythm(byId('three-two')!)).toBe('3 against 2');
  for (const l of [...lessons, current]) expect(movementFor(l)).toBeTruthy();
});
it('keeps one hand together during a legato check even if the personal keyboard split falls inside it', () => {
  const l = byId('join')!;
  const checked = timedCheck(l, play(l.exercise), 60, start, {
    ...settings,
    splitPoint: 64,
  });
  expect(checked.stats.release).toMatchObject({ matched: 8, total: 8 });
  expect(checked.result).toBe('pass');
});
it('wraps long keyboards between two white notes and gives both rows room', () => {
  for (const low of [48, 50, 52, 53, 55, 57, 59])
    for (const whites of [14, 15, 16, 18, 21, 22]) {
      const split = compactColumns(low, whites);
      const white = [0, 2, 4, 5, 7, 9, 11].indexOf(low % 12);
      expect(split).toBeGreaterThanOrEqual(whites / 2);
      expect(split).toBeLessThan(whites);
      expect([0, 3]).toContain((white + split) % 7);
    }
});
it('explains a late attack and lowers the tempo after a guided slip', () => {
  const lesson = byId('pass')!;
  const raw = play(lesson.exercise);
  raw[4]!.ts += 150;
  expect(timedCheck(lesson, raw, lesson.exercise.bpm!, start, settings)).toMatchObject({
    result: 'retry',
    trouble: 2,
    message: expect.stringContaining('late'),
  });
  const slow = attempt('parallel', now, 'easy', 'practice', 50);
  expect(
    techniquePlan([row({ ...slow, mode: 'guided', trouble: 2 })], now).next
  ).toMatchObject({ speed: 40, retry: true });
});

it('preselects the exact 61-key bar and active part for every application, even if the portfolio already has other takes', () => {
  for (const lesson of lessons) {
    const target = projectFor(lesson.id)!;
    const p = projects[lesson.chapter]!;
    expect(target.selection).toEqual({
      song: p.song,
      part: p.side ?? 'together',
      from: p.bar,
      to: p.bar,
      compact: true,
      full: true,
    });
    expect(material(target.selection).steps.length, lesson.title).toBeGreaterThan(0);
    expect(target.back).toBe('#/technique?lesson=' + lesson.id);
  }
  expect(projectFor('missing')).toBeUndefined();
  expect(projectFor(lab().id)).toBeUndefined();
});

it('pairs each advanced focus with preparation, three studies and a score application', () => {
  expect(advanced.length).toBe(8);
  expect(lessons.filter((l) => l.studio)).toHaveLength(24);
  for (const unit of advanced) {
    const setup = byId(unit.prepare)!;
    expect(setup?.id).toBe(unit.prepare);
    expect(setup.studio).toBeUndefined();
    unit.studies.forEach((s, stage) => {
      const l = byId(s.id)!;
      expect(l.studio?.stage).toBe(stage);
      expect(rhythm(l)).toBe(s.pulse);
      expect(s.pivot).toBeGreaterThan(0);
      expect(s.pivot).toBeLessThan(s.exercise.steps.length);
      expect(projectFor(s.id)?.selection).toMatchObject({
        song: unit.project.song,
        from: unit.project.bar,
        part: unit.project.side ?? 'together',
      });
    });
  }
});

it('keeps the selected landing in both area drills and checks every variation on 61 keys', () => {
  for (const l of lessons.filter((x) => x.studio)) {
    const s = l.exercise;
    for (let i = 1; i < s.steps.length; i++) {
      const [pair, back] = toolsFor(l, i);
      expect(pair!.origin).toEqual([i - 1, i, i - 1, i]);
      if (i >= 2) {
        expect(back!.name).toBe('Build backwards');
        expect(back!.origin.slice(0, 5)).toEqual([i - 1, i, i - 2, i - 1, i]);
        expect(back!.origin.at(-1)).toBe(i);
      }
    }
    for (const w of toolsFor(l, l.studio!.study.pivot)) {
      const tag = l.id + ' ' + w.name;
      const ex = w.music;
      expect(complete(ex), tag).toBe(true);
      expect(w.origin, tag).toHaveLength(ex.steps.length);
      expect(
        ex.steps.every((step, i) =>
          step.keys.every((k) => s.steps[w.origin[i]!]!.keys.includes(k))
        ),
        tag
      ).toBe(true);
      expect(
        timedCheck({ ...l, exercise: ex }, play(ex), ex.bpm!, start, settings).result,
        tag
      ).toBe('pass');
    }
  }
});

it('retains the pulse in either hand and leaves written rests silent', () => {
  const poly = byId('five-four')!;
  const tools = toolsFor(poly, 8);
  expect(tools.find((w) => w.name === 'Left alone')!.music.steps).toHaveLength(16);
  expect(tools.find((w) => w.name === 'Right alone')!.music.steps).toHaveLength(20);
  expect(tools.find((w) => w.name === 'Long then short')).toBeUndefined();
  const together = sample(poly.exercise, 60);
  expect(together[0]!.duration).toBeCloseTo(0.25 * 0.9);
  expect(together[1]!.duration).toBeCloseTo(0.2 * 0.9);
  const relay = byId('relay')!;
  expect(sample(relay.exercise, 60)[3]!.duration).toBeCloseTo(0.25 * 0.9);
  const shapes = toolsFor(relay, 3);
  expect(
    shapes
      .find((w) => w.name === 'Long then short')!
      .music.steps.slice(0, 5)
      .map((x) => x.at)
  ).toEqual([0, 0.375, 0.5, 0.75, 2]);
  const octave = byId('octave-line')!;
  expect(octave.exercise.hand).toBe('Both');
  expect(
    toolsFor(octave, 4).find((w) => w.name === 'Left octaves')!.music.fingers[0]
  ).toEqual({ left: '51' });
});

it('suggests a small increase only after two matching comfortable timed checks', () => {
  const l = byId('relay')!;
  const good = attempt(l.id, now, 'easy', 'practice', 56);
  const guided: Attempt = { ...good, mode: 'guided' };
  const different = { ...good, bpm: 54 };
  const tense = attempt(l.id, now, 'tense', 'practice', 56);
  expect(controlPlan(l, [guided, guided])).toMatchObject({ speed: 56, repeats: 0 });
  expect(controlPlan(l, [good, guided, good])).toMatchObject({
    speed: 60,
    best: 56,
    repeats: 2,
  });
  expect(controlPlan(l, [good, different, good])).toMatchObject({
    speed: 56,
    best: 0,
    repeats: 1,
  });
  expect(controlPlan(l, [good, tense, good])).toMatchObject({ speed: 56, repeats: 1 });
  expect(controlPlan(l, [tense, good, good])).toMatchObject({
    speed: 45,
    best: 56,
    repeats: 0,
  });
  const close = { ...good, bpm: 83 };
  expect(controlPlan(l, [close, close]).speed).toBe(l.exercise.bpm);
  expect(controlPlan(l, [{ ...good, trouble: 0 }, good])).toMatchObject({
    speed: 45,
    best: 0,
  });
});

it('holds an advanced focus until a new comfortable pass and honours daily preferences', () => {
  const focus = { id: 'five-four', since: now - 100 };
  const history = [row(attempt(focus.id, now - day))];
  const cfg = { ...settings, technique: { focus, daily: true } };
  expect(techniquePlan(history, now, { focus }).pinned?.lesson.id).toBe(focus.id);
  expect(coachedPlan(cfg, [], history, now, 10).technique?.id).toBe(focus.id);
  expect(coachedPlan(cfg, [], history, now, 3).technique).toBeUndefined();
  expect(
    coachedPlan({ ...settings, technique: { focus, daily: false } }, [], history, now)
      .technique
  ).toBeUndefined();
  history.push(row(attempt(focus.id, now - 10, 'tense')));
  expect(techniquePlan(history, now, { focus }).next.lesson.id).toBe(focus.id);
  history.push(row(attempt(focus.id, now)));
  expect(techniquePlan(history, now, { focus }).pinned).toBeUndefined();
  expect(
    techniquePlan([], now, { focus: { id: 'missing', since: now } }).next.lesson.id
  ).toBe('first-touch');
});

it('links every curated score to the matching study and back to that bar and range', () => {
  for (const unit of advanced) {
    const { song, bar, side } = unit.project;
    const place = { song, bar, side, compact: true, full: true };
    const prep = studyForBar(place, notesInBar(place))!;
    expect(prep.lesson.id).toBe(unit.studies[2].id);
    const link = fromBar(prep.lesson, prep.place);
    expect(sourceBar(new URLSearchParams(link.split('?')[1]))).toEqual(place);
  }
  expect(sourceBar(new URLSearchParams('piece=fur-elise&bar=126'))).toBeUndefined();
});
it('finds an octave line within a hand but ignores a gap between hands', () => {
  const place = { song: 'fur-elise' as const, bar: 13, compact: false, full: true };
  const notes = [0, 1, 2].flatMap((at) =>
    [60, 72].map((pitch) => ({
      pitch: pitch + at,
      at,
      side: 'right' as const,
      duration: 1,
    }))
  );
  const study = studyForBar(place, notes)!;
  expect(study.lesson.id).toBe('octave-line');
  expect(
    sourceBar(new URLSearchParams(fromBar(study.lesson, study.place).split('?')[1]))
  ).toEqual({ ...place, side: 'right' });
  expect(
    studyForBar(
      place,
      notes.map((n) => ({ ...n, side: n.pitch < 70 ? 'left' : 'right' }))
    )
  ).toBeUndefined();
  expect(studyForBar({ ...place, full: false }, notes)).toBeUndefined();
});
it('reduces a moving cross rhythm to one cycle between shared downbeats', () => {
  for (const [id, size] of [
    ['moving-three-two', 5],
    ['moving-four-three', 7],
    ['five-four', 9],
  ] as const) {
    const l = byId(id)!;
    const cycle = toolsFor(l, l.exercise.steps.length - 1).find((w) => w.cycle)!;
    expect(cycle.music.steps.length).toBe(size);
    expect(cycle.music.steps[0]!.keys.length).toBe(2);
    expect(cycle.music.steps.at(-1)!.keys.length).toBe(2);
    expect(cycle.music.steps.at(-1)!.at).toBe(1);
  }
});

it('returns from preparation to the selected study without losing the score', () => {
  const q = new URLSearchParams(
    'lesson=sweep&prepareFor=high-turn&piece=fur-elise&bar=100&hand=right&range=written'
  );
  expect(prepReturn(byId('sweep')!, q)?.href).toBe(
    '#/technique?lesson=high-turn&piece=fur-elise&bar=100&hand=right&range=written'
  );
  expect(prepReturn(byId('walking')!, q)).toBeUndefined();
});
