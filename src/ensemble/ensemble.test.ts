import { expect, it } from 'vitest';
import { arrangement } from '../reading/music.ts';
import { engraved, load, pageOf } from '../lesson/score.ts';
import { dayStart, DAY_MS } from '../store/weeks.ts';
import {
  course,
  roomOf,
  rooms,
  tracks,
  pages,
  type Exercise,
  type Room,
} from './course.ts';
import { assessment, measure, flight, pattern, type Pace } from './cues.ts';
import { advice, journey, clear, identified, type Note } from './plan.ts';

const today = new Date(2026, 11, 25, 15).getTime();
const tomorrow = dayStart(today) + DAY_MS + 1200;
const ready: Note[] = course.map((t, i) => ({
  study: t.id,
  room: t.room,
  ts: today - 1000 + i,
  played: true,
  mode: 'alone',
  result: 'clear',
  work: pages[t.page],
}));
const concert = (room: Room = 'duet', ts = today): Note => ({
  room,
  ts,
  played: true,
  mode: 'live',
  result: 'clear',
  response: 'clear',
  work: 'Test movement',
  words: 'We breathed together.',
  together: true,
  plan: 'Watch the lift.',
});
const report = (notes: Note[], now = tomorrow) =>
  journey({ notes: [...ready, ...notes] }, now);
it('offers independent routes and one next step from the first visit', () => {
  expect(tracks.length).toBe(3);
  expect(course.length).toBe(12);
  expect(new Set(course.map((t) => t.id)).size).toBe(course.length);
  expect(roomOf('constructor')).toBeUndefined();
  expect(roomOf('group')).toBe('group');
  expect(journey(undefined, today).next?.next?.t.id).toBe('entrance');
  for (const room of tracks) {
    const c = journey({ room }, today).next!;
    expect(c.room).toBe(room);
    expect(c.tasks.length).toBe(4);
    expect(c.href).toBe(c.tasks[0]!.href);
    expect(rooms[room].ask).toBeTruthy();
  }
});
it.each(course)(
  'provides two playable parts for $id within the existing edition',
  async (t) => {
    await load(t.page);
    const source = engraved(t.page);
    expect(t.from).toBeGreaterThanOrEqual(source.first);
    expect(t.to).toBeLessThan(source.first + source.marks.length);
    const page = pageOf(t.page, t.from, t.to, t.title);
    const upper = arrangement(page, 'treble'),
      lower = arrangement(page, 'bass');
    expect(upper.steps.length).toBeGreaterThan(0);
    expect(lower.steps.length).toBeGreaterThan(0);
    expect(upper.marks.length + lower.marks.length).toBe(page.marks.length);
    expect(upper.bars).toBe(t.to - t.from + 1);
    expect(
      [t.focus, t.you, t.them, t.repair, t.test, t.stretch].every((x) => !!x.trim())
    ).toBe(true);
  }
);
const kinds: Exercise[] = ['join', 'exchange', 'rest', 'follow', 'recover', 'cut'];
it.each(kinds)(
  'times %s entries with matching screen, Space and MIDI results',
  (kind) => {
    for (const pace of ['slow', 'steady', 'brisk'] as Pace[])
      for (const version of [0, 1]) {
        const run = pattern(kind, pace, version);
        expect(run.beats.slice(0, 2).every((b) => !b.action)).toBe(true);
        expect(run.beats.every((b, i) => b.at > (run.beats[i - 1]?.at ?? 0))).toBe(true);
        expect(run.targets.length).toBeGreaterThanOrEqual(4);
        expect(flight(run, -1).fraction).toBe(0);
        expect(flight(run, run.end).fraction).toBe(1);
        for (const t of run.targets) {
          const f = flight(run, t.at - 1);
          expect(f.beat.action).toBe(t.action);
          expect(f.fraction).toBeGreaterThan(0.99);
        }
        for (const input of ['screen', 'space', 'midi'] as const) {
          expect(assessment(measure(run, run.targets, input, version)).clean).toBe(true);
          const stray = measure(
            run,
            [...run.targets, { at: run.beats[0]!.at, action: 'press' }],
            input,
            version
          );
          expect(stray.extra).toBe(1);
          expect(assessment(stray).clean).toBe(false);
          expect(assessment(measure(run, [], input, version)).clean).toBe(false);
        }
      }
  }
);
it('flags late, early and missing releases independently of the first attack', () => {
  const run = pattern('cut', 'steady');
  for (const shift of [-1, 1]) {
    const events = run.targets.map((x, i) => ({
      ...x,
      at: x.at + (i === 1 ? shift * (run.window + 1) : 0),
    }));
    const feedback = assessment(measure(run, events, 'midi', 0));
    expect(feedback.hits).toBe(3);
    expect(feedback.tip).toContain(
      shift === 1 ? 'release came late' : 'release came early'
    );
  }
  const noLift = measure(
    run,
    run.targets.filter((t) => t.action === 'press'),
    'midi',
    0
  );
  expect(noLift.offsets).toEqual([0, null, 0, null]);
  expect(assessment(noLift).clean).toBe(false);
});
it('matches the closest gesture once, including after a rest', () => {
  const run = pattern('recover', 'steady');
  const score = measure(
    run,
    [
      { action: 'press', at: run.targets[0]!.at - 55 },
      ...run.targets.slice(0, 2),
      ...run.targets.slice(3),
    ],
    'space',
    0
  );
  expect(score.offsets).toEqual([0, 0, null, 0]);
  expect(score.extra).toBe(1);
  expect(pattern('recover', 'steady', 1).targets[2]!.at).toBeGreaterThan(
    run.targets[2]!.at
  );
});
it('leaves cue scores, recordings and unplayed work out of the live total', () => {
  const run = pattern('join', 'steady');
  const cue = measure(run, run.targets, 'space', 0);
  const note = { ...ready[0]!, played: false, cue };
  expect(journey({ notes: [note] }, today).count).toBe(0);
  const notes = ready.map((n) => ({ ...n, mode: 'recording' as const, cue }));
  const p = journey({ notes }, today);
  expect(p.prepared).toBe(12);
  expect(p.finished).toBe(0);
  expect(p.chapters.every((c) => c.tasks.every((t) => !t.live))).toBe(true);
});
it('keeps the feedback from a partner and gives the disputed entrance priority', () => {
  const n = { ...concert(), study: 'answer', response: 'entry' as const };
  const p = journey({ notes: [...ready, n] }, today);
  expect(p.next?.next?.t.id).toBe(n.study);
  expect(p.next?.next?.retry).toBe(true);
  expect(p.next?.next?.live).toBe(false);
  expect(advice(n, p.next?.next?.t)).toBe(course[1]!.repair);
  expect(clear(n)).toBe(false);
  expect(identified(n)).toBe(true);
  expect(
    report([n, { ...n, response: 'clear', ts: today + 1 }]).chapters[0]?.tasks[1]?.live
  ).toBe(true);
});
it('requires a complete set of preparations before counting either performance', () => {
  const days = [concert(), concert('duet', tomorrow)];
  expect(journey({ notes: [...ready.slice(1), ...days] }, tomorrow).finished).toBe(0);
  expect(journey({ notes: days }, tomorrow).finished).toBe(0);
  expect(report([{ ...days[0]!, ts: today - 5000 }, days[1]!]).finished).toBe(0);
});
it('requires a live partner, a clear response and the same work on separate days', () => {
  const second = concert('duet', tomorrow);
  for (const invalid of [
    { played: false },
    { mode: 'recording' as const },
    { mode: 'alone' as const },
    { plan: ' ' },
    { words: ' ' },
    { together: false },
    { response: undefined },
    { result: 'ending' as const },
    { response: 'pulse' as const },
    { work: 'Different' },
    { ts: today + 1 },
    { ts: tomorrow + 1 },
    { room: 'group' as const },
  ])
    expect(report([concert(), { ...second, ...invalid }]).finished).toBe(0);
  expect(report([second, concert()], today).chapters[0]?.waiting).toBe(true);
  expect(report([second, { ...concert(), work: ' TEST   Movement ' }]).finished).toBe(1);
});
it('counts each collaboration separately, retains past evidence and resurfaces work after two weeks', () => {
  const days = tracks.flatMap((r) => [concert(r), concert(r, tomorrow)]);
  const p = report([...days, { ...concert('duet', tomorrow), work: 'New work' }]);
  expect(p.count).toBe(15);
  expect(p.finished).toBe(3);
  expect(p.next).toBeUndefined();
  expect(report(days, tomorrow + 15 * DAY_MS).next?.review).toBeTruthy();
  expect(
    report(
      tracks.map((r) => concert(r)),
      today
    ).next
  ).toBeUndefined();
});
