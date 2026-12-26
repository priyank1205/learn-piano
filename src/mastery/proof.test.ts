import { expect, it } from 'vitest';
import { courses, type Course } from '../curriculum/entry.ts';
import { isPathAttempt, type StudyAttempt } from '../curriculum/progress.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import { decodeMessage, type NormalizedEvent } from '../midi.ts';
import { familiar } from '../exam/draw.ts';
import { DEFAULT_SETTINGS, type Settings, type SessionRow } from '../store/types.ts';
import {
  newChallenge,
  evaluate,
  recordProof,
  type Challenge,
  type Decision,
} from './challenge.ts';
import {
  afterDays,
  confidence,
  passes,
  proofHistory,
  firstDistinct,
  type PageVisit,
  type Phase,
  type Proof,
} from './proof.ts';
import type { Step } from './skills.ts';

const today = new Date(2026, 11, 9, 23, 52).getTime();
const at = (days: number) => afterDays(today, days) + 10000;
const settings: Settings = { ...DEFAULT_SETTINGS, firstRunAt: at(-1) };
const goal: Step = {
  earned: today,
  id: 'l',
  index: 0,
  title: 'First lesson',
  met: true,
  done: true,
  evidence: '',
  due: -1,
};
const take = {
  notes: [{ at: 0, pitch: 60, duration: 0.4 }],
  corrections: 0,
  spanMs: 4000,
  assisted: false,
};
function saved(
  days: number,
  phase: Phase,
  course: Course = 'reading',
  item = 'piece' + days
): Proof {
  const page: PageVisit = {
    course,
    phase,
    stage: 'notes',
    ts: at(days),
    item,
    fingerprint: item,
  };
  return {
    page,
    title: item,
    criterion: true,
    accuracy: 1,
    pulse: 1,
    take,
    cue: 'Keep going',
  };
}
const log = (p: Proof) => recordProof(p, 60, p.page.ts + 3000, 3000);
function status(
  now: number,
  proofs: Proof[],
  band = [goal],
  course: Course = 'reading',
  extra: PageVisit[] = [],
  attempts: StudyAttempt[] = proofs.map(log)
) {
  const history = proofHistory(
    { ...settings, skillPages: [...proofs.map((p) => p.page), ...extra] },
    [{ studies: attempts } as SessionRow],
    now
  );
  return confidence(course, 'notes', band, history, now);
}
const recall = saved(7, 'retain'),
  transfer = saved(8, 'transfer');
it('starts the clock at the last distinct goal, never a repeat or a placement', () => {
  expect(
    firstDistinct(
      [{ ts: 1 }, { ts: 2 }, { ts: 3 }, { ts: 4 }],
      (a) => (a.ts < 3 ? 'one' : 'two'),
      2
    )
  ).toBe(3);
  expect(
    status(at(100), [recall, transfer], [{ ...goal, earned: undefined }]).verified
  ).toBe(false);
  expect(
    status(at(10), [recall, transfer], [goal, { ...goal, earned: at(3) }])
  ).toMatchObject({ ready: true, phase: 'retain', verified: false });
  expect(status(at(7) - 10001, []).ready).toBe(false);
  expect(status(at(7) - 10000, []).ready).toBe(true);
  expect(status(at(10), [saved(6, 'retain'), transfer]).verified).toBe(false);
  expect(status(at(7) + 9000, [recall, transfer])).toMatchObject({
    status: 'Retained',
    ready: false,
    phase: 'transfer',
  });
  expect(status(at(8), [recall]).ready).toBe(true);
  expect(status(at(9), [transfer, recall])).toMatchObject({
    verified: true,
    ready: false,
    refresh: false,
  });
  expect(isPathAttempt(log(recall))).toBe(false);
});
it('rejects same-day, replayed, familiar, interrupted, guided and cross-skill evidence', () => {
  for (const other of [
    saved(7, 'transfer'),
    saved(8, 'transfer', 'ear'),
    saved(8, 'transfer', 'reading', recall.page.item),
    { ...transfer, page: { ...transfer.page, familiar: true } },
    { ...transfer, page: { ...transfer.page, stage: 'hands' } },
    { ...transfer, page: { ...transfer.page, fingerprint: recall.page.fingerprint } },
    { ...transfer, take: { ...take, assisted: true } },
    { ...transfer, take: { ...take, notes: [] } },
  ]) {
    expect(status(at(10), [recall, other]).verified).toBe(false);
  }
  const played = log(transfer);
  for (const override of [
    { mode: 'guided' as const },
    { result: 'practice' as const },
    { ts: today },
    { proof: { ...transfer, pulse: 0.4 } },
  ])
    expect(
      status(
        at(10),
        [recall, transfer],
        [goal],
        'reading',
        [],
        [log(recall), { ...played, ...override }]
      ).verified
    ).toBe(false);
  expect(
    status(at(10), [recall], [goal], 'reading', [], [log(recall), played]).verified
  ).toBe(false);
  expect(
    status(at(8) + 8000, [recall], [goal], 'reading', [transfer.page])
  ).toMatchObject({ verified: false, ready: false });
  expect(status(at(9), [recall], [goal], 'reading', [transfer.page]).ready).toBe(true);
  const familiarFirst = { ...transfer.page, ts: at(6), familiar: true };
  expect(
    status(at(10), [recall, transfer], [goal], 'reading', [familiarFirst]).verified
  ).toBe(false);
  expect(
    status(
      at(10),
      [recall, { ...transfer, page: { ...transfer.page, song: 'same' } }],
      [goal],
      'reading',
      [{ ...familiarFirst, item: 'early', fingerprint: 'early', song: 'same' }]
    ).verified
  ).toBe(false);
});
it('separates old achievements from current readiness and responds to later slips', () => {
  const both = [recall, transfer];
  expect(status(at(38) - 10001, both).refresh).toBe(false);
  expect(status(at(38), both)).toMatchObject({
    verified: true,
    refresh: true,
    status: 'Refresh due',
    ready: true,
  });
  expect(status(at(12), both, [{ ...goal, setback: at(11) }])).toMatchObject({
    verified: false,
    ready: true,
    retry: true,
  });
  const failed = { ...saved(38, 'transfer'), accuracy: 0.56 };
  expect(status(at(38) + 4000, [...both, failed])).toMatchObject({
    verified: false,
    ready: false,
    retry: true,
    phase: 'retain',
  });
  expect(status(at(39), [...both, saved(38, 'transfer')])).toMatchObject({
    verified: true,
    refresh: false,
  });
  expect(status(at(39), [recall, saved(38, 'transfer')])).toMatchObject({
    verified: false,
    ready: true,
    phase: 'retain',
  });
});
it.each(['musicality', 'improv'] as const)(
  'needs specific listener evidence for %s',
  (course) => {
    const a = saved(7, 'retain', course),
      b = saved(8, 'transfer', course);
    const valid = {
      ...b,
      witness: 'listener' as const,
      note: 'The second half changed.',
    };
    for (const attempt of [b, { ...valid, criterion: false }, { ...valid, note: ' ' }])
      expect(passes(attempt)).toBe(false);
    expect(status(at(9), [a, valid], [goal], course).verified).toBe(true);
  }
);

function play(c: Challenge, variation = true) {
  const origin = 1500;
  const end = origin + (c.study.beats * 60000) / c.bpm;
  const events: NormalizedEvent[] = [];
  const notes = c.study.steps.flatMap(({ keys, at }, i) =>
    keys.map((n) => {
      const pitch =
        c.page.course === 'improv' && variation && i === c.study.steps.length - 1
          ? n === 60
            ? 62
            : 60
          : n;
      const ts = origin + (at * 60000) / c.bpm;
      for (const down of [true, false])
        events.push(
          decodeMessage(
            [down ? 144 : 128, pitch, down ? 100 : 64],
            ts + (down ? 0 : 60),
            { portId: 'fixture', seq: events.length, now: () => ts }
          )!
        );
      return { pitch, at: (ts - origin) / 1000, duration: 0.06 };
    })
  );
  events.sort((a, b) => a.ts - b.ts);
  return { origin, end, events, take: { ...take, notes } };
}
function randomFrom(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
it('grades a complete MIDI performance across all six skills, nine stages and both checks on fresh material', async () => {
  const pages: PageVisit[] = [];
  const state = { ...settings, skillPages: pages };
  const random = randomFrom(137);
  for (const stage of syllabus)
    for (const phase of ['retain', 'transfer'] as const)
      for (const course of courses) {
        const c = await newChallenge(
          state,
          [],
          stage.id,
          course,
          phase,
          today + pages.length,
          random
        );
        const decision: Decision = {
          prediction: c.question?.correct,
          easy: true,
          intention: 1,
          heard: 1,
          witness: 'teacher',
          note: 'Clear change at the end.',
        };
        expect(
          pages.some(
            (p) => p.fingerprint === c.page.fingerprint || p.item === c.page.item
          )
        ).toBe(false);
        if (c.page.song) expect(familiar([], state).has(c.page.song)).toBe(false);
        pages.push(c.page);
        const p = play(c);
        const good = evaluate(c, p, state, decision);
        expect(passes(good), [stage.id, phase, course, good.cue].join(' ')).toBe(true);
        expect(good.example).toBeUndefined();
        const missed = evaluate(c, { ...p, events: [] }, state, decision);
        expect(passes(missed)).toBe(false);
        if (course === 'reading') {
          expect(missed.example?.notes[0]?.at).toBe(0);
          expect(missed.example?.notes.every((n) => n.duration > 0)).toBe(true);
        }
        if (course === 'theory')
          expect(passes(evaluate(c, p, state, { prediction: -1 }))).toBe(false);
        if (course === 'technique')
          expect(passes(evaluate(c, p, state, { easy: false }))).toBe(false);
        if (course === 'improv')
          expect(passes(evaluate(c, play(c, false), state, decision))).toBe(false);
        if (course === 'musicality')
          expect(passes(evaluate(c, p, state, { ...decision, heard: 0 }))).toBe(false);
      }
  expect(pages).toHaveLength(108);
}, 20000);
