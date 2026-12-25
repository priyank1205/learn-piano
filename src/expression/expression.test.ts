import { expect, it } from 'vitest';
import { works } from '../diploma/course.ts';
import { load, pageOf } from '../lesson/score.ts';
import { decodeMessage } from '../midi.ts';
import { arrangement, type Score } from '../reading/music.ts';
import { courses } from '../song/course/plan.ts';
import { dayStart, DAY_MS } from '../store/weeks.ts';
import { chapterOf, spanOf, studies } from './course.ts';
import { clue, observe, compare } from './observe.ts';
import { planFor, suitable, type Review, type Performance } from './plan.ts';

const now = new Date(2026, 11, 23, 18).getTime();
const next = dayStart(now) + DAY_MS;
const basic: Review = {
  id: 'whisper',
  ts: now,
  instrument: 'full',
  mode: 'contrast',
  source: 'self',
  intention: 'Hushed',
  choice: 0,
  note: 'The line came through.',
  result: 'clear',
};
const carry: Review = { ...basic, mode: 'return', ts: next, origin: now };

function capture(score: Score, fixed = false) {
  const messages = score.sounds.flatMap((n, i) =>
    [true, false].map((on) => {
      const ts = 4000 + (n.at + (on ? 0 : n.duration)) * 1000;
      return decodeMessage(
        [on ? 144 : 128, n.pitch, on ? (fixed ? 100 : 40 + (i % 36)) : 60],
        ts,
        { portId: 'input', seq: i, now: () => ts }
      )!;
    })
  );
  return messages.sort((a, b) => a.ts - b.ts);
}
it('covers every diploma work twice and all five dimensions in addition to the familiar opening', () => {
  expect(new Set(studies.map((t) => t.id)).size).toBe(20);
  expect(new Set(studies.map((t) => t.skill)).size).toBe(5);
  for (const w of works) expect(studies.filter((t) => t.song === w.id)).toHaveLength(2);
  expect(studies.map(chapterOf)).toEqual(
    Array.from({ length: 20 }, (_, i) => Math.floor(i / 5))
  );
  expect(planFor({}, now).next?.topic.song).toBe('fur-elise');
});
it.each(studies)(
  'checks both written spans and the actual note stream for $id',
  async (t) => {
    await load(t.song);
    const wide = spanOf(t, true);
    expect(wide.to - wide.from).toBeGreaterThan(t.to - t.from);
    expect(wide.to).toBeLessThanOrEqual(courses[t.song].bars);
    for (const { from, to } of [t, wide]) {
      const score = arrangement(pageOf(t.song, from, to, t.title));
      expect(score.sounds.length).toBeGreaterThan(5);
      const observation = observe(score, capture(score));
      if ('issue' in observation) throw Error(observation.issue);
      const p = observation.profile;
      expect(p.count).toBe(score.sounds.length);
      expect(p.bars.map((b) => b.bar)).toEqual(
        Array.from({ length: to - from + 1 }, (_, i) => from + i)
      );
      expect(p.spread).toBeGreaterThan(0);
      expect(clue(p, t.skill)).toBeTruthy();
      expect(observe(score, capture(score).slice(3))).toHaveProperty('issue');
    }
  }
);
it('holds out uncertain attack levels, unreliable timing, unrelated controllers, mixed devices and partial playing', async () => {
  await load('fur-elise');
  const score = arrangement(pageOf('fur-elise', 1, 4, 'Turn'));
  const notes = capture(score, true);
  const pedal = (ts: number, val: number, portId = 'input') =>
    decodeMessage([176, 64, val], ts, { portId, seq: 0, now: () => ts })!;
  const fixed = observe(score, notes);
  if ('issue' in fixed) throw Error(fixed.issue);
  expect(fixed.profile).toMatchObject({
    spread: undefined,
    edge: undefined,
    pedal: undefined,
  });
  expect(fixed.profile.gap).toBeDefined();
  expect(clue(fixed.profile, 'voice')).toContain('velocity variation');
  const messages = [
    pedal(3900, 127, 'unrelated'),
    ...notes,
    pedal(50000, 98),
    pedal(50100, 127),
    pedal(50300, 0),
  ];
  const live = observe(
    score,
    messages.map((e) => ({ ...e, tsSynthetic: true }))
  );
  if ('issue' in live) throw Error(live.issue);
  expect(live.profile.pedal).toEqual({ presses: 1, lifts: 1, down: false });
  expect(live.profile.gap).toBeUndefined();
  expect(live.profile.bars.every((b) => b.ms === undefined)).toBe(true);
  expect(compare(fixed.profile, live.profile, 'time')).toBeUndefined();
  expect(observe(score, [])).toHaveProperty('issue');
  expect(observe(score, [...notes, { ...notes[0]!, portId: 'other' }])).toHaveProperty(
    'issue'
  );
  expect(observe(score, [...notes, notes[0]!])).toHaveProperty('issue');
  expect(
    observe(
      score,
      notes.map((n, i) => (i ? n : { ...n, pitch: 11 }))
    )
  ).toHaveProperty('issue');
});
it('reports a measurable chord contrast without inferring a middle voice', async () => {
  await load('mutopia-535');
  const score = arrangement(pageOf('mutopia-535', 17, 20, 'Middle'));
  const contrast = (sign: number) =>
    observe(
      score,
      capture(score).map((n) =>
        n.type === 'on' ? { ...n, velocity: sign > 0 ? n.pitch : 127 - n.pitch } : n
      )
    );
  const a = contrast(1),
    b = contrast(-1);
  if ('issue' in a || 'issue' in b) throw Error('Expected a matched pair');
  expect(a.profile.edge).toBeGreaterThan(0);
  expect(b.profile.edge).toBeLessThan(0);
  expect(compare(a.profile, b.profile, 'voice')).toContain('Top minus bottom');
});
it('requires the same reading on a fresh local day, with no future or mismatched credit', () => {
  const run = (reviews: Review[]) => planFor({ reviews }, next).all[0]!;
  expect(run([basic]).fresh).toBe(true);
  expect(planFor({ reviews: [basic] }, now).all[0]?.waiting).toBe(true);
  for (const bad of [
    { ts: now + 2 },
    { ts: next + 1 },
    { origin: 0 },
    { choice: 1 as const },
    { intention: 'New' },
    { note: ' ' },
    { result: 'faint' as const },
    { instrument: 'fixed' as const },
  ]) {
    expect(run([basic, { ...carry, ...bad }]).done).toBe(false);
  }
  expect(run([carry]).done).toBe(false);
  expect(run([basic, carry]).done).toBe(true);
  expect(planFor({ reviews: [basic, carry] }, next + 14 * DAY_MS).all[0]?.due).toBe(true);
});
it('accepts a matching independent answer and rejects ambiguous or conflicting feedback', () => {
  const heard = (value: Review['heard'], source: Review['source'] = 'listener') =>
    planFor({ reviews: [basic, { ...carry, heard: value, source }] }, next).completed;
  expect(heard(0)).toBe(1);
  expect(heard(0, 'teacher')).toBe(1);
  expect(heard(1)).toBe(0);
  expect(heard('unsure')).toBe(0);
  expect(heard(0, 'self')).toBe(0);
});
it('takes a fixed-touch player to the second Für Elise study after exploring the first', () => {
  const p = planFor(
    { instrument: 'fixed', reviews: [{ ...basic, instrument: 'fixed' }] },
    now
  );
  expect(p.next?.topic.id).toBe('echo');
  expect(p.completed).toBe(0);
});
it('keeps explorations, released keys, physical requirements and rest separate', () => {
  const pedal = studies.find((t) => t.skill === 'pedal')!;
  expect(suitable(pedal, 'touch')).toBe(false);
  expect(suitable(pedal, 'full')).toBe(true);
  expect(
    suitable(
      studies.find((t) => t.skill === 'time')!,
      'fixed'
    )
  ).toBe(true);
  const p = planFor({ reviews: [{ ...basic, instrument: 'fixed' }] }, now);
  expect(p.all[0]?.explore).toBe(true);
  expect(p.all[0]?.base).toBeUndefined();
  const q = planFor({ reviews: [{ ...basic, result: 'uneasy' }] }, now);
  expect(q.all[0]?.rest).toBe(true);
  expect(q.next).toBeUndefined();
  expect(q.resting).toBe(true);
  expect(planFor({ reviews: [{ ...basic, result: 'uneasy' }] }, next).resting).toBe(
    false
  );
  expect(planFor({ reviews: [{ ...basic, result: 'forced' }] }, now).next?.retry).toBe(
    true
  );
});
it('connects each whole-work review to both confirmed ideas, separate days and a teacher in each character', () => {
  const reviews = studies.flatMap((t) => [
    { ...basic, id: t.id },
    { ...carry, id: t.id },
  ]);
  const end = next + DAY_MS;
  const make = (song: string): Performance => ({
    song,
    ts: next + 1,
    source: 'self',
    note: 'The line held',
    intention: 'Dark to light',
    result: 'clear',
    instrument: 'full',
    returns: [next, next],
  });
  const dramatic = make('mutopia-988'),
    singing = make('mutopia-535'),
    other = make('mutopia-743');
  const teacher = (r: Performance): Performance => ({ ...r, ts: end, source: 'teacher' });
  const plan = (...performances: Performance[]) =>
    planFor({ reviews, performances }, end);
  expect(plan().completed).toBe(20);
  const refresh = planFor({ reviews }, end + DAY_MS * 15);
  expect(refresh.concert).toBeDefined();
  expect(refresh.url).toBe(refresh.concert?.href);
  for (const change of [
    { ts: next + 42 },
    { source: 'listener' as const },
    { returns: [1, next] },
    { result: 'forced' as const },
    { instrument: 'fixed' as const },
    { note: '' },
  ]) {
    expect(plan(dramatic, { ...teacher(dramatic), ...change }).programmes.size).toBe(0);
  }
  expect(plan(dramatic, teacher(dramatic), other, teacher(other)).programmes.size).toBe(
    1
  );
  expect(plan(dramatic, teacher(dramatic), singing, teacher(singing)).finished).toBe(
    true
  );
  expect(
    planFor(
      { reviews: reviews.slice(0, 3), performances: [dramatic, teacher(dramatic)] },
      end
    ).finished
  ).toBe(false);
});
