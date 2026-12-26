import { planDay } from '../daily/schedule.ts';
import { expect, it } from 'vitest';
import { floors } from '../curriculum/entry.ts';
import { studyKey, syllabus } from '../curriculum/syllabus.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import { coachedPlan } from '../daily/coach.ts';
import { lessons as sounds } from '../ear/lessons.ts';
import { papers, type Paper } from '../exam/plan.ts';
import { lessons as ideas } from '../improv/lessons.ts';
import { setupFor } from '../improv/score.ts';
import { taughtPiece } from '../lesson/pieces/index.ts';
import { pass, speedOf } from '../lesson/plan.ts';
import { lessons as music } from '../musicality/course.ts';
import { weekPlan, yearPlan } from '../planner/plan.ts';
import { levels, goal } from '../reading/levels.ts';
import { programmes } from '../recital/programmes.ts';
import type { Review } from '../recital/plan.ts';
import { DEFAULT_SETTINGS, type SessionRow, type Settings } from '../store/types.ts';
import { lessons as patterns } from '../technique/course.ts';
import { topics } from '../theory/course.ts';
import { afterDays, progression, reschedule } from './progression.ts';

const now = new Date(2026, 8, 7, 12).getTime();
const yesterday = afterDays(now, -1);
const take = { notes: [], spanMs: 1000, assisted: false, corrections: 0 };
function played(data: Partial<StudyAttempt>): StudyAttempt {
  return {
    key: 'played',
    ts: yesterday,
    ms: 1000,
    mode: 'independent',
    result: 'pass',
    ...data,
  };
}
function row(studies: StudyAttempt[], ts = yesterday): SessionRow {
  return {
    id: String(ts),
    startTs: ts,
    endTs: ts + 60000,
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
  };
}
function paper(stage: string, kind: Paper, ts = yesterday) {
  return played({
    ts,
    exam: { stage, paper: kind, item: kind + ts, title: kind, accuracy: 1, cue: '' },
  });
}

// Use real course records in each band. Early stages include a legacy
// lesson completion so that upgrades and chosen starts are exercised too.
function history(i: number) {
  const stage = syllabus[i]!;
  const works = programmes[i]!.works;
  const studies = stage.lessons.flatMap((l) =>
    l.studies.map((_, j) => played({ key: studyKey(l, j) }))
  );
  for (const id of stage.pieces) {
    const piece = taughtPiece(id);
    if (piece)
      for (let n = 0; n < pass.takes; n++)
        studies.push(
          played({
            ts: yesterday + n,
            mode: 'timed',
            bpm: speedOf(piece.tempo, 2),
            piece: {
              id,
              section: 'whole',
              step: 'beat',
              accuracy: 1,
              pulse: 1,
              good: true,
            },
          })
        );
  }
  for (const l of levels.slice(floors.reading[i], floors.reading[i + 1]))
    for (let seed = 0; seed < goal; seed++)
      studies.push(
        played({
          reading: { id: l.id, seed, phrase: String(seed), accuracy: 1 },
        })
      );
  for (const l of sounds.slice(floors.ear[i], floors.ear[i + 1]))
    for (let seed = 0; seed < l.goal; seed++)
      studies.push(
        played({
          ear: { id: l.id, seed, fingerprint: String(seed), accuracy: 1, listens: 1 },
        })
      );
  for (const l of patterns.slice(floors.technique[i], floors.technique[i + 1]))
    studies.push(
      played({ technique: { lesson: l.id, ease: 'easy', take, message: '' } })
    );
  const takes = ideas.slice(floors.improv[i], floors.improv[i + 1]).map((l, n) => ({
    ts: yesterday + n,
    setup: { ...setupFor(l), lights: false },
    source: 'screen' as const,
    notes: [{ pitch: 60, beat: 0, length: 1 }],
  }));
  const band = music.slice(floors.musicality[i], floors.musicality[i + 1]);
  const reviews = works.flatMap((w) =>
    [afterDays(now, -2), yesterday].map((ts): Review => ({
      id: w.id,
      ts,
      source: 'teacher',
      note: 'The melody carried.',
      intention: w.cue,
      checks: { flow: true, ease: true, sound: true, shape: true, pedal: true },
      recalled: true,
      independent: true,
    }))
  );
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    firstRunAt: afterDays(now, -4),
    path: { start: stage.id, carried: [stage.id] },
    theory: {
      checks: topics.slice(floors.theory[i], floors.theory[i + 1]).map((t) => ({
        id: t.id,
        variant: 0,
        source: 'screen',
        helped: false,
        mistakes: 0,
        prediction: 'first',
        ts: yesterday,
      })),
    },
    improv: { takes, kept: takes.map((t) => t.ts) },
    musicality: {
      sketches: band.map((l) => ({
        ts: yesterday,
        id: l.id,
        shape: l.target,
        firstTry: true,
        help: false,
        heard: true,
        source: 'screen',
        targets: [],
        take,
      })),
      reviews: band.map((l) => ({
        ts: yesterday,
        id: l.id,
        source: 'self',
        clear: true,
        text: 'Clear',
      })),
    },
    recital: {
      reviews,
      intentions: Object.fromEntries(
        works.map((w) => [w.id, { ts: afterDays(now, -3), text: w.cue }])
      ),
    },
  };
  studies.push(...papers.map((kind) => paper(stage.id, kind)));
  return { settings, studies, rows: [row(studies)], reviews };
}

it.each(syllabus.map((s, i) => [i, s.id] as const))(
  'requires every part of stage %i · %s',
  (i, id) => {
    const { settings, rows, studies, reviews } = history(i);
    const route = progression(settings, rows, now);
    const stage = route.path.stages[i]!;
    expect(route.at(stage).complete).toBe(true);
    expect(route.ready).toBe(i === 8);
    expect(route.focus.number).toBe(Math.min(i + 1, 8));
    if (i) expect(route.path.stages[i - 1]!.done).toBe(false);
    reviews.length = 0;
    const missing = progression(settings, rows, now);
    expect(missing.focus.stage.id).toBe(id);
    expect(missing.next?.task?.href).toContain('perform=' + (i + 1));
    studies.pop();
    expect(progression(settings, rows, now).next?.task?.href).toBe(
      '#/exam?stage=' + id + '&paper=ear'
    );
  }
);

it('continues after Level 10 through a weak ear, a missed paper, and a week without a teacher', () => {
  const { settings, rows, studies, reviews } = history(8);
  const last = studies.pop()!;
  const missed = studies.find((a) => a.ear)!;
  missed.result = 'retry';
  const w = reviews[0]!.id;
  for (const r of reviews) if (r.id === w) r.source = 'self';
  const plan = (at = now) => coachedPlan(settings, [], rows, at);
  const inputs = { settings, rows, reps: [], now };
  const start = progression(settings, rows, now);
  expect(start.path.finished).toBe(true);
  expect(start.ready).toBe(false);
  expect(start.next).toMatchObject({
    met: 5,
    checked: false,
    programme: { done: false },
  });
  expect(start.next?.task?.href).toBe('#/ear?lesson=' + missed.ear!.id);
  expect(plan().checkpoint?.task).toEqual(start.next?.task);
  expect(weekPlan(inputs).days.find((d) => d.focus)?.focus?.title).toBe(
    start.next?.task?.title
  );
  expect(yearPlan(inputs).ready).toBe(false);
  rows.push(row([{ ...missed, ts: now, result: 'pass' }], now));
  expect(plan().checkpoint?.task?.href).toBe('#/exam?stage=virtuoso&paper=ear');
  rows.push(row([{ ...last, ts: now, result: 'retry' }], now));
  const review = plan().checkpoint!;
  expect(review.task?.needs).toBe('teacher');
  expect(review.waiting[0]?.until).toBe(afterDays(now, 1));
  settings.path = reschedule(settings, now, 'teacher', 7);
  expect(plan().checkpoint?.task?.kind).toBe('rehearsal');
  expect(plan().checkpoint?.task?.href).toContain('mode=memory');
  expect(plan().pick).toBeDefined();
  expect(progression(settings, rows, now).ready).toBe(false);
  const tomorrow = afterDays(now, 1);
  expect(plan(tomorrow).checkpoint?.task?.needs).toBe('midi');
  rows.push(row([paper('virtuoso', 'ear', tomorrow)], tomorrow));
  expect(progression(settings, rows, tomorrow).next?.task?.kind).toBe('rehearsal');
  const week = afterDays(now, 7);
  expect(progression(settings, rows, week - 1).next?.task?.kind).toBe('rehearsal');
  expect(progression(settings, rows, week).next?.task?.needs).toBe('teacher');
  reviews.push({ ...reviews[0]!, ts: week, source: 'teacher' });
  const final = progression(settings, rows, week);
  expect(final.ready).toBe(true);
  expect(final.href).toBe('#/diploma');
  expect(yearPlan({ ...inputs, now: week }).ready).toBe(true);
  expect(final.path.stages[0]!.done).toBe(false);
});

it('respects a skipped task, keyboard availability, a chosen lower skill placement and a break', () => {
  const { settings, studies, rows } = history(0);
  studies.splice(0, studies.length, ...studies.filter((a) => !a.ear && !a.reading));
  settings.musicality!.reviews = [];
  const first = progression(settings, rows, now).next!.task!;
  expect(first.needs).toBe('midi');
  settings.path = reschedule(settings, now, first.id, 1);
  const second = progression(settings, rows, now).next!;
  expect(second.task?.id).not.toBe(first.id);
  expect(second.waiting[0]?.key).toBe(first.id);
  settings.path = reschedule(settings, now, 'midi', 1);
  expect(progression(settings, rows, now).next?.task?.href).toContain('&piano');
  settings.path = reschedule(settings, now, 'midi', 0);
  expect(progression(settings, rows, now).next?.task?.id).toBe(second.task!.id);
  expect(progression(settings, rows, afterDays(now, 1)).next?.task).toEqual(first);
  expect(coachedPlan(settings, [], rows, now, 3).checkpoint).toBeUndefined();
  expect(coachedPlan(settings, [], rows, now, 10, 'theory').checkpoint).toBeUndefined();
  const later = coachedPlan(settings, [], rows, afterDays(now, 10));
  expect(later.gentle).toBe(true);
  expect(later.checkpoint).toBeUndefined();
  settings.technique = { restAt: now };
  expect(progression(settings, rows, now).next).toBeUndefined();
  expect(coachedPlan(settings, [], rows, now).checkpoint).toBeUndefined();
  const returning = history(8);
  returning.settings.path!.placements = {
    ear: { stage: 'fluency', at: now, via: 'choice' },
  };
  returning.studies.find((a) => a.ear)!.result = 'retry';
  const bridge = progression(returning.settings, returning.rows, now).next!;
  expect(bridge.task?.href).toBe('#/ear?lesson=' + sounds[floors.ear[5]!]!.id);
  expect(bridge.complete).toBe(false);
});

it('keeps the exact missing goal open after a lit take or a listening pass', () => {
  const { settings, rows } = history(5);
  const take = settings.improv!.takes![0]!;
  take.setup.lights = true;
  const next = () => progression(settings, rows, now).next;
  expect(next()?.task?.href).toBe('#/improv?lesson=' + take.setup.id + '&unlit');
  take.setup.lights = false;
  const review = settings.musicality!.reviews![0]!;
  review.clear = false;
  expect(next()?.task?.href).toBe('#/musicality?lesson=' + review.id + '&piano');
  review.clear = true;
  expect(next()).toBeUndefined();
});

it('keeps an earlier stage open while moving on to a later available check', () => {
  const { settings, rows, reviews } = history(0);
  const second = history(1);
  settings.path!.carried!.push('hands');
  rows.push(...second.rows);
  // Two entries on the same day leave the second performance day open.
  for (const r of reviews) r.ts = now;
  const route = progression(settings, rows, now);
  expect(route.path.active.number).toBe(2);
  expect(route.pending?.stage.number).toBe(0);
  expect(route.pending?.waiting[0]?.until).toBe(afterDays(now, 1));
  expect(route.next?.stage.number).toBe(1);
  expect(route.next?.task?.kind).toBe('skill');
  expect(coachedPlan(settings, [], rows, now).checkpoint?.task).toEqual(route.next?.task);
  const later = progression(settings, rows, afterDays(now, 1));
  expect(later.next?.stage.number).toBe(0);
  expect(later.next?.task?.kind).toBe('performance');
});

it('does not promote an exam retry or a deferred check to a pass when all options are closed', () => {
  const { settings, rows, studies } = history(8);
  studies.pop();
  rows.push(row([{ ...paper('virtuoso', 'ear', now), result: 'retry' }], now));
  const route = progression(settings, rows, now);
  expect(route.path.finished).toBe(true);
  expect(route.next).toBeUndefined();
  expect(route.ready).toBe(false);
  expect(route.href).toBe('#/path?stage=virtuoso');
  expect(route.pending?.waiting[0]?.until).toBe(afterDays(now, 1));
  expect(coachedPlan(settings, [], rows, now).pick).toBeDefined();
  const tomorrow = afterDays(now, 1);
  const id = progression(settings, rows, tomorrow).next!.task!.id;
  settings.path = reschedule(settings, tomorrow, id, 7);
  const restored = structuredClone(settings);
  expect(progression(restored, rows, tomorrow).next).toBeUndefined();
  expect(progression(restored, rows, tomorrow).ready).toBe(false);
  restored.path = reschedule(restored, tomorrow, id, 0);
  expect(progression(restored, rows, tomorrow).next?.task?.id).toBe(id);
  expect(progression(restored, rows, afterDays(now, 17)).next?.exam.count).toBe(0);
});

it('offers the Diploma bridge only after mastery and honours a deliberate opt-out', () => {
  const { settings, rows } = history(8);
  const input = { settings, rows, reps: [], now };
  expect(planDay(input).lead?.id).toBe('diploma:start');
  settings.diploma = { active: false };
  expect(planDay(input).lead?.id).not.toBe('diploma:start');
});
