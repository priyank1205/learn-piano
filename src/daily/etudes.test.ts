import { afterEach, expect, it, vi } from 'vitest';
import { session } from '../audio/index.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import { practice } from '../drills/practice.ts';
import { phraseGroups } from '../journey/insights.ts';
import { recordings } from '../journey/plan.ts';
import { afterDays } from '../mastery/progression.ts';
import { DEFAULT_SETTINGS, type SessionRow } from '../store/types.ts';
import { coachedPlan, sessionTiming } from './coach.ts';
import { chooseEtude, phraseFor, studies } from './etudes.ts';
import { DailyFlow } from './flow.ts';
import { accompaniment, demonstration, music, variations } from './music.ts';
import { discovery } from './phrase.ts';
import { planDay } from './schedule.ts';

afterEach(() => vi.restoreAllMocks());
const now = new Date(2026, 11, 21, 14).getTime();
const settings = (start: string) => ({
  ...DEFAULT_SETTINGS,
  firstRunAt: afterDays(now, -30),
  path: { start },
});
const day = (start: string, minutes: 3 | 10, rows: SessionRow[] = []) =>
  planDay({ settings: settings(start), now, reps: [], rows }, { minutes, routine: true })
    .coach;

it.each(syllabus.map((s, i) => [s.id, i + 1] as const))(
  'matches both session lengths to %s',
  (start, level) => {
    const quick = day(start, 3);
    const full = day(start, 10);
    expect(quick.etude?.id).toBe(full.etude?.id);
    for (const [minutes, p] of [
      [3, quick],
      [10, full],
    ] as const) {
      const { focus, stages } = sessionTiming(minutes, p);
      expect(stages.reduce((a, b) => a + b, focus)).toBe(minutes * 60);
      expect(Math.min(...stages)).toBeGreaterThan(0);
      if (level === 1) {
        expect(p.etude).toBeUndefined();
        expect(p.focus).toBe('keys');
      } else {
        expect(studies.get(p.etude!.id)).toMatchObject({ level, skill: p.focus });
      }
    }
    if (level >= 6) expect(sessionTiming(10, full).focus).toBeGreaterThanOrEqual(360);
  }
);

it('keeps the full range playable on 61 keys with an audible model and a question about this exact group', () => {
  expect([...studies.values()].filter((s) => s.id === s.full)).toHaveLength(60);
  for (const s of studies.values()) {
    expect(studies.get(s.other)?.other).toBe(s.full);
    expect(studies.get(s.full)?.level).toBe(s.level);
    expect([3, 4, 8]).toContain(s.cues.length);
    expect(phraseFor(s.skill, false, s.id)).toBe(s);
    const keys = s.cues.flatMap((c) => c.keys);
    expect(Math.min(...keys)).toBeGreaterThanOrEqual(36);
    expect(Math.max(...keys)).toBeLessThanOrEqual(96);
    expect(demonstration(s.cues, 60).map((n) => n.pitch)).toEqual(keys);
    expect(accompaniment(s.cues, 60, 1).map((n) => n.at)).toEqual(
      s.cues.map((_, i) => i)
    );
    expect(
      accompaniment(s.cues, 60, 1).every(
        (n) => Number.isFinite(n.pitch) && n.at < s.cues.length
      )
    ).toBe(true);
    const q = discovery(s.cues, s.level);
    expect(q.choices[q.answer]).toBeTruthy();
  }
});

const first = chooseEtude(8, [], now, false)!;
const study = studies.get(first.id)!;
function result(
  offset: number,
  id = first.id,
  corrections = 0,
  assisted = false
): SessionRow {
  const startTs = afterDays(now, offset) + 10000;
  const s = studies.get(id)!;
  const take = { corrections, assisted, spanMs: 6000, notes: demonstration(s.cues, 60) };
  return {
    id: String(startTs),
    startTs,
    endTs: startTs + 120000,
    returnMode: 'normal',
    reps: 0,
    durationMin: 2,
    daily: {
      phrases: 2,
      activeMs: 120000,
      takeaway: 'Played',
      focus: s.skill,
      next: s.next,
      performance: {
        etude: id,
        skill: s.skill,
        first: take,
        latest: take,
        alternate: false,
        trouble: corrections ? 6 : undefined,
      },
    },
  } as SessionRow;
}
const select = (...rows: SessionRow[]) => chooseEtude(8, rows, now, false)!;
it('returns to a familiar short group after a break and keeps an early pianist in range even if they explore Diploma', () => {
  const familiar = result(-30, study.other);
  for (const m of [3, 10] as const) {
    const returning = day('interpretation', m, [familiar]);
    expect(returning.gentle).toBe(true);
    expect(returning.etude?.id).toBe(study.other + '/0');
    expect(returning.etude!.pace).toBeLessThan(first.pace);
    const curious = coachedPlan(
      { ...settings('hands'), diploma: { active: true } },
      [],
      [],
      now,
      m
    );
    expect(curious.etude?.id).toContain('study/2/');
  }
});
it('rotates six studies on independent results, not clicks, previews or skipped final takes', () => {
  const rows: SessionRow[] = [];
  const ids = new Set<string>();
  for (let i = 0; i < 6; i++) {
    const next = select(...rows);
    ids.add(next.id);
    rows.push(result(i - 8, next.id));
  }
  expect(ids.size).toBe(6);
  expect(select(...rows)).toMatchObject({ id: first.id, independent: true });
  expect(select(...rows).pace).toBeGreaterThan(first.pace);
  expect(select(result(1))).toEqual(first);
  const early = result(-2);
  early.daily!.performance!.latest = null;
  expect(select(early, { ...early, startTs: now - 3000 })).toMatchObject({
    id: first.id,
    independent: false,
  });
  expect(select(result(-1, first.id, 0, true))).toMatchObject({
    id: first.id,
    independent: false,
  });
  expect(chooseEtude(8, rows, now, true)?.pace).toBeLessThan(first.pace);
});

it('isolates the missed half after two different days, then rejoins before rotating', () => {
  const a = result(-4, first.id, 3),
    b = result(-3, first.id, 2);
  expect(select(a, { ...a, startTs: a.startTs + 600000 }).id).toBe(first.id);
  const short = select(a, b);
  expect(short.id).toBe(first.id + '/1');
  expect(studies.get(short.id)?.cues).toEqual(study.cues.slice(4));
  expect(short.pace).toBeLessThan(select(a).pace);
  expect(select(a, b, result(-2, short.id, 0, true)).id).toBe(short.id);
  const rejoin = result(-2, short.id);
  expect(select(a, b, rejoin)).toMatchObject({ id: first.id, independent: false });
  expect(select(a, b, rejoin, result(-1)).id).not.toBe(first.id);
  expect(day('interpretation', 3, [a, b]).etude?.id).toBe(short.id);
  expect(day('virtuoso', 3, [a, b]).etude?.id).toContain('study/9/');
});

it('keeps earlier recordings and separate versions comparable only with their own pattern', () => {
  const old = result(-4);
  delete old.daily!.performance!.etude;
  const groups = phraseGroups(
    recordings([old, result(-3), result(-2, study.other), result(-1)])
  );
  expect(groups.map((g) => g.length)).toEqual([2, 1, 1]);
  expect(phraseFor(study.skill, false)).toBe(music[study.skill]);
  expect(phraseFor(study.skill, true, 'unknown')).toBe(variations[study.skill]);
});

function open(start = 'interpretation', preview = false) {
  vi.spyOn(session, 'playClip').mockReturnValue(null);
  const p = coachedPlan(settings(start), [], [], now, 3);
  return new DailyFlow(
    3,
    p.focus,
    preview,
    p.gentle,
    p.alternate,
    p.recall,
    undefined,
    undefined,
    p
  );
}
function strike(flow: DailyFlow, keys: number[], ts: number) {
  for (const down of [true, false])
    for (const pitch of keys) flow.key({ pitch, down, ts: down ? ts : ts + 100 });
}
it('counts in the three-chord study in three and leaves preview work unsaved', () => {
  const clip = vi.spyOn(session, 'playClip').mockReturnValue(null);
  const save = vi.spyOn(practice, 'saveDaily');
  const plan = coachedPlan(settings('shapes'), [], [], now, 3);
  plan.etude = chooseEtude(3, [], now, false, 'ear');
  const flow = new DailyFlow(
    3,
    'ear',
    true,
    false,
    false,
    undefined,
    undefined,
    undefined,
    plan
  );
  flow.begin(10, 3);
  expect(flow.meter).toBe(3);
  expect(clip.mock.calls.at(-1)?.[1]).toMatchObject({ countIn: 3, meter: 3, beats: 3 });
  flow.finish();
  expect(save).not.toHaveBeenCalled();
});

it('carries a two-hand study from warm-up to echo, recording, resume and final recall', () => {
  const saved = vi.spyOn(practice, 'saveDaily').mockImplementation(() => {});
  const end = vi.spyOn(practice, 'end').mockImplementation(() => {});
  const flow = open();
  flow.begin(100);
  expect(flow.cues).toEqual(study.cues.slice(0, 4));
  flow.next();
  expect(flow.cues.map((c) => c.keys[0])).toEqual(
    study.cues.slice(0, 4).map((c) => Math.max(...c.keys))
  );
  flow.next();
  flow.tick(200);
  study.cues.forEach((c, i) => strike(flow, c.keys, 300 + i * 300));
  expect(flow.first).toMatchObject({ assisted: true, corrections: 0 });
  const partial = saved.mock.calls.at(-1)![0];
  expect(partial.bookmark?.lesson?.etude?.id).toBe(first.id);
  const row = result(0);
  row.daily = partial;
  const resumed = planDay({ now, settings: settings('control'), rows: [row], reps: [] });
  expect(resumed.bookmark?.step).toBe(2);
  expect(resumed.coach.etude?.id).toBe(first.id);
  flow.next();
  flow.next();
  expect(flow.hints).toBe(false);
  study.cues.forEach((c, i) => strike(flow, c.keys, 4000 + i * 300));
  flow.finish();
  expect(end.mock.calls[0]![1]?.performance).toMatchObject({
    etude: first.id,
    latest: { assisted: false, corrections: 0 },
  });
});

it('keeps the beat guided through a miss, then offers a variation and a slower restart', () => {
  const flow = open('control', true);
  flow.begin(100, 3);
  const beat = 60000 / flow.bpm,
    count = flow.cues.length;
  for (let n = 0; n < 2 * count; n++) {
    const at = 100 + Math.ceil(beat * n);
    flow.tick(at);
    if (n === 0) strike(flow, [30], at);
    if (n === count) expect(flow.creative).toBe(false);
    strike(flow, flow.target.keys, at + 5);
  }
  flow.tick(100 + Math.ceil(beat * 2 * count));
  expect(flow.creative).toBe(true);
  const pace = flow.bpm;
  flow.slowDown();
  expect(flow.bpm).toBe(pace - 8);
  expect(flow.hints).toBe(true);
  expect(flow.creative).toBe(false);
  expect(flow.cursor).toBe(0);
  flow.finish();
});
