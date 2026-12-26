import { it, expect } from 'vitest';
import { DEFAULT_SETTINGS, type Settings, type SessionRow } from '../store/types.ts';
import { dayStart } from '../store/weeks.ts';
import { afterDays } from '../mastery/proof.ts';
import { remember, type Point } from '../song/skills/progress.ts';
import { reflect, begin } from '../daily/schedule.ts';
import { remember as teach } from '../teaching/returns.ts';
import type { Spot } from '../teaching/diagnosis.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import { studyKey, syllabus, studyUrl } from '../curriculum/syllabus.ts';
import { historyLog } from './log.ts';
import { duration, totals, filterLog, inPeriod, evidence, type Filter } from './model.ts';

const now = new Date(2026, 11, 26, 18, 30).getTime();
const earlier = afterDays(now, -3) + 3600000;
const settings: Settings = { ...DEFAULT_SETTINGS, firstRunAt: earlier };
const blank: Filter = { query: '', type: 'all', area: '' };
const take = {
  notes: [{ pitch: 60, at: 0, duration: 0.5 }],
  corrections: 0,
  assisted: false,
  spanMs: 500,
};
const example: StudyAttempt = {
  key: 'middle-c/0',
  ts: earlier,
  ms: 500,
  mode: 'independent',
  result: 'retry',
  trouble: 1,
};
function row(id: string, ts: number, studies: StudyAttempt[] = []): SessionRow {
  return {
    id,
    startTs: ts - 60000,
    endTs: ts,
    mode: 'free',
    returnMode: 'normal',
    durationMin: 1,
    plannedBudgetMin: null,
    reps: 0,
    correct: 0,
    rollingAccuracy: 0,
    nodeIds: [],
    trackMinutes: {},
    studies,
  };
}
const history = (rows: SessionRow[], s: Settings = settings) =>
  historyLog(s, rows, [], now);

it('includes ongoing practice, drill-only and legacy sessions but drops empty opens, duplicates and future work', () => {
  const a = { ...row('a', earlier, [example]), endTs: null };
  const drills = { ...row('b', now), reps: 8, correct: 6, nodeIds: ['kt-geography'] };
  const result = history([
    drills,
    row('empty', now),
    a,
    a,
    row('later', now + 100000, [example]),
    row('laterAttempt', now, [{ ...example, ts: now + 50 }]),
  ]);
  expect(result.map((v) => v.id)).toEqual(['session/b', 'session/a']);
  expect(result[0]!.items[0]!.detail).toContain('6 of 8');
  expect(result[1]!.items[0]!.cue).toContain('change 2');
  expect(totals(result)).toEqual({ sessions: 2, days: 2, minutes: 2 });
  expect(duration(0.1)).toBe('<1 min');
  expect(duration(119.8)).toBe('2 h');
});

it('indexes every Path study by its actual variation and lets a pianist return there', () => {
  const all = syllabus.flatMap((stage) =>
    stage.lessons.flatMap((l) =>
      l.studies.map((s, i) => ({
        key: studyKey(l, i),
        title: s.title,
        href: studyUrl(l, i),
      }))
    )
  );
  const entries = history([
    row(
      'a',
      now,
      all.map((x) => ({ ...example, key: x.key }))
    ),
  ])[0]!.items;
  expect(entries.map(({ key, title, href }) => ({ key, title, href }))).toEqual(all);
});

it('counts a daily session once with its drills, études, named skills and linked take', () => {
  const a = row('daily', now, [
    { ...example, ts: now - 15 },
    {
      ...example,
      key: 'reading/a',
      ts: now,
      reading: { id: 'middle', seed: 1, accuracy: 0.8, phrase: 'a' },
    },
  ]);
  a.reps = 2;
  a.daily = {
    focus: 'Finding notes',
    activeMs: 60000,
    phrases: 2,
    next: 'Try again',
    takeaway: 'Steadier pulse',
    performance: { skill: 'keys', alternate: false, first: take, latest: take },
    coach: {
      attempts: 2,
      outcome: 'retry',
      lesson: {
        track: 'reading',
        index: 0,
        id: 'middle',
        title: 'Read',
        reason: 'Start',
        review: false,
      },
    },
  };
  const visits = history([a]);
  expect(visits).toHaveLength(1);
  expect(totals(visits).minutes).toBe(1);
  expect(visits[0]!.items.map((i) => i.area)).toEqual([
    'path',
    'reading',
    'daily',
    'drills',
  ]);
  const find = (patch: Partial<Filter>) =>
    filterLog(visits, { ...blank, ...patch }, evidence(visits).open);
  expect(find({ type: 'listen' })[0]?.items[0]?.recording).toBe('phrase-Last-daily');
  expect(find({ area: 'reading' })[0]!.items).toHaveLength(1);
  expect(find({ query: 'middle c' })[0]!.items.map((i) => i.area)).toEqual([
    'path',
    'reading',
  ]);
  expect(find({ query: 'not here' })).toHaveLength(0);
});

it('does not let a guided pass, new variation or same-day practice erase a retry', () => {
  const retry = row('miss', earlier, [example]);
  const helped = row('help', now, [
    { ...example, mode: 'guided', result: 'pass', ts: now - 1 },
    { ...example, key: 'middle-c/1', result: 'pass', ts: now },
  ]);
  const practice = history([retry, helped]);
  expect(evidence(practice).open.size).toBe(1);
  const done = history([
    row('pass', now, [{ ...example, ts: now, result: 'pass' }]),
    retry,
    helped,
  ]);
  const proof = evidence(done);
  expect(proof.recovered.size).toBe(1);
  expect(proof.open.size).toBe(0);
  expect(filterLog(done, { ...blank, type: 'revisit' }, proof.open)).toEqual([]);
});

it('compares only equivalent timed material across days and keeps a harder edition distinct', () => {
  function play(ts: number, bpm = 50, compact = true, section = 'whole'): StudyAttempt {
    return {
      ...example,
      mode: 'timed',
      ts,
      bpm,
      key: 'piece/fur-elise',
      piece: {
        id: 'fur-elise',
        step: 'beat',
        good: false,
        section,
        accuracy: 0.8,
        pulse: 0.85,
        compact,
      },
    };
  }
  const days = history([
    row('then', earlier, [play(earlier)]),
    row('today', now, [
      play(now - 4, 52),
      play(now - 3, 50, false),
      play(now - 2, 50, true, 'theme'),
      { ...play(now), result: 'pass' },
    ]),
  ]);
  const p = evidence(days);
  expect(p.comparisons.size).toBe(1);
  expect(p.recovered.size).toBe(1);
  expect(p.open.size).toBe(2);
  expect(filterLog(days, { ...blank, query: 'fur elise' }, p.open)).toHaveLength(2);
  expect(filterLog(days, { ...blank, day: dayStart(now) }, p.open)).toHaveLength(1);
});

it('keeps the weekly boundary local and compares separate periods', () => {
  const days = history(
    [0, 6, 7, 13, 14, 30].map((n) => {
      const ts = afterDays(now, -n) + 120000;
      return row('day-' + n, ts, [{ ...example, ts }]);
    })
  );
  expect(inPeriod(days, now, 7).map((v) => v.id)).toEqual([
    'session/day-0',
    'session/day-6',
  ]);
  expect(inPeriod(days, now, 7, true).map((v) => v.id)).toEqual([
    'session/day-7',
    'session/day-13',
  ]);
  expect(inPeriod(days, now, 30)).toHaveLength(5);
  expect(inPeriod(days, now, 'all')).toHaveLength(6);
});

it('keeps earlier bar attempts while merging a daily application with its own evidence', () => {
  const point: Point = {
    song: 'fur-elise',
    bar: 3,
    side: 'right',
    full: true,
    compact: true,
  };
  const entry = { ts: earlier, helped: true, misses: 1, listens: 2 };
  const bars = remember(remember(undefined, point, 'ear', entry), point, 'ear', {
    ...entry,
    ts: now - 100,
    helped: false,
    misses: 0,
  });
  const r = row('one', now);
  r.daily = {
    focus: 'Playing by ear',
    phrases: 1,
    activeMs: 60000,
    takeaway: 'Done',
    next: 'Listen',
    coach: { attempts: 1, applied: { point, tracks: ['ear'] } },
  };
  const visits = history([r], { ...settings, barPractice: bars });
  expect(visits.flatMap((v) => v.items).filter((i) => i.area === 'ear')).toHaveLength(2);
  expect(visits).toHaveLength(2);
  expect(totals(visits).sessions).toBe(1);
  expect(visits.at(-1)?.items[0]?.detail).toContain('With hints');
});

it('keeps the coach window bounded without losing history and excludes skipped plans', () => {
  let coach: Settings['coach'];
  for (let n = 0; n < 63; n++) {
    const t = earlier + n * 2000;
    coach = reflect(
      begin(
        coach,
        t,
        {
          area: 'stage',
          id: 'test',
          label: 'Test',
          title: 'Test',
          why: '',
          href: '#/path',
          cue: '',
        },
        10
      ),
      t + 1000,
      n === 0 ? 'skip' : 'steady'
    );
  }
  expect(coach?.history).toHaveLength(60);
  const visits = history([], { ...settings, coach });
  expect(visits).toHaveLength(62);
  expect(totals(visits).minutes).toBe(0);
  expect(totals(visits).sessions).toBe(0);
});

it('logs teaching progress and keeps only the current follow-up actionable', () => {
  const spot: Spot = {
    title: 'Even beats',
    key: 'tap',
    label: 'Beat 1',
    labels: [],
    steps: [],
    focus: 0,
    kind: 'pulse',
    hint: 'Count',
    observation: 'Late',
    joined: false,
  };
  const teaching = teach(
    teach(undefined, spot, 0, 'rejoined', earlier),
    spot,
    1,
    'retained',
    now
  );
  const visits = history([], { ...settings, teaching });
  expect(visits).toHaveLength(2);
  expect(visits[0]?.items[0]?.detail).toContain('Recalled');
  expect(evidence(visits).open.size).toBe(0);
});

it('separates a listener’s note from a saved recital, and hides future feedback', () => {
  const settingsWithReviews: Settings = {
    ...settings,
    diploma: {
      reviews: [
        {
          id: 'programme',
          ts: now,
          source: 'teacher',
          ease: true,
          flow: true,
          sound: true,
          minutes: 50,
          note: 'Play through the last bar.',
        },
      ],
    },
    portfolio: {
      notes: [
        {
          id: 'note',
          ts: now,
          entry: 'missing',
          next: true,
          text: 'Quiet bass',
          source: 'listener',
        },
      ],
    },
    concert: {
      readings: [
        {
          ts: now + 1,
          by: 'Teacher',
          title: 'Unseen',
          notes: true,
          pulse: true,
          cue: 'Count',
          fresh: true,
        },
      ],
    },
  };
  const visits = history([], settingsWithReviews);
  expect(visits).toHaveLength(2);
  expect(evidence(visits).open.size).toBe(1);
  expect(totals(visits).minutes).toBe(0);
  expect(
    filterLog(visits, { ...blank, area: 'performance', query: 'recital' }, new Set())
  ).toHaveLength(1);
});

it('keeps skill evidence tied to its unique page and preserves check playback', () => {
  const page = {
    ts: earlier,
    course: 'reading',
    stage: 'notes',
    item: 'one',
    fingerprint: 'original',
    phase: 'retain',
  } as const;
  const proof = {
    page,
    title: 'Fresh reading',
    cue: 'Keep going',
    take,
    accuracy: 1,
    pulse: 1,
  };
  const first = {
    ...example,
    ts: earlier + 500,
    mode: 'timed',
    result: 'pass',
    proof,
  } as const;
  const r = row('pass', now, [first, { ...first, ts: now }]);
  const visits = history([r], { ...settings, skillPages: [page] });
  expect(
    filterLog(visits, { ...blank, type: 'passed' }, new Set())[0]?.items
  ).toHaveLength(1);
  expect(
    filterLog(visits, { ...blank, type: 'listen' }, new Set())[0]?.items
  ).toHaveLength(2);
  expect(evidence(visits).open.size).toBe(0);
});
