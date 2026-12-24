import { tuneAttempts, tuneProgress } from '../book/progress.ts';
import { tunesFor, tuneUrl } from '../book/tunes.ts';
import { pieceUrl, taughtPiece } from '../lesson/pieces/index.ts';
import { pieceAttempts, pieceProgress, stateOf } from '../lesson/progress.ts';
import { courseProgress, isCourse } from '../song/course/plan.ts';
import { piece, songUrl, type SongId } from '../song/catalog.ts';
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
  musicality?: import('../musicality/plan.ts').Version;
  technique?: import('../technique/plan.ts').RecordOfPlay;
  reading?: import('../reading/levels.ts').ReadingEvidence;
  rehearsal?: import('../performance/plan.ts').RehearsalLog;
  performance?: import('../portfolio/capture.ts').Performance;
  improv?: import('../improv/path.ts').Take;
  theory?: import('../theory/course.ts').Check;
  ear?: import('../ear/lessons.ts').EarEvidence;
  exam?: import('../exam/plan.ts').ExamEvidence;
  tune?: import('../book/progress.ts').TuneEvidence;
  piece?: import('../lesson/progress.ts').PieceEvidence;
}
export const isPathAttempt = (a: StudyAttempt) =>
  !a.exam &&
  !a.tune &&
  !a.piece &&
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
  let done: boolean;
  const course = isCourse(id);
  const url = songUrl(id, piece(id).genre === 'Classical' ? 'classical' : 'all');
  if (course) done = courseProgress(rows, id).finished;
  else {
    const record = repertoire(rows, id);
    done =
      record.takes.some((t) => t.take.notes.length > 0) ||
      (id === 'first-snow' && record.completed.has(0));
  }
  const detail = course
    ? id === 'sonatina-in-c'
      ? 'First movement'
      : 'Full playthrough'
    : id === 'first-snow'
      ? 'Right hand · Bars 1–2'
      : 'Eight-bar playthrough';
  return { id, title: piece(id).title, url, done, detail };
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
  const reviews = new Map<string, number[]>();
  const attempts = rows
    .flatMap((r) => r.studies ?? [])
    .filter((a) => isPathAttempt(a) && a.ts <= now)
    .sort((a, b) => a.ts - b.ts);
  for (const attempt of attempts) {
    latest.set(attempt.key, attempt);
    if (attempt.result !== 'pass') continue;
    completed.add(attempt.key);
    const days = reviews.get(attempt.key) ?? [];
    const day = dayStart(attempt.ts);
    if (days.at(-1) !== day) days.push(day);
    reviews.set(attempt.key, days);
  }

  const played = tuneAttempts(rows);
  const learned = pieceAttempts(rows);
  // Tunes joined the path later than the studies. Anyone already working in a
  // later stage keeps their place, and earlier tunes are there for the fun of it.
  const reached = syllabus.findLastIndex((stage) =>
    stage.lessons.some((l) => l.studies.some((_, i) => completed.has(studyKey(l, i))))
  );
  const stages = syllabus.map((stage, number) => {
    const targets = stage.lessons.flatMap((lesson) =>
      lesson.studies.map((_, index) => ({ lesson, index }))
    );
    const pending = targets.filter((t) => !completed.has(studyKey(t.lesson, t.index)));
    const pieces = stage.pieces.map((id) => repertoireGoal(id, rows, learned, now));
    const projects = (stage.projects ?? []).map((p, i) => {
      const key = projectKey(stage, i);
      const note = settings.path?.reflections?.[key];
      return { ...p, key, note, done: !!note?.text.trim() };
    });
    const tunes = tunesFor(stage.id).map((tune) => tuneProgress(tune, played, now));
    const optional = number < reached;
    const waiting = optional ? [] : tunes.filter((t) => !t.passed);
    const remaining =
      pending.length + waiting.length + pieces.filter((p) => !p.done).length;
    const total = targets.length + (optional ? 0 : tunes.length) + pieces.length;
    const next = pending[0];
    // A lesson leads into the tunes that use it, then the next lesson.
    const order = (id: string) => stage.lessons.findIndex((l) => l.id === id);
    const first = waiting[0];
    const tune =
      first && (!next || order(first.tune.lesson) < order(next.lesson.id))
        ? first
        : undefined;
    const song = pieces.find((p) => !p.done);
    const title =
      tune?.tune.title ?? next?.lesson.title ?? song?.title ?? 'Stage complete';
    const url = tune
      ? tuneUrl(tune.tune)
      : next
        ? studyUrl(next.lesson, next.index)
        : (song?.url ?? stageUrl(stage));
    return {
      stage,
      number,
      total,
      targets,
      pending,
      pieces,
      projects,
      tunes,
      optional,
      next,
      /** Set when a tune comes before the next study. */
      tune,
      title,
      url,
      cleared: total - remaining,
      done: !remaining,
    };
  });
  const current = stages.slice(start).find((s) => !s.done);
  const active = current ?? stages.at(-1)!;
  // At most one recall is offered. Repeating a study on the same day does not
  // stretch its interval. A failed recall brings it back next practice.
  const due = stages
    .slice(start, active.number + 1)
    .flatMap((s) => s.targets)
    .flatMap((t) => {
      const key = studyKey(t.lesson, t.index);
      const days = reviews.get(key);
      if (!days) return [];
      const last = latest.get(key)!;
      const age = daysBetween(last.ts, now);
      const interval =
        last.result === 'retry' ? 1 : [1, 3, 7, 14, 30][Math.min(days.length - 1, 4)]!;
      return age >= interval ? [{ ...t, overdue: age - interval }] : [];
    })
    .sort((a, b) => b.overdue - a.overdue)[0];
  return { stages, active, finished: !current, latest, completed, start, due, picked };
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
      .flatMap((s) => s.targets)
      .find((t) => plan.completed.has(studyKey(t.lesson, t.index)));
  return plan.due ?? plan.active.next;
}
