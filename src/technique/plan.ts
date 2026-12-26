import { nextFrom, relevant, startIndex, type Entry } from '../curriculum/entry.ts';
import { daysBetween, dayStart } from '../store/weeks.ts';
import type { SessionRow } from '../store/types.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import type { Take } from '../daily/music.ts';
import { lessons, byId, type Lesson } from './course.ts';

export type Ease = 'easy' | 'tense' | 'stop';
export interface RecordOfPlay {
  lesson: string;
  ease: Ease;
  take: Take;
  message: string;
  onTime?: number;
  deviation?: number;
  spread?: number;
  release?: { matched: number; total: number };
  endurance?: import('./endurance.ts').EnduranceRecord;
}
export interface TechniqueState {
  movement?: import('./movement.ts').MovementEntry[];
  restAt?: number;
  reflections?: Record<string, { text: string; source: 'self' | 'teacher'; ts: number }>;
  daily?: boolean;
  focus?: { id: string; since: number };
}
export type Attempt = StudyAttempt & { technique: RecordOfPlay };
export const keyFor = (l: Lesson) => 'technique/' + l.id;
// Endurance runs are kept apart. They test staying power on something already
// learned, so they never pass a lesson or move its tempo.
export function attempts(rows: readonly SessionRow[], now: number) {
  return rows
    .flatMap((r) => r.studies ?? [])
    .filter((a): a is Attempt => !!a.technique && !a.technique.endurance && a.ts <= now)
    .sort((a, b) => b.ts - a.ts);
}
export const comfortable = (a: Attempt) =>
  a.technique.ease === 'easy' && a.result === 'pass';
export function nextTempo(
  bpm: number,
  target: number | undefined,
  retry: boolean,
  timed: boolean
) {
  if (retry) return Math.max(24, Math.round(bpm * 0.8));
  if (timed && target && bpm < target) return Math.min(target, bpm + 6);
  return bpm;
}
// Rows are newest first. A second clean check at the same tempo is evidence
// for a small increase. A slow or guided pass never counts as a timed check.
export function controlPlan(lesson: Lesson, history: readonly Attempt[]) {
  const target = lesson.exercise.bpm!;
  const start = Math.max(24, Math.round(target * 0.65));
  const last = history[0];
  let best = 0,
    pair = 0,
    previous = 0,
    active = true;
  const failed = (a: Attempt) =>
    a.technique.ease !== 'easy' || a.trouble !== undefined || a.result === 'retry';
  for (const a of history) {
    if (a.mode !== 'timed' && !failed(a)) continue;
    const valid =
      !failed(a) &&
      a.mode === 'timed' &&
      a.technique.onTime === lesson.exercise.steps.length;
    const bpm = valid ? (a.bpm ?? 0) : 0;
    if (bpm && bpm === previous) best = Math.max(best, bpm);
    if (active && bpm && (!pair || bpm === previous)) pair = Math.min(2, pair + 1);
    else active = false;
    previous = bpm;
  }
  const bpm = last?.bpm ?? start;
  const timed = history.find((a) => a.mode === 'timed' || failed(a));
  const repeats = timed?.bpm === bpm ? pair : 0;
  const slow = last && failed(last);
  const speed = slow
    ? Math.max(24, Math.round(bpm * 0.8))
    : repeats === 2 && bpm < target
      ? Math.min(target, bpm + 4)
      : bpm;
  let reason =
    'Learn the notes at your own pace. Try the click when the movement feels easy.';
  if (slow)
    reason =
      last.technique.ease !== 'easy'
        ? 'Rest first. Return at a lower tempo only when comfortable.'
        : 'Isolate the change before you try the slower click.';
  else if (repeats === 1)
    reason =
      'One comfortable run at ' + bpm + ' bpm. Repeat at this tempo to check control.';
  else if (repeats === 2)
    reason =
      bpm < target
        ? 'Two steady runs at ' + bpm + ' bpm. Try ' + speed + ' if it still feels easy.'
        : 'You repeated the target comfortably. Take it into the score and check it again on a different day.';
  return { start, target, best, repeats, speed, reason };
}

export function progressFor(lesson: Lesson, all: Attempt[], now: number) {
  const history = all.filter((a) => a.technique.lesson === lesson.id);
  const clean = history.filter(comfortable);
  const dates = new Set(clean.map((a) => dayStart(a.ts)));
  const days = dates.size;
  const last = history[0];
  const interval = [1, 3, 7, 14, 30][Math.min(4, Math.max(0, days - 1))]!;
  const overdue = clean.length ? daysBetween(clean[0]!.ts, now) - interval : -1;
  const retry =
    !!last &&
    (last.result === 'retry' ||
      last.trouble !== undefined ||
      last.technique.ease !== 'easy');
  const best = history.filter(
    (a) =>
      a.mode === 'timed' &&
      a.technique.ease === 'easy' &&
      a.result !== 'retry' &&
      a.trouble === undefined &&
      a.technique.onTime === lesson.exercise.steps.length
  );
  const bestTempo = Math.max(0, ...best.map((a) => a.bpm ?? 0));
  const target = lesson.exercise.bpm;
  let speed = target ? Math.max(36, Math.round(target * 0.75)) : 60;
  if (last && target) {
    const bpm = last.bpm ?? speed;
    speed = nextTempo(bpm, target, retry, last.mode === 'timed');
  }
  const control = lesson.studio ? controlPlan(lesson, history) : undefined;
  return {
    lesson,
    control,
    history,
    last,
    done: days > 0,
    days,
    bestTempo,
    speed: control?.speed ?? speed,
    overdue,
    retry,
  };
}
export type Progress = ReturnType<typeof progressFor>;
export function techniquePlan(
  rows: readonly SessionRow[],
  now: number,
  settings?: TechniqueState,
  from: Entry = 0
) {
  const all = attempts(rows, now);
  const progress = lessons.map((l) => progressFor(l, all, now));
  const completed = progress.filter((p) => p.done).length;
  const resume = progress
    .filter((p) => p.last && relevant(from, p.last.ts) && (!p.done || p.retry))
    .sort((a, b) => b.last!.ts - a.last!.ts)[0];
  const due = progress
    .filter((p) => p.overdue >= 0 && relevant(from, p.last?.ts))
    .sort((a, b) => b.overdue - a.overdue);
  const alreadyReviewed = progress.some(
    (p) =>
      p.days > 1 && p.history.some((a) => comfortable(a) && daysBetween(a.ts, now) === 0)
  );
  const latest = all[0];
  // One look back, then a step forward while there is something new to learn.
  const lookedBack =
    !!latest &&
    progress.some((p) => !p.done) &&
    all.some(
      (a) =>
        a.technique.lesson === latest.technique.lesson &&
        comfortable(a) &&
        dayStart(a.ts) < dayStart(latest.ts)
    );
  const review = alreadyReviewed || lookedBack ? undefined : due[0];
  const focus = settings?.focus;
  const pinned =
    focus && relevant(from, focus.since) && focus.since <= now
      ? progress.find(
          (p) =>
            p.lesson.studio &&
            p.lesson.id === focus.id &&
            !p.history.some((a) => a.ts >= focus.since && comfortable(a))
        )
      : undefined;
  const next =
    pinned ??
    resume ??
    review ??
    nextFrom(progress, from, (p) => !p.done) ??
    due[0] ??
    progress.slice(startIndex(from)).sort((a, b) => a.last!.ts - b.last!.ts)[0] ??
    progress.at(-1)!;
  const lab = all.find((a) => a.technique.lesson.startsWith('keys.'));
  const pause =
    (settings?.restAt !== undefined &&
      settings.restAt <= now &&
      daysBetween(settings.restAt, now) === 0) ||
    rows.some((r) =>
      r.studies?.some(
        (a) => a.technique?.ease === 'stop' && a.ts <= now && daysBetween(a.ts, now) === 0
      )
    );
  return {
    progress,
    pinned,
    all,
    completed,
    next,
    review,
    latest,
    lab: byId(lab?.technique.lesson),
    pause,
  };
}
export function saveAttempt(
  lesson: Lesson,
  data: RecordOfPlay,
  result: StudyAttempt['result'],
  mode: StudyAttempt['mode'],
  trouble: number | undefined,
  bpm: number,
  ms: number,
  ts: number
): Attempt {
  return {
    key: keyFor(lesson),
    ts,
    mode,
    bpm,
    ms,
    result: data.ease === 'easy' ? result : 'practice',
    trouble,
    technique: data,
  };
}
