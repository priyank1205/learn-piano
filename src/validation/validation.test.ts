import { it, expect } from 'vitest';
import { decodeMessage } from '../midi.ts';
import { DEFAULT_SETTINGS, type SessionRow } from '../store/types.ts';
import { stageFor } from '../recital/programmes.ts';
import { familiar } from '../exam/draw.ts';
import { checkScore, measure } from './music.ts';
import {
  checkHistory,
  comparison,
  dueDate,
  practiceBetween,
  progressPlan,
  targets,
  type Check,
  type Measurement,
} from './plan.ts';
import { blindPack, decodeReview, unblind, type Verdict } from './review.ts';
import { parseReport, mergeReport, reportFor, results, type Panel } from './pilot.ts';
import { syllabus } from '../curriculum/syllabus.ts';

const start = new Date(2026, 11, 23, 18).getTime();
const next = dueDate(start);
const measured: Measurement = {
  accuracy: 0.75,
  pulse: 0.6,
  shift: 0,
  skipped: false,
  device: 'private-serial',
  timingReliable: true,
  cue: 'private-cue',
  take: {
    notes: [{ at: 0, duration: 1, pitch: 65, gain: 1 }],
    assisted: false,
    corrections: 0,
    spanMs: 1000,
  },
};
const first: Check = {
  id: 'private-check',
  ts: start,
  key: targets[0]!.key,
  flow: 'stopped',
  elapsed: 42,
  method: 'midi',
  measured,
  reverse: false,
};
const last: Check = {
  ...first,
  id: 'random-token',
  ts: next,
  measured: { ...measured, accuracy: 0.95, pulse: 0.9 },
  flow: 'steady',
  reverse: true,
  recall: 'remembered',
  memory: { accuracy: 0.96, skipped: false },
};
const feedback: Verdict = {
  role: 'teacher',
  pair: last.id,
  a: 'ready',
  b: 'work',
  better: 'a',
  next: 'Écoute la main gauche.',
};
const settings = {
  ...DEFAULT_SETTINGS,
  firstRunAt: start,
  validation: { checks: [first, last], feedback: { [last.id]: feedback } },
};
const panel: Panel = {
  id: 'e2672c9c-5d2c-4c3f-8980-81668199ead4',
  profile: 'beginner',
  method: 'midi',
  stage: 0,
};

it.each(targets)(
  'uses a playable, fixed score from the corresponding programme for $key',
  async (target) => {
    expect(stageFor(target.work)).toBe(targets.indexOf(target));
    const score = await checkScore(target);
    expect(score.bars).toBe(target.selection.to - target.selection.from + 1);
    const origin = 5000;
    const at = (beat: number) => origin + (beat * 60000) / target.bpm;
    const events = score.sounds
      .flatMap((n) =>
        [true, false].map((down) => {
          const ts = down ? at(n.at) : at(n.at + n.duration) - 5;
          return decodeMessage([down ? 144 : 128, n.pitch, 90], ts, {
            portId: 'keyboard',
            seq: 0,
            now: () => ts,
          })!;
        })
      )
      .sort((a, b) => a.ts - b.ts)
      .map((e, seq) => ({ ...e, seq }));
    const played = { events, origin, end: at(score.study.beats), take: measured.take };
    expect(measure(target, score, played, settings)).toMatchObject({
      accuracy: 1,
      pulse: 1,
      skipped: false,
    });
    for (const overrides of [
      { events: [] },
      { end: origin + 100 },
      { take: { ...played.take, assisted: true } },
      { events: [{ ...events[0]!, portId: 'second' }, ...events] },
    ])
      expect(
        measure(target, score, { ...played, ...overrides }, settings)
      ).toBeUndefined();
    expect(
      measure(target, score, { ...played, events: events.slice(0, 2) }, settings)
        ?.accuracy
    ).toBeLessThan(0.9);
  }
);

it('matches the edition, stage and input and only keeps the first take of each eligible week', () => {
  const self: Check = { ...first, id: 'self', method: 'self', measured: undefined };
  const state = {
    checks: [
      { ...first, ts: next - 1 },
      last,
      { ...first, key: targets[1]!.key, ts: start - 1 },
      self,
      first,
      { ...first, ts: next + 1 },
    ],
  };
  expect(checkHistory(state, targets[0]!, 'midi', next - 1)).toMatchObject({
    open: false,
    history: [first],
  });
  expect(checkHistory(state, targets[0]!, 'midi', next + 1).history).toEqual([
    first,
    last,
  ]);
  expect(checkHistory(state, targets[0]!, 'self', next)).toMatchObject({
    open: true,
    history: [self],
  });
  expect(comparison(self, last)).toBeUndefined();
  expect(comparison(first, { ...last, key: targets[2]!.key })).toBeUndefined();
  expect(familiar([], settings).has(targets[0]!.work.id)).toBe(true);
});
it('reports decline and mixed changes honestly and holds out pulse if a timestamp, device or calibration changed', () => {
  expect(comparison(first, last)).toMatchObject({ notes: 20, pulse: 30 });
  expect(
    comparison(first, { ...last, measured: { ...measured, accuracy: 0.6 } })?.notes
  ).toBe(-15);
  expect(
    comparison(first, { ...last, measured: { ...measured, accuracy: 0.86, pulse: 0.5 } })
      ?.title
  ).toMatch(/mixed/);
  for (const change of [{ device: 'other' }, { shift: 40 }, { timingReliable: false }]) {
    expect(
      comparison(first, { ...last, measured: { ...last.measured!, ...change } })
    ).toMatchObject({ notes: 20, pulse: undefined });
  }
  expect(progressPlan(0, 'midi', settings, [], next).next.text).toBe(feedback.next);
  expect(progressPlan(0, 'self', settings, [], next).first).toBeUndefined();
});
it('separates unfamiliar music, warm-ups and repeated items from independent fresh comparisons', () => {
  const exam = (ts: number, item: string, mode = 'timed') => ({
    ts,
    mode,
    exam: { item, stage: syllabus[0]!.id, paper: 'reading', accuracy: 0.9 },
  });
  const rows = [
    {
      startTs: start,
      studies: [
        exam(start, 'first'),
        exam(start + 10, 'second', 'guided'),
        exam(next, 'first'),
      ],
    },
  ] as SessionRow[];
  expect(progressPlan(0, 'midi', settings, rows, next).outside[0]?.prior).toBeUndefined();
  rows[0]!.studies!.push(
    exam(next + 10, 'new') as NonNullable<SessionRow['studies']>[number]
  );
  expect(
    progressPlan(0, 'midi', settings, rows, next + 10).outside[0]?.prior?.exam.item
  ).toBe('first');
});
it('matches daily estimates with active time on the same sessions inside the window', () => {
  const one = {
    id: '1',
    startTs: start + 1,
    endTs: start + 600000,
    durationMin: 10,
    reps: 1,
    plannedBudgetMin: 10,
    daily: { activeMs: 420000 },
  } as SessionRow;
  const rows = [
    one,
    one,
    { ...one, id: '2', startTs: start - 10 },
    { ...one, id: '3', endTs: next + 1 },
    { ...one, id: '4', daily: undefined },
  ];
  expect(practiceBetween(rows, start, next)).toEqual({
    days: 1,
    minutes: 20,
    sessions: 1,
    planned: 10,
    actual: 7,
  });
});
it('keeps dates, grades, playback order and device metadata out of the listening page', () => {
  const pack = blindPack(targets[0]!, first, last, ['<svg><text>Ref</text></svg>']);
  expect(pack).toContain('data:image/svg+xml;charset=utf-8,%3Csvg%3E');
  expect(pack).not.toContain('<svg>');
  expect(pack).toContain('Take A');
  expect(pack).toContain('AB1.');
  expect(pack).not.toMatch(/2026|1970|private-|\.95|Latest|First take|first take/);
  expect(pack).not.toContain('http');
  expect(unblind(feedback, true)).toEqual({
    first: 'work',
    last: 'ready',
    role: 'teacher',
    preference: 'later',
  });
  expect(unblind(feedback, false).preference).toBe('first');
  const encode = (v: unknown) =>
    'AB1.' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(v))));
  expect(decodeReview(encode(feedback), last.id)).toEqual(feedback);
  expect(decodeReview(encode(feedback), first.id)).toBeUndefined();
  expect(decodeReview('AB1.???', last.id)).toBeUndefined();
  expect(decodeReview(encode({ ...feedback, a: '__proto__' }), last.id)).toBeUndefined();
});
it('exports only a participant summary and updates a single denominator, without disclosing free text', () => {
  const base = reportFor(panel, settings, [], start, 'unknown')!;
  const full = reportFor(panel, settings, [], next, 'lessons')!;
  const json = JSON.stringify(full);
  expect(json).not.toMatch(
    /private-|random-token|Écoute|[0-9]{13}|pitch|duration|device/
  );
  expect(parseReport(json)).toEqual(full);
  expect(parseReport(JSON.stringify({ ...full, notes: [] }))).toBeUndefined();
  expect(
    parseReport(JSON.stringify({ ...full, follow: { ...full.follow, cold: 1.5 } }))
  ).toBeUndefined();
  expect(parseReport('{}')).toBeUndefined();
  expect(parseReport('null')).toBeUndefined();
  expect(mergeReport([base], full)).toEqual([full]);
  expect(mergeReport([full], base)).toEqual([full]);
  expect(mergeReport([full], full)).toEqual([full]);
  expect(mergeReport([full], { ...full, stage: 4 })).toEqual([full]);
  expect(
    mergeReport([{ ...full, follow: { ...full.follow!, listener: undefined } }], full)
  ).toEqual([full]);
});
it('keeps the first return and separates late, absent, unmatched and self-reported results', () => {
  const late = next + 14 * 86400000;
  const state = {
    ...settings,
    validation: {
      ...settings.validation,
      checks: [first, last, { ...last, ts: late, flow: 'stopped' as const }],
    },
  };
  const full = reportFor(panel, state, [], late, 'solo')!;
  expect(full.follow?.days).toBe(7);
  const manual = reportFor(
    { ...panel, method: 'self' },
    {
      ...settings,
      validation: {
        checks: [first, last].map((c) => ({
          ...c,
          method: 'self',
          measured: undefined,
          memory: undefined,
        })),
      },
    },
    [],
    next,
    'unknown'
  )!;
  expect(parseReport(JSON.stringify(manual))).toEqual(manual);
  expect(
    results([
      full,
      manual,
      { ...full, follow: undefined },
      { ...full, follow: { ...full.follow!, days: 11 } },
      { ...full, follow: { ...full.follow!, sameSetup: false } },
    ])
  ).toMatchObject({
    n: 5,
    returned: 4,
    week: 3,
    matched: 1,
    self: 1,
    notes: 20,
    pulse: 30,
    cold: { yes: 1, n: 1 },
    reported: { yes: 1, n: 1 },
    teachers: 1,
    agree: 2,
    marks: 2,
    later: 1,
  });
  expect(
    results([
      { ...full, follow: { ...full.follow!, listener: unblind(feedback, false) } },
    ])
  ).toMatchObject({ agree: 0, lenient: 1, strict: 1 });
  expect(
    results([
      {
        ...full,
        follow: {
          ...full.follow!,
          listener: unblind({ ...feedback, role: 'pianist' }, true),
        },
      },
    ])
  ).toMatchObject({ teachers: 0, marks: 0, later: 1 });
  expect(
    results([
      { ...full, follow: { ...full.follow!, recall: 'rehearsed', cold: undefined } },
    ]).cold.n
  ).toBe(0);
});

it('uses a self-identified bar for practice and does not invent a location', () => {
  const manual: Check = { ...first, method: 'self', measured: undefined };
  const action = (c: Check) =>
    progressPlan(0, 'self', { ...settings, validation: { checks: [c] } }, [], start).next;
  expect(action(manual).href).not.toContain('&bar=');
  expect(action({ ...manual, reportedBar: 3 }).href).toContain('&bar=3');
});
it('connects fresh reading to a matched comparison only on the two actual check days', () => {
  const exam = (ts: number, item: string, accuracy: number) => ({
    ts,
    mode: 'timed',
    exam: { item, stage: syllabus[0]!.id, paper: 'reading', accuracy },
  });
  const rows = [
    { startTs: start, studies: [exam(start, 'one', 0.6), exam(next, 'two', 0.8)] },
  ] as SessionRow[];
  expect(progressPlan(0, 'midi', settings, rows, next).reading).toEqual({
    start: 0.6,
    final: 0.8,
  });
  expect(reportFor(panel, settings, rows, next, 'none')?.follow?.reading).toEqual({
    start: 0.6,
    final: 0.8,
  });
  rows[0]!.studies![1]!.ts = next - 1;
  expect(progressPlan(0, 'midi', settings, rows, next).reading).toBeUndefined();
});

it('returns one readable, pair-specific offline code from the listening form', () => {
  const html = blindPack(targets[0]!, first, last);
  const script = html.match(/<script>([\s\S]*)<\/script>/)![1]!;
  const box = { value: '', select: () => {} };
  const form = { onsubmit: (_e: object) => {} };
  const page = {
    querySelectorAll: () => [],
    querySelector: () => form,
    getElementById: (id: string) => (id === 'code' ? box : {}),
  };
  // Exercise the downloaded page in isolation. No clipboard, network or audio.
  new Function('document', 'navigator', 'FormData', script)(page, {}, Map);
  form.onsubmit({ preventDefault: () => {}, target: Object.entries(feedback) });
  expect(decodeReview(box.value, last.id)).toEqual(feedback);
  expect(decodeReview(box.value, 'unrelated')).toBeUndefined();
});
