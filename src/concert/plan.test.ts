import { describe, expect, it } from 'vitest';
import type { SessionRow } from '../store/types.ts';
import { DAY_MS } from '../store/weeks.ts';
import { library, locationOf, personal, type Project, type Entry } from '../live/plan.ts';
import { areas, complete, weakness, type Review, type Reading } from './rubric.ts';
import {
  readiness,
  comparisons,
  forecast,
  reviewFor,
  canReview,
  type Input,
} from './plan.ts';
import { freshMusic } from './transfer.ts';
import type { ExamAttempt } from '../exam/plan.ts';
const now = new Date(2026, 11, 25, 17).getTime();
const day = (i: number) => now - i * DAY_MS;
const p = library('fur-elise');
const n = (step: Entry['step'], ts = day(1)): Entry => ({
  step,
  ts,
  key: p.key,
  mark: locationOf(p),
  intention: p.intention,
  before: 'rush',
  after: 'tight',
  outcome: 'recovered',
  didTask: true,
  duration: 180,
  response: { source: 'listener', heard: 'returned', note: 'It came back.' },
});
const drills = [n('slip', day(5)), n('blank', day(4)), n('noise', day(3))];
const runs = [n('group', day(2)), n('stage', day(1))];
const recent = runs[1]!;
const review = (e: Entry, by = 'T', role: Review['role'] = 'teacher'): Review => ({
  key: e.key,
  run: e.ts,
  ts: e.ts + 1000,
  by,
  role,
  independent: true,
  witnessed: true,
  piano: true,
  advanced: true,
  vote: 'yes',
  strength: 'Beautiful tone',
  place: 'Bar 37',
  advice: 'Listen to the bass',
  marks: {
    pulse: 'clear',
    command: 'clear',
    tone: 'clear',
    story: 'clear',
    presence: 'clear',
    endurance: 'clear',
  },
});
const older = review(runs[0]!);
const latest = review(recent, 'P', 'pianist');
const page: Reading = {
  ts: day(2),
  by: 'T',
  title: 'New work · bars 10 to 20',
  fresh: true,
  notes: true,
  pulse: true,
  cue: 'Keep looking ahead',
};
const source = (
  reviews = [older, latest],
  entries = [...drills, ...runs],
  readings = [page]
): Input => ({ live: { entries }, concert: { reviews, readings } });
const plan = (state: Input = source(), when = now, project = p) =>
  readiness(state, [], project, when);
describe('one programme at a time', () => {
  it('begins with one phrase and distinguishes no evidence from a failed attempt', () => {
    const q = plan({});
    expect(q.verdict).toBe('open');
    expect(q.count).toBe(0);
    expect(q.next.href).toContain('step=opening');
    expect(plan(source([], [n('opening')], [])).next.href).toContain('step=slip');
    expect(plan(source([], drills, [])).next.href).toContain('step=dress');
    expect(plan(source([], [...drills, n('dress')], [])).next.href).toContain(
      'step=group'
    );
  });
  it('needs three recoveries, two days, listener and specialist support and transfer', () => {
    const q = plan();
    expect(q.count).toBe(4);
    expect(q.verdict).toBe('supported');
    expect(q.title).toBe('Supported for this piece');
    expect(plan(source([], runs)).supported).toBe(false);
    expect(plan(source(undefined, undefined, [])).unseen.status).toBe('missing');
    expect(plan(source(undefined, [...runs, ...drills.slice(1)])).count).toBe(3);
    expect(
      plan(
        source(undefined, [...drills, ...runs, { ...n('blank', now), checked: false }])
      ).verdict
    ).toBe('hold');
    expect(plan(source(), now, { ...p, bar: 29 }).recovery.gate.status).toBe('missing');
    expect(plan(source(), now, library('first-snow')).pair).toHaveLength(0);
  });
  it('reserves advanced recital support for a programme and two express recommendations', () => {
    const custom: Project = {
      key: personal('Event'),
      title: 'Event',
      order: ['Sonata', 'Study'],
      landmark: 'B',
      intention: 'Listen',
    };
    const change = (e: Entry) => ({ ...e, key: custom.key, mark: locationOf(custom) });
    const state = source(
      [older, latest].map((r) => ({ ...r, key: custom.key })),
      [...drills, ...runs].map(change)
    );
    expect(plan(state, now, custom).title).toBe('Ready for this recital');
    expect(plan(state, now, { ...custom, order: ['Study', ' study '] }).recital).toBe(
      false
    );
    state.concert!.reviews![0]!.advanced = false;
    expect(plan(state, now, custom).title).toBe('Supported for this set');
  });
  it('drops old evidence, ignores future entries and offers a refresh', () => {
    expect(plan(source(), day(-42)).count).toBe(0);
    expect(plan(source(), day(-42)).unseen.status).toBe('expired');
    expect(plan(source(), day(6)).count).toBe(0);
    expect(plan(source(), day(-36)).supported).toBe(true);
  });
  it('uses only the first attempt of the two most recent local days', () => {
    const later = n('group', day(1) + 10000);
    const q = plan(source([latest, review(later)], [...drills, recent, later]));
    expect(q.pair).toEqual([recent]);
    expect(q.supported).toBe(false);
    expect(
      plan(source(undefined, [...runs, ...drills, { ...later, outcome: 'restart' }]))
        .verdict
    ).toBe('hold');
    expect(
      plan(
        source(undefined, [
          ...runs,
          ...drills,
          { ...n('stage', now), outcome: 'stopped', didTask: false },
        ])
      ).wait
    ).toBe(true);
  });
  it('rules out missing audience feedback and takes an audience losing the thread seriously', () => {
    expect(
      plan(source(undefined, [...drills, runs[0]!, { ...recent, response: undefined }]))
        .verdict
    ).toBe('open');
    const bad = { ...recent, response: { ...recent.response!, heard: 'lost' as const } };
    expect(plan(source(undefined, [...drills, runs[0]!, bad])).verdict).toBe('hold');
  });
  it('allows a legitimate recovery with nerves and respects rest on the day', () => {
    const state = source(undefined, [
      ...drills,
      ...runs.map((r) => ({ ...r, outcome: 'rejoined' as const })),
    ]);
    expect(plan(state).supported).toBe(true);
    expect(plan(state, day(1) + 2000).wait).toBe(true);
    expect(plan(source([older]), day(1) + 2000).next.href).toContain('&review=');
  });
});
describe('independent specialists', () => {
  it('requires a teacher, two different aliases and real assessment conditions', () => {
    for (const other of [
      { ...latest, by: ' t ' },
      { ...latest, piano: false },
      { ...latest, witnessed: false },
      { ...latest, independent: false },
      { ...latest, vote: 'unsure' as const },
      { ...latest, marks: { ...latest.marks, pulse: 'unsure' as const } },
    ])
      expect(plan(source([older, other])).verdict).toBe('open');
    expect(plan(source([{ ...older, role: 'pianist' }, latest])).supported).toBe(false);
    expect(complete({ ...latest, advice: ' ' })).toBe(false);
  });
  it.each(areas)('does not average away a weakness in %s', (a) => {
    const r = { ...latest, marks: { ...latest.marks, [a]: 'weak' } };
    const q = plan(source([older, r]));
    expect(weakness(r)).toBe(a);
    expect(q.verdict).toBe('hold');
    expect(q.reason).toContain('Bar 37');
    expect(q.next.detail).toContain('Listen to the bass');
  });
  it('attaches only the first same-day review for the exact run and work', () => {
    for (const r of [
      { ...latest, key: 'other' },
      { ...latest, ts: now },
      { ...latest, ts: recent.ts - 1 },
      { ...latest, run: 5 },
    ])
      expect(reviewFor(recent, [r], now)).toBeUndefined();
    expect(reviewFor(recent, [{ ...latest, ts: latest.ts + 1 }, latest], now)).toBe(
      latest
    );
    expect(canReview(n('friend', now), now)).toBe(false);
    expect(canReview({ ...n('stage', now), duration: 0 }, now)).toBe(false);
    expect(canReview(recent, now)).toBe(false);
  });
});
const exam: ExamAttempt = {
  ts: day(1),
  mode: 'timed',
  result: 'pass',
  key: 'test',
  ms: 3000,
  exam: {
    item: 'one',
    stage: 'virtuoso',
    paper: 'reading',
    accuracy: 0.92,
    pulse: 0.87,
    cue: 'steady',
    title: 'Unseen',
  },
};
const sessions = (...studies: ExamAttempt[]) => [{ studies }] as SessionRow[];
it('uses fresh advanced timed exams and checks marks, including the latest retry', () => {
  expect(freshMusic([], sessions(exam), now).last?.passed).toBe(true);
  for (const a of [
    { ...exam, mode: 'guided' as const },
    { ...exam, result: 'practice' as const },
    { ...exam, exam: { ...exam.exam, stage: 'notes' } },
    { ...exam, exam: { ...exam.exam, pulse: undefined } },
  ])
    expect(freshMusic([], sessions(a), now).last).toBeUndefined();
  const low = { ...exam, ts: now, exam: { ...exam.exam, item: 'two', pulse: 0.3 } };
  expect(readiness(source(), sessions(exam, low), p, now).verdict).toBe('hold');
  const retry = { ...exam, ts: day(2), result: 'retry' as const };
  expect(freshMusic([], sessions(retry, exam), now).last?.passed).toBe(false);
});
it('ignores repeated teacher pages, repeats that day and rehearsed pages', () => {
  const miss = { ...page, pulse: false };
  for (const r of [
    { ...page, ts: now, title: page.title.toUpperCase() },
    { ...page, ts: page.ts + 1, title: 'Different' },
    { ...page, ts: now, title: 'Different', fresh: false },
  ])
    expect(plan(source(undefined, undefined, [miss, r])).verdict).toBe('hold');
});
it('compares an earlier forecast with a separate event, retaining surprises and missing data', () => {
  const state = source();
  const stage = { ...n('stage', now), forecast: forecast(state, [], p, now) };
  const test = (e: Entry, reviews: Review[] = []) =>
    comparisons(
      plan(source([...reviews, older, latest], [...drills, ...runs, e]), now + 5000),
      reviews
    )[0]?.result;
  expect(stage.forecast.verdict).toBe('supported');
  expect(test(stage)).toBe('pending');
  expect(test(stage, [review(stage)])).toBe('agreed');
  expect(test({ ...stage, outcome: 'restart' })).toBe('optimistic');
  expect(
    test({ ...stage, forecast: { ...stage.forecast, verdict: 'hold' } }, [review(stage)])
  ).toBe('cautious');
  expect(test({ ...stage, forecast: { ...stage.forecast, verdict: 'open' } })).toBe(
    'unrated'
  );
  expect(
    test({ ...stage, forecast: { ...stage.forecast, days: [now] } })
  ).toBeUndefined();
});
it('turns a critique into a focused exercise, then calls for two fresh performances', () => {
  const critique = { ...latest, marks: { ...latest.marks, tone: 'weak' as const } };
  const state = source([older, critique]);
  const preview = plan(state, day(1) + 5000);
  expect(preview.next.action).toContain('Next time');
  expect(preview.next.href).toContain('&focus');
  expect(plan(state).next.href).toContain('&focus');
  state.concert!.repairs = [
    { key: p.key, review: critique.ts, ts: now, note: 'The left hand is quieter.' },
  ];
  const again = plan(state);
  expect(again.verdict).toBe('hold');
  expect(again.next.href).toContain('step=group');
  const good = n('group', now + 3000);
  const later = n('stage', day(-1));
  expect(
    plan(source([review(good), critique], [...drills, recent, good]), now + 6000).verdict
  ).toBe('hold');
  expect(
    plan(
      source(
        [review(good), review(later, 'M'), critique],
        [...drills, recent, good, later]
      ),
      day(-1) + 5000
    ).supported
  ).toBe(true);
});
it('asks for an audience retest after a repaired restart, without credit for a drill alone', () => {
  const missed = { ...recent, outcome: 'restart' as const };
  const q = plan(source([], [...drills, missed, n('blank', now)]));
  expect(q.next.href).toContain('step=group');
  expect(q.verdict).toBe('hold');
});
