import { expect } from 'vitest';
import { KNOWN, stepsOf, tuneAttempts, tuneProgress } from '../book/progress.ts';
import { wholePart } from '../book/progress.ts';
import { tuneById, tunes } from '../book/tunes.ts';
import { stageProgress, stageAttempt, checkSpeed } from '../curriculum/stagePiece.ts';
import { journey, type StudyAttempt } from '../curriculum/progress.ts';
import { studyKey } from '../curriculum/syllabus.ts';
import type { EarEvidence } from '../ear/lessons.ts';
import type { ReadingEvidence } from '../reading/levels.ts';
import { setupFor } from '../improv/score.ts';
import { byId as improvById } from '../improv/lessons.ts';
import { byId as phraseById } from '../musicality/course.ts';
import { speedOf } from '../lesson/plan.ts';
import { drillKeys, pieceAttempts, pieceProgress, WHOLE } from '../lesson/progress.ts';
import { taught, taughtPiece } from '../lesson/pieces/index.ts';
import { UPPER } from '../lesson/stages.ts';
import { longPlan, type PiecePick } from '../lesson/today.ts';
import { DEFAULT_SETTINGS, type SessionRow } from '../store/types.ts';
import { nextReturnMode } from '../store/weeks.ts';
import { byId, type Lesson } from '../technique/course.ts';
import { saveAttempt } from '../technique/plan.ts';
import type { Check } from '../theory/course.ts';
import { coachedPlan } from './coach.ts';
import type { Take } from './music.ts';

// These learners take regular timed sessions, setting independent checks aside.
// Each one has to reach the end of stage 9 without a long stretch of standing still.
const DAY = 86400000;
const start = new Date(2026, 0, 5, 18).getTime();
interface Learner {
  /** The chance of passing something on the first try. */
  first: number;
  week: number[];
  away: [number, number];
  /** Session length once set pieces begin. */
  minutes: number;
  /** The stage they chose to start from. */
  from?: string;
}
const learners = {
  steady: { first: 0.65, week: [0, 1, 2, 3, 4, 5], away: [0, 0], minutes: 10 },
  casual: { first: 0.6, week: [0, 2, 5], away: [40, 50], minutes: 30 },
  struggling: { first: 0.4, week: [0, 1, 3, 5], away: [30, 45], minutes: 10 },
  returning: {
    first: 0.55,
    week: [0, 2, 4, 5],
    away: [20, 34],
    minutes: 45,
    from: 'fluency',
  },
} satisfies Record<string, Learner>;
const take = (corrections = 0): Take => ({
  notes: [{ pitch: 60, at: 0, duration: 0.3 }],
  spanMs: 1000,
  assisted: false,
  corrections,
});

function practise({ first, week, away, minutes, from }: Learner, limit: number) {
  let seed = 101;
  const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const tries = new Map<string, number>();
  // Everyone gets a little better at something each time they come back to it.
  const attempt = (key: string) => {
    const n = tries.get(key) ?? 0;
    tries.set(key, n + 1);
    return random() < Math.min(0.95, first + 0.1 * n);
  };
  const rows: SessionRow[] = [];
  const kept: number[] = [];
  const settings = {
    ...DEFAULT_SETTINGS,
    firstRunAt: start,
    improv: { kept },
    path: { start: from },
  };
  let still = 0;
  let longest = 0;
  let untaught = 0;
  const known = new Set<string>();
  /** A few turns at one section, in the order the lesson screen offers them. */
  function learn(pick: PiecePick, turns: number, ts: number, studies: StudyAttempt[]) {
    const piece = taughtPiece(pick.id)!;
    for (let n = 0; n < turns; n++) {
      const all = [...pieceAttempts(rows), ...studies.filter((a) => a.piece)];
      const p = pieceProgress(piece, all, ts + DAY / 2);
      const at = p.sections.find((x) => x.id === pick.section) ?? p.whole;
      // The screen stays on this section. Once it’s passed there’s nothing left to do.
      if (pick.review ? n > 0 : at.passed) break;
      const step = pick.review ? 'beat' : at.next;
      const drill =
        step === 'spots'
          ? drillKeys(at.section).find((k) => !at.drills.has(k))
          : undefined;
      const good = attempt([piece.id, at.id, step, drill].join('/'));
      const clean = step === 'beat' && good;
      if (good) known.add([piece.id, at.id, step, drill, at.clean].join('/'));
      studies.push({
        key: ['piece', piece.id, at.id].join('/'),
        ts: ts + 5000 + studies.length,
        ms: 90000,
        mode: step === 'beat' ? 'timed' : 'guided',
        result: clean ? 'pass' : step === 'beat' ? 'retry' : 'practice',
        bpm: step === 'beat' ? speedOf(piece.tempo, 2) : undefined,
        piece: {
          id: piece.id,
          section: at.id,
          step,
          drill,
          accuracy: good ? 1 : 0.7,
          pulse: step === 'beat' ? (good ? 1 : 0.6) : undefined,
          good,
        },
      });
      // All of it takes twice as long as a section.
      if (at.id === WHOLE) n++;
    }
  }
  for (let d = 0; rows.length < limit; d++) {
    if (!week.includes(d % 7) || (d >= away[0] && d < away[1])) continue;
    const ts = start + d * DAY;
    const { active, completed, finished: over } = journey(settings, rows, ts);
    if (over) break;
    const long = active.number >= UPPER && minutes > 10;
    const plan = coachedPlan(settings, [], rows, ts, 10, undefined, long);
    const studies: StudyAttempt[] = [];
    if (plan.study) {
      const { lesson, index } = plan.study;
      for (let i = index; i < Math.min(lesson.studies.length, index + 3); i++) {
        const key = studyKey(lesson, i);
        const pass = attempt(key) || attempt(key);
        studies.push({
          key,
          ts: ts + i * 1000,
          ms: 40000,
          mode: 'independent',
          result: pass ? 'pass' : 'retry',
        });
        if (!pass || completed.has(key)) break;
      }
    }
    if (plan.technique) {
      const l: Lesson = byId(plan.technique.id)!;
      const pass = attempt(l.id);
      studies.push(
        saveAttempt(
          l,
          {
            lesson: l.id,
            ease: pass ? 'easy' : 'tense',
            message: '',
            take: take(),
            onTime: l.exercise.steps.length,
          },
          pass ? 'pass' : 'retry',
          l.exercise.bpm ? 'timed' : 'independent',
          undefined,
          l.exercise.bpm ?? 60,
          1000,
          ts
        )
      );
    }
    if (plan.musicality) {
      const l = phraseById(plan.musicality.id)!;
      const heard = attempt(l.id);
      studies.push({
        key: 'musicality/' + l.id,
        ts: ts + 500,
        ms: 40000,
        mode: 'guided',
        result: 'practice',
        musicality: {
          id: l.id,
          ts: ts + 500,
          shape: l.target,
          firstTry: heard,
          help: false,
          heard,
          take: take(),
          targets: l.target,
          source: 'midi',
        },
      });
    }
    let outcome: 'pass' | 'retry' | 'practice' | undefined;
    const apply = plan.adaptation?.apply;
    if (
      apply &&
      !rows.some(({ daily }) => daily?.coach?.lesson?.track === plan.pick!.track)
    )
      untaught++;
    const learnt = known.size;
    if (plan.tune?.stagePiece) {
      const id = plan.tune.stagePiece;
      for (let n = 0; n < 3; n++) {
        const {
          plan: piece,
          next,
          passed,
          count,
        } = stageProgress(id, rows, ts + DAY / 2, studies);
        if (passed) break;
        const pass = attempt([id, next.from, next.kind, next.part].join('/'));
        const a = stageAttempt(
          piece,
          next,
          { accuracy: pass ? 1 : 0.5, pulse: pass ? 1 : 0.4, clear: pass, cue: '' },
          pass ? undefined : next.from,
          checkSpeed(piece, next),
          60000,
          ts + 5000 + studies.length
        );
        studies.push(a);
        outcome = a.result;
        if (pass) known.add(a.key + '/' + count);
        if (next.kind === 'check') break;
      }
    } else if (plan.tune?.section) {
      outcome = 'practice';
      learn(plan.tune as PiecePick, 3, ts, studies);
    } else if (plan.tune) {
      // Four minutes is room for about two steps.
      outcome = 'practice';
      const tune = tuneById(plan.tune.id)!;
      const steps = stepsOf(tune);
      const now = tuneProgress(tune, tuneAttempts(rows), ts);
      let at = now.passed ? steps.length - 1 : steps.indexOf(now.next);
      for (let i = 0; i < 2 && at < steps.length; i++) {
        const step = steps[at]!;
        const pass = attempt(tune.id + step);
        const beat = step === 'beat';
        studies.push({
          key: 'tune/' + tune.id,
          ts: ts + 5000 + i,
          ms: 60000,
          mode: beat ? 'timed' : 'guided',
          result: beat ? (pass ? 'pass' : 'retry') : 'practice',
          bpm: tune.bpm,
          tune: {
            id: tune.id,
            part: beat ? wholePart(tune) : step,
            accuracy: pass ? 1 : KNOWN - 0.1,
            pulse: beat ? (pass ? 1 : 0.6) : undefined,
          },
        });
        if (pass) at++;
      }
    } else if (plan.pick && !apply) {
      const { track, id } = plan.pick;
      const pass = attempt(track + id);
      outcome = pass ? 'pass' : 'retry';
      const theory = {
        id,
        variant: d % 3,
        source: 'midi',
        prediction: 'first',
        helped: !pass,
        mistakes: 0,
        ts: ts + 6000,
      } as Check;
      if (track === 'improv') {
        const setup = setupFor(improvById(id)!);
        const notes = [{ pitch: 60, beat: 0, length: 1 }];
        const improv = { ts: ts + 6000, setup, notes, source: 'midi' as const };
        if (pass) kept.push(improv.ts);
        studies.push({
          key: 'improv/' + id,
          ts: ts + 6000,
          ms: 60000,
          mode: 'guided',
          result: 'practice',
          improv,
        });
      } else if (track === 'theory')
        studies.push({
          key: 'theory/' + id,
          ts: ts + 6000,
          ms: 60000,
          mode: 'independent',
          result: outcome,
          theory,
        });
      // A passed page or sound leads into the next one until the level is done.
      else
        for (let n = 0; n < 3; n++) {
          const right = n ? attempt(track + id) : pass;
          const accuracy = right ? 1 : 0.5;
          const seed = d * 3 + n;
          studies.push({
            key: track + '/' + id,
            ts: ts + 6000 + n,
            ms: 30000,
            mode: 'independent',
            result: right ? 'pass' : 'retry',
            ...(track === 'reading'
              ? { reading: { id, seed, phrase: 'p' + seed, accuracy } as ReadingEvidence }
              : {
                  ear: {
                    id,
                    seed,
                    fingerprint: 'f' + seed,
                    listens: 1,
                    accuracy,
                  } as EarEvidence,
                }),
          });
          outcome = right ? 'pass' : 'retry';
          if (!right || plan.pick.review) break;
        }
    }
    if (long)
      for (const block of longPlan(rows, ts, active.stage.id, minutes - 10))
        learn(block.pick, Math.round(block.minutes / 2), ts, studies);
    rows.push({
      id: String(d),
      startTs: ts,
      endTs: ts + 600000,
      durationMin: 10,
      plannedBudgetMin: 10,
      mode: 'scheduled',
      returnMode: nextReturnMode(rows, ts),
      nodeIds: [],
      trackMinutes: {},
      reps: 0,
      correct: 0,
      rollingAccuracy: 0,
      studies,
      daily: {
        focus: '',
        phrases: 3,
        activeMs: 600000,
        takeaway: '',
        next: '',
        performance: {
          etude: plan.etude?.id,
          skill: plan.focus,
          alternate: plan.alternate,
          first: null,
          latest: take(attempt('phrase' + (plan.etude?.id ?? plan.focus)) ? 0 : 2),
        },
        coach: {
          attempts: 1,
          outcome,
          tune: plan.tune,
          lesson: plan.tune ? undefined : plan.pick,
          ...(apply && {
            applied: {
              point: { ...plan.place!, side: 'right' as const },
              tracks: [plan.pick!.track],
            },
          }),
          ...(plan.technique && {
            technique: { id: plan.technique.id, title: '', rest: false },
          }),
          ...(plan.musicality && {
            musicality: { id: plan.musicality.id, title: '' },
          }),
        },
      },
    });
    const after = journey(settings, rows, ts + DAY / 2).active;
    const moved = after.number > active.number || after.cleared > active.cleared;
    // Learning the piece is progress of its own.
    still = moved || known.size > learnt ? 0 : still + 1;
    longest = Math.max(longest, still);
  }
  // The next expression or improvising idea should come, not the same one again.
  const ideas = (key: 'musicality' | 'improv') =>
    new Set(rows.flatMap((r) => r.studies ?? []).flatMap((a) => (a[key] ? [a.key] : [])))
      .size;
  const last = rows.at(-1)!.startTs + DAY / 2;
  // Go one visit beyond the final lesson. These players have no exam or
  // programme evidence, and must still see the first gap after placement.
  const checkpoint = coachedPlan(settings, [], rows, last + DAY).checkpoint;
  expect(checkpoint?.stage.number).toBe(journey(settings, rows, last).start);
  expect(checkpoint?.complete).toBe(false);
  expect(checkpoint?.task).toBeDefined();
  const passed = (key: 'technique' | 'reading' | 'theory' | 'ear') =>
    new Set(
      rows
        .flatMap((r) => r.studies ?? [])
        .filter((a) => a[key] && a.result === 'pass')
        .map((a) => a.key)
    ).size;
  return {
    sessions: rows.length,
    longest,
    untaught,
    stage: journey(settings, rows, last).active.number + 1,
    finished: journey(settings, rows, last).finished,
    pieces: taught.filter((p) => pieceProgress(p, pieceAttempts(rows), last).passed)
      .length,
    years: (last - start) / DAY / 365,
    tunes: tunes.filter((t) => tuneProgress(t, tuneAttempts(rows), last).passed).length,
    technique: passed('technique'),
    reading: passed('reading'),
    ear: passed('ear'),
    theory: passed('theory'),
    phrases: ideas('musicality'),
    improv: ideas('improv'),
  };
}

/** Plays one learner through to the end and checks nobody was left stuck. */
export function reachesTheEnd(name: keyof typeof learners) {
  const learner: Learner = learners[name];
  const result = practise(learner, 2500);
  expect(result.finished).toBe(true);
  expect(result.pieces).toBe(taught.length);
  // Never more than three weeks of sessions without something new passed.
  expect(result.longest).toBeLessThanOrEqual(18);
  // A piece never asks for a skill before its first lesson.
  expect(result.untaught).toBe(0);
  if (learner.from) return;
  expect(result.tunes).toBe(tunes.length);
  // Reviews leave room for new lessons in the other courses as well.
  expect(result.technique).toBeGreaterThan(30);
  expect(result.reading).toBeGreaterThanOrEqual(8);
  expect(result.ear).toBeGreaterThanOrEqual(7);
  expect(result.theory).toBeGreaterThan(8);
}
