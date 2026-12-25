import { it, expect } from 'vitest';
import { dayStart, DAY_MS } from '../store/weeks.ts';
import { songIds } from '../song/catalog.ts';
import { decodeMessage } from '../midi.ts';
import { material, entry } from '../portfolio/model.ts';
import { loadScore, isEdition } from '../song/editions/index.ts';
import { findWork } from '../recital/programmes.ts';
import { matchesTake } from '../recital/plan.ts';
import {
  library,
  locationOf,
  selected,
  personal,
  progress,
  qualifies,
  feedback,
  calendar,
  type Entry,
  type Response,
} from './plan.ts';
import {
  steps,
  audience,
  rooms,
  stepOf,
  settle,
  feelings,
  type Step,
  type Feeling,
} from './path.ts';
import { matchesStart, observe, scope } from './evidence.ts';

const now = new Date(2026, 11, 25, 18).getTime();
const tomorrow = dayStart(now) + DAY_MS + 1;
const piece = library('fur-elise');
const response: Response = {
  source: 'listener',
  heard: 'continuous',
  note: 'The line held.',
};
const run = (step: Step, ts = now): Entry => ({
  step,
  ts,
  key: piece.key,
  mark: locationOf(piece),
  intention: piece.intention,
  duration: 32,
  before: 'rush',
  after: 'rush',
  outcome: 'steady',
  didTask: true,
  response: audience(step) ? response : undefined,
});
const full = steps.map((s, i) => run(s, now - steps.length + i));
const plan = (entries: Entry[], time = now) => progress({ entries }, piece, time);
it('offers a small first step and can switch between personal and library projects', () => {
  expect(plan([]).next).toBe('opening');
  expect(selected(undefined)).toEqual(piece);
  expect(selected(undefined, null, 'first-snow').song).toBe('first-snow');
  const other = {
    key: personal(' Set   One '),
    title: 'Set one',
    landmark: 'The slow movement',
    intention: 'Keep it moving',
  };
  expect(personal('set ONE')).toBe(other.key);
  expect(selected({ projects: [other], current: other.key })).toBe(other);
  expect(scope(other)).toBeUndefined();
  expect(stepOf('constructor')).toBeUndefined();
  expect(selected(undefined, '__proto__')).toEqual(piece);
  expect(plan([{ ...run('opening'), key: other.key }]).count).toBe(0);
});
it('offers an inside entry within every catalogue score', () => {
  for (const song of songIds) {
    const p = library(song);
    expect(p.bar, song).toBeGreaterThan(1);
    expect(p.bar, song).toBeLessThan(p.bars!);
    expect(scope(p, true)!.to).toBeLessThanOrEqual(p.bars!);
    expect(p.landmark.trim()).toBeTruthy();
  }
});
it.each(steps)('keeps nerves independent of the result on %s', (step) => {
  for (const before of Object.keys(feelings) as Feeling[]) {
    expect(settle(before, locationOf(piece))).toBeTruthy();
    expect(
      qualifies({ ...run(step), before, after: 'tight', outcome: 'recovered' })
    ).toBe(true);
  }
  expect(qualifies({ ...run(step), didTask: false })).toBe(false);
  expect(qualifies({ ...run(step), outcome: 'restart' })).toBe(false);
  expect(qualifies({ ...run(step), outcome: 'stopped' })).toBe(false);
  expect(rooms[step].retry).toBeTruthy();
});
it('lets a performer pause and rejoin in a real run while protecting the pulse exercise', () => {
  const resumed = {
    ...run('stage'),
    outcome: 'rejoined' as const,
    response: { ...response, heard: 'returned' as const },
  };
  expect(qualifies(resumed)).toBe(true);
  expect(plan([resumed]).recovered).toBe(1);
  expect(qualifies({ ...resumed, step: 'slip' })).toBe(false);
  expect(qualifies({ ...run('blank'), checked: false })).toBe(false);
  expect(qualifies({ ...run('noise'), mark: ' ' })).toBe(false);
});
it('separates solo practice, missing testimony and a broken performance from audience days', () => {
  for (const step of steps.filter(audience)) {
    for (const invalid of [
      undefined,
      { ...response, note: ' ' },
      { ...response, heard: 'lost' as const },
    ]) {
      const n = { ...run(step), response: invalid };
      expect(qualifies(n)).toBe(false);
      expect(feedback(n)).toBeTruthy();
    }
    expect(
      qualifies({ ...run(step), response: { ...response, source: 'teacher' } })
    ).toBe(true);
  }
  expect(plan([run('group'), run('friend')]).days).toBe(0);
});
it('never adds a second day from two runs today, a future date or another piece', () => {
  const one = plan([...full, run('stage'), run('stage', tomorrow)]);
  expect(one.count).toBe(one.total - 1);
  expect(one.waiting).toBe(true);
  expect(one.next).toBeUndefined();
  expect(plan(full, tomorrow).next).toBe('stage');
  expect(
    plan([...full, { ...run('stage', tomorrow), key: 'other' }], tomorrow).done
  ).toBe(false);
  const two = plan([...full, run('stage', tomorrow)], tomorrow);
  expect(two.count).toBe(9);
  expect(two.done).toBe(true);
  expect(plan(two.history, tomorrow + DAY_MS * 14).next).toBe('dress');
});
it('offers one specific change after a restart and a break after stopping', () => {
  const n = { ...run('dress'), outcome: 'restart' as const };
  expect(plan([n]).next).toBe('blank');
  expect(feedback(n)).toContain(piece.landmark);
  const stopped = { ...n, outcome: 'stopped' as const };
  expect(plan([stopped]).next).toBeUndefined();
  expect(plan([stopped], tomorrow).next).toBe('opening');
});
it('uses the local event date without advancing or awarding checks', () => {
  expect(calendar('2026-12-25', now)).toBe(0);
  expect(calendar('2026-12-26', now)).toBe(1);
  expect(calendar(undefined, now)).toBeUndefined();
  expect(calendar('invalid', now)).toBeUndefined();
  const event = progress({}, { ...piece, date: '2026-12-25' }, now);
  expect(event.next).toBe('stage');
  expect(event.count).toBe(0);
});
it('avoids another live invitation after an event, including without a listener report', () => {
  const show = { ...piece, date: '2026-12-25' };
  const missing = { ...run('stage', now - 50), response: undefined };
  const done = progress({ entries: [missing] }, show, now);
  expect(done.eventToday).toBe(false);
  expect(done.days).toBe(0);
  expect(done.next).toBeUndefined();
  expect(progress({ entries: [missing, run('opening')] }, show, now).next).toBe('slip');
  expect(progress({ entries: [run('opening')] }, show, now).eventToday).toBe(true);
  expect(progress({ entries: [missing] }, show, tomorrow).next).toBe('stage');
});
it('recalls only personal notes from successful attempts on this piece, newest first', () => {
  const remembered = plan([
    { ...run('dress'), note: 'Wait for quiet' },
    { ...run('opening', now - 1), note: 'Check the bench' },
    { ...run('stage'), note: 'Stopped', outcome: 'stopped' },
    { ...run('stage'), note: 'Different work', key: 'elsewhere' },
    run('friend'),
  ]);
  expect(remembered.reminders.map((n) => n.note)).toEqual([
    'Wait for quiet',
    'Check the bench',
  ]);
});
const eventsFor = (p: ReturnType<typeof library>) =>
  material(scope(p, true)!)
    .steps.slice(0, 4)
    .flatMap((s, i) =>
      s.keys.map((key, j) => {
        const ts = 500 + i * 300 + j * 5;
        return decodeMessage([144, key, 100], ts, {
          seq: i * 12 + j,
          portId: 'one',
          now: () => ts,
        })!;
      })
    );
it.each(['fur-elise', 'first-snow', 'mutopia-535', 'gymnopedie'] as const)(
  'checks the actual MIDI landing at %s and retains only the performed notes for a recital',
  async (song) => {
    if (isEdition(song)) await loadScore(song);
    const p = library(song);
    const events = eventsFor(p);
    expect(events.length).toBeGreaterThan(0);
    expect(observe(p, 'blank', events, 3000, now).checked).toBe(true);
    expect(observe(p, 'blank', events.slice(1), 3000, now).checked).toBe(false);
    const recording = observe(p, 'stage', events, 3000, now).recording!;
    expect(recording.performance.take.notes.map((n) => n.pitch)).toEqual(
      events.map((n) => n.pitch)
    );
    expect(recording.performance.recital).toBe('audience');
    expect(entry(recording.performance).subtitle).toContain('Live preparation');
    expect(recording.performance.timed).toBe(false);
    const w = findWork(song);
    if (w) expect(matchesTake(w, recording.performance)).toBe(false);
  }
);
it('rejects empty, mixed, interrupted and unreliable inputs and withholds unsupported comparisons', () => {
  const events = eventsFor(piece);
  expect(matchesStart([], events)).toBeUndefined();
  for (const bad of [
    [],
    [...events, { ...events[0]!, portId: 'other' }],
    events.map((e) => ({ ...e, tsSynthetic: true })),
    events.toReversed(),
  ]) {
    for (const step of ['blank', 'dress'] as const) {
      const check = observe(piece, step, bad, 3000, now);
      expect(check.issue).toBeTruthy();
      expect(check.checked).toBeUndefined();
      expect(check.recording).toBeUndefined();
    }
  }
});
