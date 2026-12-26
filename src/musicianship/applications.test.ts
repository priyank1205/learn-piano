import { expect, it } from 'vitest';
import type { Performance, Selection } from '../portfolio/capture.ts';
import {
  applicationHistory,
  applicationPlan,
  commissions,
  matchesAttempt,
  recordingProject,
  saveDecision,
  type Decision,
} from './applications.ts';

const today = new Date(2026, 2, 8, 15).getTime();
const tomorrow = new Date(2026, 2, 9).getTime();
const choose: Decision = {
  kind: 'choose',
  note: 'Breathe after the return home.',
  work: 'Unfamiliar score',
  passage: 'First phrase',
};
const first: Decision = { kind: 'first', note: 'The rest was too long.' };
const adapt: Decision = { kind: 'adapt', note: 'Keep the pulse in the bass.' };
const second: Decision = { kind: 'second', note: 'The bass carried me across.' };
const review: Decision = {
  kind: 'review',
  by: 'self',
  note: 'Last release still late.',
  revision: 'Lift the bass earlier in bar 4.',
};
const revise: Decision = { kind: 'revise', note: 'I came in on the beat.' };

it('stages each project separately and reveals the changed request the next local day', () => {
  expect(commissions).toHaveLength(4);
  for (const [index, task] of commissions.entries()) {
    expect(applicationPlan(undefined, index, today)).toMatchObject({
      href: '#/musicianship?application=' + (index + 1),
      started: false,
      ready: true,
      cue: task.brief,
    });
    const begun = saveDecision(undefined, index, today, choose);
    expect(saveDecision(begun, index, today + 1, review)).toBe(begun);
    expect(saveDecision(begun, index, today + 1, { ...first, note: ' ' })).toBe(begun);
    const recorded = saveDecision(begun, index, today + 1, first);
    expect(applicationPlan(recorded, index, today)).toMatchObject({
      step: 'first',
      started: true,
    });
    expect(applicationPlan(recorded, index, tomorrow - 1)).toMatchObject({
      ready: false,
      due: tomorrow,
      done: false,
    });
    expect(saveDecision(recorded, index, tomorrow - 1, adapt)).toBe(recorded);
    expect(applicationPlan(recorded, index, tomorrow)).toMatchObject({
      ready: true,
      cue: task.change,
    });
    expect(applicationPlan(recorded, (index + 1) % 4, tomorrow).started).toBe(false);
  }
});

it('waits for a real revision after feedback, supports retries and keeps self-review distinct', () => {
  const begun = saveDecision(undefined, 0, today, choose);
  const a = saveDecision(begun, 0, today + 1, first);
  const change = saveDecision(a, 0, tomorrow, adapt);
  const b = saveDecision(change, 0, tomorrow + 1, second);
  expect(saveDecision(b, 0, tomorrow + 2, revise)).toBe(b);
  expect(saveDecision(b, 0, tomorrow + 2, { ...review, revision: review.note })).toBe(b);
  const self = saveDecision(b, 0, tomorrow + 2, review);
  expect(applicationPlan(self, 0, tomorrow + 2)).toMatchObject({
    done: false,
    step: 'revise',
    cue: review.revision,
  });
  const retry = 'Count through the join.';
  const missed = saveDecision(self, 0, tomorrow + 3, { ...revise, retry });
  expect(applicationPlan(missed, 0, tomorrow + 3)).toMatchObject({
    done: false,
    cue: retry,
  });
  const complete = saveDecision(missed, 0, tomorrow + 4, revise);
  expect(applicationPlan(complete, 0, tomorrow + 4)).toMatchObject({
    done: true,
    needsListener: true,
    ready: false,
  });
  expect(saveDecision(complete, 0, tomorrow + 5, review)).toBe(complete);
  const report = saveDecision(complete, 0, tomorrow + 5, {
    ...review,
    by: 'teacher',
    note: 'The silence sounds rushed.',
  });
  expect(applicationPlan(report, 0, tomorrow + 5).done).toBe(false);
  const revised = saveDecision(report, 0, tomorrow + 6, revise);
  expect(applicationPlan(revised, 0, tomorrow + 6)).toMatchObject({
    done: true,
    needsListener: false,
  });
  const next = saveDecision(revised, 0, tomorrow + 7, {
    ...choose,
    work: 'Another work',
  });
  expect(applicationPlan(next, 0, tomorrow + 7)).toMatchObject({
    done: false,
    step: 'first',
  });
  const history = applicationHistory(next);
  expect(history.map((x) => x.note)).toHaveLength(10);
  expect(history[1]!.detail).toContain('Self-reported');
  expect(history[4]!.detail).toContain('Self-review');
  expect(history[7]!.detail).toContain('Teacher feedback');
  expect(history[9]!.detail).toContain('Another work');
  expect(history.every((x) => !x.recording)).toBe(true);
});

it('links only fresh, matching, nonempty MIDI takes once and keeps the original portfolio IDs', () => {
  const selection: Selection = {
    song: 'fur-elise',
    from: 3,
    to: 6,
    full: true,
    compact: true,
    part: 'together',
  };
  const take: Performance = {
    selection,
    id: 'play-a',
    ts: today + 1,
    source: 'midi',
    timed: false,
    bpm: 72,
    recital: 'private',
    trace: { changes: 1, bars: [], faults: [] },
    take: {
      notes: [{ pitch: 60, at: 0, duration: 0.4 }],
      assisted: false,
      spanMs: 400,
      corrections: 0,
    },
  };
  const start = saveDecision(undefined, 0, today, { ...choose, selection });
  const p = applicationPlan(start, 0, today);
  const query = new URLSearchParams('record&application=1&recital=private');
  expect(recordingProject(start, query, selection, today)?.href).toBe(p.href);
  expect(
    recordingProject(start, query, { ...selection, from: 2 }, today)
  ).toBeUndefined();
  expect(recordingProject(undefined, query, selection, today)).toBeUndefined();
  for (const patch of [
    { ts: today },
    { ts: tomorrow },
    { source: 'screen' },
    { selection: { ...selection, to: 5 } },
    { selection: { ...selection, compact: false } },
    { take: { ...take.take, notes: [] } },
  ] satisfies Partial<Performance>[]) {
    expect(matchesAttempt(p, { ...take, ...patch }, today + 2)).toBe(false);
  }
  const row = { ...first, recording: take.id };
  expect(saveDecision(start, 0, today + 2, row)).toBe(start);
  const a = saveDecision(start, 0, today + 2, row, take);
  expect(recordingProject(a, query, selection, today + 3)).toBeUndefined();
  const change = saveDecision(a, 0, tomorrow, adapt);
  const newer = { ...take, ts: tomorrow + 1 };
  expect(
    saveDecision(change, 0, tomorrow + 2, { ...second, recording: take.id }, newer)
  ).toBe(change);
  const b = saveDecision(
    change,
    0,
    tomorrow + 2,
    { ...second, recording: 'play-b' },
    { ...newer, id: 'play-b' }
  );
  expect(applicationHistory(b).map((x) => x.recording)).toEqual([
    undefined,
    'play-a',
    undefined,
    'play-b',
  ]);
});
