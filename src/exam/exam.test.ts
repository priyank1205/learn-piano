import { Note } from 'tonal';
import { expect, it } from 'vitest';
import { journey, isPathAttempt } from '../curriculum/progress.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import { keyboardFor } from '../curriculum/check.ts';
import { decodeMessage } from '../midi.ts';
import { stageOf } from '../mastery/repertoire.ts';
import { arrangement } from '../reading/music.ts';
import { songIds } from '../song/catalog.ts';
import { DAY_MS, type SessionRow } from '../store/index.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import type { Study } from '../curriculum/patterns.ts';
import { average, markTimed, recordOf } from './check.ts';
import { recoveryFor, practiceRecord, type PracticeAttempt } from './recovery.ts';
import { blueprintOf, draw, familiar, outline, type Task } from './draw.ts';
import { notate, passagesIn, sourceOf, speller } from './notate.ts';
import { examNeed, examPlan, papers, type Paper } from './plan.ts';
import { decodeAnswer, encodeAnswer, reviewFocus } from './review.ts';
import { packName, reviewPack } from './pack.ts';

const settings = { splitPoint: 60, legatoBandMs: [10, 60] as [number, number] };
const NOON = new Date(2026, 5, 1, 12).getTime();
const seeded = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
const row = (studies: StudyAttempt[], id = 'r' + studies[0]!.ts): SessionRow => ({
  id,
  startTs: studies[0]!.ts,
  endTs: studies[0]!.ts,
  durationMin: 1,
  plannedBudgetMin: null,
  mode: 'free',
  returnMode: 'normal',
  nodeIds: [],
  trackMinutes: {},
  reps: 0,
  correct: 0,
  rollingAccuracy: 0,
  studies,
});
const sat = (paper: Paper, dayIndex: number, pass = true, stage = 'hands') =>
  row([
    {
      key: 'exam/' + stage + '/' + paper,
      ts: NOON + dayIndex * DAY_MS + papers.indexOf(paper) * 60000,
      ms: 60000,
      mode: 'timed',
      result: pass ? 'pass' : 'retry',
      exam: {
        stage,
        paper,
        item: paper + dayIndex,
        title: paper,
        accuracy: pass ? 1 : 0.5,
        cue: '',
      },
    },
  ]);
function perform(study: Study, bpm: number, shift = (i: number) => i * 0) {
  let seq = 0;
  return study.steps
    .flatMap((s, i) =>
      s.keys.flatMap((pitch) =>
        [144, 128].map((status) => {
          const ts =
            10000 +
            (s.at * 60000) / bpm +
            shift(i) +
            (status === 128 ? 0.4 * (60000 / bpm) * 0.25 : 0);
          return decodeMessage([status, pitch, status === 144 ? 100 : 64], ts, {
            portId: 'test',
            seq: seq++,
            now: () => ts,
          })!;
        })
      )
    )
    .sort((a, b) => a.ts - b.ts);
}

it.each(syllabus.map((s) => s.id))(
  'draws four playable papers for %s that a perfect take passes',
  async (stage) => {
    for (let n = 0; n < 12; n++) {
      const random = seeded(n * 7919 + 17);
      for (const paper of papers) {
        const task: Task = await draw(stage, paper, [], {}, NOON, random);
        expect(task.paper).toBe(paper);
        expect(task.item).not.toBe('');
        const studies =
          task.paper === 'ear' ? task.rounds.map((r) => r.study) : [task.study];
        for (const study of studies) {
          const keys = study.steps.flatMap((s) => s.keys);
          expect(keys.length).toBeGreaterThan(0);
          expect(Math.min(...keys)).toBeGreaterThanOrEqual(36);
          expect(Math.max(...keys)).toBeLessThanOrEqual(96);
        }
        if (task.paper === 'ear') continue;
        const [low, high] = keyboardFor(task.study).range;
        const keys = task.study.steps.flatMap((s) => s.keys);
        expect(keys.every((k) => k >= low && k <= high)).toBe(true);
        const marks = markTimed(
          task.study,
          'x',
          task.bpm,
          10000,
          perform(task.study, task.bpm),
          settings
        );
        expect([task.title, marks.accuracy, marks.pulse]).toEqual([task.title, 1, 1]);
        expect(recordOf(task, marks, undefined, NOON, 1000).result).toBe('pass');
      }
    }
  }
);

it('prints exactly the attacks the short check will grade on written papers at every stage', async () => {
  for (const stage of syllabus)
    for (const paper of ['reading', 'piece'] as const) {
      const task = await draw(stage.id, paper, [], {}, NOON, seeded(374));
      if (!('score' in task)) throw new Error();
      const { study } = task;
      for (const [i, target] of study.steps.entries()) {
        const missed = recordOf(
          task,
          { accuracy: 0.2, pulse: 0.2, trouble: i, focus: 'pitch', cue: 'Try again' },
          undefined,
          NOON,
          1500
        );
        const spot = missed.exam.spot!;
        const shown = arrangement(spot.page!);
        expect(shown.bars).toBe(1);
        expect(spot.study.steps.length).toBeLessThanOrEqual(5);
        expect(spot.study.steps[spot.index]!.keys).toEqual(target.keys);
        expect(shown.steps.map((s) => s.keys)).toEqual(
          spot.study.steps.map((s) => s.keys)
        );
        shown.steps.forEach((s, j) => expect(s.at).toBeCloseTo(spot.study.steps[j]!.at));
      }
    }
});

it('preserves the listening task and conceals the keyboard range of the answer', async () => {
  for (const stage of syllabus)
    for (const pick of [0.1, 0.8]) {
      const task = await draw(stage.id, 'ear', [], {}, NOON, () => pick);
      if (task.paper !== 'ear') throw new Error();
      const q = task.rounds[0]!;
      for (const i of [0, q.steps.length - 1]) {
        const missed = recordOf(
          task,
          {
            accuracy: 0.25,
            pulse: task.lesson.bpm ? 0 : undefined,
            trouble: i,
            focus: 'pitch',
            cue: 'Try again',
          },
          undefined,
          NOON,
          1500
        );
        const r = recoveryFor(missed, [], NOON);
        const listen = r.spot.listening!;
        expect(listen.range).toEqual(q.item.range);
        expect(listen.prompt.length).toBeGreaterThan(0);
        expect(r.spot.study.steps[r.index]!.keys).toEqual(q.steps[i]!.keys);
        if (task.lesson.id === 'bass' || task.lesson.id === 'third') {
          expect(listen.prompt.length).toBeGreaterThan(r.spot.study.steps.length);
          expect(r.spot.study.steps.every((s) => s.keys.length === 1)).toBe(true);
        }
      }
    }
});

it('sets each stage harder than the one before and describes every paper', () => {
  const rates = syllabus.map((s) => blueprintOf(s.id).rate);
  expect(rates).toEqual(rates.toSorted((a, b) => a - b));
  for (const s of syllabus)
    for (const paper of papers) expect(outline(s.id)[paper].length).toBeGreaterThan(8);
});

it('never sets a piece you have opened, or one from another stage', async () => {
  const stage = 'patterns';
  const inStage = songIds.filter((id) => blueprintOf(stage).from.includes(stageOf(id)));
  const known = inStage.slice(0, -4);
  const free = new Set(inStage.slice(-4));
  for (let n = 0; n < 10; n++) {
    const task = await draw(stage, 'piece', [], { savedSongs: known }, NOON, seeded(n));
    if (task.paper !== 'piece' || !task.song) throw new Error('no piece');
    expect(free.has(task.song)).toBe(true);
  }
  // With nothing left unopened the paper still sets something new.
  const fallback = await draw(stage, 'piece', [], { savedSongs: inStage }, NOON);
  expect(fallback.paper === 'piece' && fallback.song).toBeUndefined();
  expect(familiar([sat('piece', 0)], { songGoal: 'fur-elise' }).has('fur-elise')).toBe(
    true
  );
});

it('writes real bars that add up and sound the notes in the score', () => {
  let checked = 0;
  for (const id of songIds.filter((_, i) => i % 9 === 0)) {
    const source = sourceOf(id);
    for (const from of passagesIn(id, 4).slice(0, 6)) {
      const { page } = notate(id, from, 4)!;
      for (const staff of ['treble', 'bass'] as const)
        for (let bar = 0; bar < 4; bar++) {
          const marks = page.marks.filter((m) => m.staff === staff && m.bar === bar);
          let tick = 0;
          for (const m of marks) {
            expect(m.tick).toBe(tick);
            expect([1, 2, 3, 4, 6, 8, 12, 16]).toContain(m.length);
            tick += m.length;
          }
          expect(tick).toBe(page.meter * 4);
          const written = marks.flatMap((m) =>
            m.names.map((n) => m.tick + ':' + Note.midi(n))
          );
          const sounding = source
            .at(from + bar)
            .filter((n) => n.staff === staff)
            .map((n) => n.tick + ':' + n.pitch);
          expect(new Set(written)).toEqual(new Set(sounding));
        }
      checked++;
    }
  }
  expect(checked).toBeGreaterThan(60);
});

it('spells notes in the key without double accidentals', () => {
  expect(speller('G')(66)).toBe('F#4');
  expect(speller('Eb')(70)).toBe('Bb4');
  expect(speller('F')(61)).toBe('C#4');
  for (const tonic of ['C', 'F#', 'Gb', 'B', 'Db', 'E'])
    for (let p = 36; p <= 96; p++) {
      const name = speller(tonic)(p);
      expect(Note.midi(name)).toBe(p);
      expect(Note.get(name).acc.length).toBeLessThan(2);
    }
});

it('needs all four papers within two weeks, then a later second set', () => {
  const at = (day: number) => NOON + day * DAY_MS + DAY_MS / 4;
  const first = papers.map((p, i) => sat(p, i * 2));
  const status = (rows: SessionRow[], day: number) => examPlan(rows, at(day)).stages[1]!;
  expect(status(first.slice(0, 3), 5)).toMatchObject({ level: 'open', count: 3 });
  expect(status(first.slice(0, 3), 5).next).toBe('ear');
  expect(status(first, 6)).toMatchObject({ level: 'passed', count: 0, next: undefined });
  // A set spread over a month never adds up.
  expect(
    status(
      [0, 10, 20, 30].map((d, i) => sat(papers[i]!, d)),
      31
    ).level
  ).toBe('open');
  // Passing again straight away is practice, not a confirmation.
  const soon = papers.map((p) => sat(p, 9));
  expect(status([...first, ...soon], 10).level).toBe('passed');
  const later = papers.map((p) => sat(p, 13));
  expect(status(first, 13)).toMatchObject({ next: 'technique', opensAt: undefined });
  expect(status([...first, ...later], 14).level).toBe('confirmed');
});

it('never sends someone back to a stage they skipped', () => {
  const offer = (active: number, start: number, rows: SessionRow[] = []) =>
    examPlan(rows, NOON + DAY_MS, active, start).current.number;
  // Joined at stage 6 a moment ago, so there is nothing taught to check yet.
  expect(offer(5, 5)).toBe(5);
  // Once stage 6 is behind them, that is the one to check.
  expect(offer(6, 5)).toBe(5);
  // From the beginning, it is still the stage just finished.
  expect(offer(5, 0)).toBe(4);
  // Papers already begun come first, wherever they are.
  expect(offer(5, 5, [sat('technique', 0)])).toBe(1);
});

it('keeps a missed paper closed for practice and reports it to the planner', () => {
  const rows = [sat('reading', 0, false)];
  const paper = (now: number) =>
    examPlan(rows, now).stages[1]!.status.find((s) => s.paper === 'reading')!;
  expect(paper(NOON + 3600000)).toMatchObject({ tomorrow: true, open: false });
  expect(paper(NOON + DAY_MS)).toMatchObject({
    tomorrow: false,
    open: false,
    repair: { phase: 'guide' },
  });
  expect(examNeed(rows, NOON + DAY_MS)?.exam.paper).toBe('reading');
  expect(examNeed([...rows, sat('reading', 1)], NOON + 2 * DAY_MS)).toBeUndefined();
  expect(examNeed(rows, NOON + 20 * DAY_MS)).toBeUndefined();
});

it('keeps exam papers out of the path', () => {
  const rows = [sat('technique', 0)];
  expect(isPathAttempt(rows[0]!.studies![0]!)).toBe(false);
  const plan = journey({}, rows, NOON + DAY_MS);
  expect(plan.completed.size).toBe(0);
});

it('marks slips and names a habit rather than one note', async () => {
  const task = await draw('fluency', 'technique', [], {}, NOON, seeded(3));
  if (task.paper !== 'technique') throw new Error();
  const { study, bpm } = task;
  const late = perform(study, bpm, () => 140);
  const marks = markTimed(study, 'x', bpm, 10000, late, settings);
  expect(marks.accuracy).toBe(1);
  expect(marks.pulse).toBeLessThan(0.5);
  expect(marks.cue).toMatch(/about 140 ms late/);
  expect(marks).toMatchObject({ focus: 'pulse', checkClock: true });
  const miss = recordOf(task, marks, undefined, NOON, 5000);
  const history: PracticeAttempt[] = [];
  for (const [i, phase] of ['guide', 'join', 'return'].entries()) {
    const time = NOON + (i === 2 ? DAY_MS : i * 10000);
    const r = recoveryFor(miss, history, time);
    expect(r.phase).toBe(phase);
    const practice = i === 0 ? r.drill.study : r.spot.study;
    const speed = r.bpm!;
    const take = markTimed(
      practice,
      'exam-practice',
      speed,
      10000,
      perform(practice, speed),
      settings
    );
    expect(take).toMatchObject({ accuracy: 1, pulse: 1 });
    history.push(
      practiceRecord(r, time + 5000, 5000, take.accuracy === 1 && take.pulse === 1)
    );
  }
  expect(recoveryFor(miss, history, NOON + DAY_MS + 6000).ready).toBe(true);
  const none = markTimed(study, 'x', bpm, 10000, [], settings);
  expect(none.accuracy).toBe(0);
  expect(recordOf(task, none, undefined, NOON, 1).result).toBe('retry');
  expect(
    average([
      { accuracy: 1, cue: 'a' },
      { accuracy: 0.5, cue: 'b' },
    ])
  ).toEqual({ accuracy: 0.75, pulse: undefined, cue: 'b' });
});

it('brings teacher feedback back safely', () => {
  const answer = {
    by: 'Zoë',
    marks: { rhythm: 3, touch: 1 } as const,
    strength: 'Warm tone “here”',
    next: 'Join bars 3–4',
    entry: 'take-1',
  };
  const code = encodeAnswer(answer);
  expect(decodeAnswer('Hi!\n' + code + '\n')).toEqual(answer);
  expect(decodeAnswer(code.slice(0, 30))).toBeUndefined();
  expect(decodeAnswer('LP1.' + btoa('[]'))).toBeUndefined();
  expect(
    decodeAnswer('LP1.' + btoa('{"marks":{"rhythm":9,"x":1},"next":5}'))
  ).toBeUndefined();
  const review = { ...answer, id: 'r', ts: NOON };
  expect(reviewFocus([review], NOON)?.criterion.id).toBe('touch');
  expect(reviewFocus([review], NOON - 1)).toBeUndefined();
});

it('builds a page that holds only the chosen takes and escapes their titles', () => {
  const html = reviewPack(
    [
      {
        id: 'a"b',
        ts: NOON,
        title: '</script><b>x',
        detail: 'd',
        notes: [{ pitch: 60, at: 0, duration: 0.5 }],
      },
    ],
    NOON
  );
  expect(html).not.toContain('<b>x');
  expect(html.match(/<\/script>/g)).toHaveLength(1);
  expect(html).toContain('[[[60,0,0.5]]]');
  expect(html).not.toMatch(/https?:/);
  expect(packName(NOON)).toBe('piano-review-2026-06-01.html');
  // The inline script has to parse on its own.
  const script = html.match(/<script>([\s\S]*)<\/script>/)![1]!;
  expect(() => new Function(script)).not.toThrow();
});
