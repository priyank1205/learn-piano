import { tuneAttempts, tuneProgress } from '../book/progress.ts';
import { tunesFor, tuneUrl } from '../book/tunes.ts';
import { pieceUrl, taughtPiece } from '../lesson/pieces/index.ts';
import { pieceAttempts, pieceProgress, stateOf } from '../lesson/progress.ts';
import { courseProgress, isCourse } from '../song/course/plan.ts';
import {
  describe,
  isStageSong,
  stageProgress,
  stagePieceUrl,
  type StageTake,
} from './stagePiece.ts';
import { piece, type SongId } from '../song/catalog.ts';
import { repertoire } from '../song/score.ts';
import type { FirstRun } from '../first/profile.ts';
import type { SessionRow, Settings } from '../store/types.ts';
import { dayStart, daysBetween } from '../store/weeks.ts';
import {
  syllabus,
  studyKey,
  studyUrl,
  stageUrl,
  type Lesson,
  type Stage,
} from './syllabus.ts';

export interface StudyAttempt {
  key: string;
  ts: number;
  ms: number;
  mode: 'guided' | 'independent' | 'timed';
  result: 'practice' | 'retry' | 'pass';
  bpm?: number;
  trouble?: number;
  /** A short teaching turn on the way to a full study. Never a pass. */
  preparation?: 'first' | 'repair' | 'join';
  group?: import('./sequence.ts').Group;
  repeatGroup?: boolean;
  musicality?: import('../musicality/plan.ts').Version;
  technique?: import('../technique/plan.ts').RecordOfPlay;
  reading?: import('../reading/levels.ts').ReadingEvidence;
  rehearsal?: import('../performance/plan.ts').RehearsalLog;
  performance?: import('../portfolio/capture.ts').Performance;
  improv?: import('../improv/path.ts').Take;
  theory?: import('../theory/course.ts').Check;
  ear?: import('../ear/lessons.ts').EarEvidence;
  exam?: import('../exam/plan.ts').ExamEvidence;
  repair?: import('../exam/recovery.ts').Repair;
  proof?: import('../mastery/proof.ts').Proof;
  tune?: import('../book/progress.ts').TuneEvidence;
  stagePiece?: StageTake;
  piece?: import('../lesson/progress.ts').PieceEvidence;
}
export const isPathAttempt = (a: StudyAttempt) =>
  !a.proof &&
  !a.repair &&
  !a.exam &&
  !a.tune &&
  !a.piece &&
  !a.stagePiece &&
  !a.reading &&
  !a.ear &&
  !a.theory &&
  !a.improv &&
  !a.performance &&
  !a.rehearsal &&
  !a.technique &&
  !a.musicality;
export interface Reflection {
  ts: number;
  source: 'self' | 'listener' | 'teacher';
  text: string;
}
export type PathSettings = {
  /** Local dates for bringing a check back into practice. Never grading evidence. */
  checkLater?: Record<string, number>;
  placements?: Partial<
    Record<import('./entry.ts').Course, import('./entry.ts').Placement>
  >;
  /** Stages already completed under the old rules. Frozen on upgrade. */
  carried?: string[];
  start?: string;
  reflections?: Record<string, Reflection>;
};
export interface Target {
  lesson: Lesson;
  index: number;
}
export const projectKey = (stage: Stage, i: number) => stage.id + '/' + i;

// The fingerprint suggests a starting point, never a pass. More advanced
// technique and reading aren't tested there, so we don't place beyond stage 3.
export function placement(run?: FirstRun) {
  if (!run || run.preview) return 0;
  const ready = (answer?: string) => answer === 'Strong' || answer === 'Fluent';
  const a = run.answers;
  if (!ready(a.keys) || !ready(a.rhythm)) return 0;
  return ready(a.chords) && ready(a.touch) && ready(a.ear) ? 2 : 1;
}

function repertoireGoal(
  id: SongId,
  rows: readonly SessionRow[],
  played: readonly StudyAttempt[],
  carried: boolean,
  now: number
) {
  // Set pieces are taught here and have their own pass mark.
  const set = taughtPiece(id);
  if (set) {
    const progress = pieceProgress(set, played, now);
    return {
      id,
      title: piece(id).title,
      url: pieceUrl(id, progress.attempts.length ? progress.next.id : undefined),
      done: progress.passed,
      check: undefined,
      carried: false,
      detail: [
        piece(id).composer,
        'Level ' + set.level,
        set.pedal && 'Needs a pedal',
        stateOf(progress),
      ]
        .filter(Boolean)
        .join(' · '),
    };
  }
  if (!isStageSong(id)) throw new Error('Missing stage piece: ' + id);
  const check = stageProgress(id, rows, now);
  return {
    id,
    title: piece(id).title,
    url: stagePieceUrl(id),
    check,
    done: check.passed || carried,
    carried: carried && !check.passed,
    detail: check.passed
      ? 'Stage check passed'
      : carried
        ? 'Earlier course · Recheck anytime'
        : describe(check.next),
  };
}

// Old accounts may have finished a stage before the tune book existed.
// Capture actual prior completions once. Browsing later lessons never changes them.
export function earlierStages(rows: readonly SessionRow[], now: number) {
  const past = rows.filter((r) => r.startTs <= now);
  const completed = new Set(
    past
      .flatMap((r) => r.studies ?? [])
      .filter(
        (a) =>
          isPathAttempt(a) &&
          a.ts <= now &&
          !a.preparation &&
          a.mode !== 'guided' &&
          a.result === 'pass'
      )
      .map((a) => a.key)
  );
  const reached = syllabus.findLastIndex((s) =>
    s.lessons.some((l) => l.studies.some((_, i) => completed.has(studyKey(l, i))))
  );
  const played = tuneAttempts(past);
  return syllabus.flatMap((s, i) => {
    const id = s.pieces[0];
    if (
      !isStageSong(id) ||
      !s.lessons.every((l) => l.studies.every((_, j) => completed.has(studyKey(l, j))))
    )
      return [];
    if (i >= reached && !tunesFor(s.id).every((t) => tuneProgress(t, played, now).passed))
      return [];
    const record = repertoire(past, id);
    const finished = isCourse(id)
      ? courseProgress(past, id).finished
      : record.takes.some((t) => t.take.notes.length > 0) ||
        (id === 'first-snow' && record.completed.has(0));
    return finished ? [s.id] : [];
  });
}
// Both the map and a just-finished study follow this order. Previewing a
// destination never mutates a pass or adds a synthetic history entry.
function assignment(
  stage: Stage,
  pending: Target[],
  waiting: ReturnType<typeof tuneProgress>[],
  pieces: ReturnType<typeof repertoireGoal>[]
) {
  const next = pending[0];
  const order = (id: string) => stage.lessons.findIndex((l) => l.id === id);
  const first = waiting[0];
  const tune =
    first && (!next || order(first.tune.lesson) < order(next.lesson.id))
      ? first
      : undefined;
  const song = pieces.find((p) => !p.done);
  const check = !next && !tune ? song?.check : undefined;
  const title =
    tune?.tune.title ?? next?.lesson.title ?? song?.title ?? 'Lessons complete';
  const url = tune
    ? tuneUrl(tune.tune)
    : next
      ? studyUrl(next.lesson, next.index)
      : (song?.url ?? stageUrl(stage));
  return { next, tune, check, title, url };
}
export function afterStudy(here: StageProgress, key: string) {
  const a = assignment(
    here.stage,
    here.pending.filter((t) => studyKey(t.lesson, t.index) !== key),
    here.optional ? [] : here.tunes.filter((t) => !t.passed),
    here.pieces
  );
  const title =
    a.tune?.tune.title ??
    (a.next
      ? a.next.lesson.studies[a.next.index]!.title
      : a.url === stageUrl(here.stage)
        ? 'Stage ' + (here.number + 1) + ' checks'
        : a.title);
  return { title, url: a.url };
}

export function journey(
  settings: Pick<Settings, 'path' | 'firstSession'>,
  rows: readonly SessionRow[],
  now: number
) {
  const picked = syllabus.findIndex((stage) => stage.id === settings.path?.start);
  const start = picked >= 0 ? picked : placement(settings.firstSession?.profile);
  const completed = new Set<string>();
  const latest = new Map<string, StudyAttempt>();
  const lastFull = new Map<string, StudyAttempt>();
  const reviews = new Map<string, number[]>();
  const attempts = rows
    .flatMap((r) => r.studies ?? [])
    .filter((a) => isPathAttempt(a) && a.ts <= now)
    .sort((a, b) => a.ts - b.ts);
  for (const attempt of attempts) {
    latest.set(attempt.key, attempt);
    if (attempt.preparation) continue;
    lastFull.set(attempt.key, attempt);
    if (attempt.result !== 'pass' || attempt.mode === 'guided') continue;
    completed.add(attempt.key);
    const days = reviews.get(attempt.key) ?? [];
    const day = dayStart(attempt.ts);
    if (days.at(-1) !== day) days.push(day);
    reviews.set(attempt.key, days);
  }

  const played = tuneAttempts(rows);
  const learned = pieceAttempts(rows);
  const early = rows.filter(
    (r) => r.song || r.daily?.mastery || r.studies?.some((a) => a.stagePiece)
  );
  const stages = syllabus.map((stage, number) => {
    const targets = stage.lessons.flatMap((lesson) =>
      lesson.studies.map((_, index) => ({ lesson, index }))
    );
    const pending = targets.filter((t) => !completed.has(studyKey(t.lesson, t.index)));
    const carried = settings.path?.carried?.includes(stage.id) ?? false;
    const pieces = stage.pieces.map((id) =>
      repertoireGoal(id, early, learned, carried, now)
    );
    const projects = (stage.projects ?? []).map((p, i) => {
      const key = projectKey(stage, i);
      const note = settings.path?.reflections?.[key];
      return { ...p, key, note, done: !!note?.text.trim() };
    });
    const tunes = tunesFor(stage.id).map((tune) => tuneProgress(tune, played, now));
    const optional = carried && tunes.some((t) => !t.passed);
    const waiting = optional ? [] : tunes.filter((t) => !t.passed);
    const remaining =
      pending.length + waiting.length + pieces.filter((p) => !p.done).length;
    const total = targets.length + (optional ? 0 : tunes.length) + pieces.length;
    return {
      stage,
      number,
      total,
      targets,
      ...assignment(stage, pending, waiting, pieces),
      pending,
      pieces,
      projects,
      tunes,
      optional,
      cleared: total - remaining,
      done: !remaining,
    };
  });
  const current = stages.slice(start).find((s) => !s.done);
  const active = current ?? stages.at(-1)!;
  // At most one recall is offered. Repeating a study on the same day does not
  // stretch its interval. A failed recall brings it back next practice.
  const due = stages
    .slice(Math.max(start, active.number - 1), active.number + 1)
    .flatMap((s) => s.targets)
    .flatMap((t) => {
      const key = studyKey(t.lesson, t.index);
      const days = reviews.get(key);
      if (!days) return [];
      const last = lastFull.get(key)!;
      // A fresh stage starts with its own movement. An explicit miss can
      // still surface, but older easy studies needn't lead every session.
      if (last.result !== 'retry' && active.cleared === 0) return [];
      if (last.result !== 'retry' && !active.targets.includes(t) && active.number >= 3)
        return [];
      const age = daysBetween(last.ts, now);
      const interval =
        last.result === 'retry' ? 1 : [1, 3, 7, 14, 30][Math.min(days.length - 1, 4)]!;
      return age >= interval ? [{ ...t, overdue: age - interval }] : [];
    })
    .sort((a, b) => b.overdue - a.overdue)[0];
  const next = active.next;
  const inProgress = next && latest.has(studyKey(next.lesson, next.index));
  return {
    stages,
    active,
    finished: !current,
    latest,
    completed,
    start,
    due,
    picked,
    inProgress,
  };
}
export type Journey = ReturnType<typeof journey>;
export type StageProgress = Journey['active'];
export const stageNumber = (number: number) =>
  'Stage ' + (number + 1) + ' of ' + syllabus.length;
export function studyAt(stage: StageProgress, lesson: Lesson) {
  return stage.pending.find((t) => t.lesson === lesson)?.index ?? 0;
}
export function warmupFor(plan: Journey, gentle: boolean) {
  // A return after a break should only ask for something already familiar.
  if (gentle)
    return plan.stages
      .slice(Math.max(plan.start, plan.active.number - 1), plan.active.number + 1)
      .flatMap((s) => s.targets)
      .findLast((t) => plan.completed.has(studyKey(t.lesson, t.index)));
  return plan.inProgress ? plan.active.next : (plan.due ?? plan.active.next);
}
