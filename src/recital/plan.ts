import { compactScore } from '../keyboard/range.ts';
import {
  firstRecital,
  isStageSong,
  piecePlan,
  stagePieceUrl,
  stageProgress,
} from '../curriculum/stagePiece.ts';
import { pieceUrl, taughtPiece } from '../lesson/pieces/index.ts';
import { pieceAttempts, pieceProgress } from '../lesson/progress.ts';
import { isCourse, courses } from '../song/course/plan.ts';
import { repertoire } from '../song/score.ts';
import { songUrl, type SongId } from '../song/catalog.ts';
import type { Performance } from '../portfolio/capture.ts';
import { selectionKey } from '../portfolio/focus.ts';
import type { Settings, SessionRow } from '../store/types.ts';
import { dayStart, daysBetween } from '../store/weeks.ts';
import {
  completeScore,
  findWork,
  programmes,
  recallScore,
  stageFor,
  workUrl,
  type Work,
} from './programmes.ts';

export type Aspect = 'flow' | 'ease' | 'sound' | 'shape' | 'pedal';
export type Source = 'self' | 'listener' | 'teacher';
export interface Review {
  id: SongId;
  ts: number;
  source: Source;
  take?: string;
  intention: string;
  checks: Partial<Record<Aspect, boolean>>;
  recalled: boolean;
  independent?: boolean;
  note: string;
  bar?: number;
}
export interface Intention {
  ts: number;
  text: string;
}
export interface RecitalState {
  intentions?: Partial<Record<SongId, Intention>>;
  reviews?: Review[];
}

export function aspects(w: Work): Aspect[] {
  return ['flow', 'ease', 'sound', 'shape', ...(w.pedal ? ['pedal' as const] : [])];
}
export function firstGap(w: Work, r: Review) {
  if (r.checks.ease === false) return 'ease';
  return aspects(w).find((a) => r.checks[a] !== true);
}
export const requiredSource = (stage: number): Source =>
  stage >= 7 ? 'teacher' : stage >= 3 ? 'listener' : 'self';
export const sourceText = {
  self: 'My own review',
  listener: 'Listener feedback',
  teacher: 'Teacher feedback',
};

// captureTimed guarantees coverage of every sounding bar before it writes
// onTime. A free recital, even one saved after a partial run, has no onTime.
export function matchesTake(w: Work, t: Performance) {
  if (
    !t.recital ||
    t.source !== 'midi' ||
    !t.timed ||
    t.take.assisted ||
    !t.take.notes.length ||
    !t.trace.changes ||
    t.trace.onTime === undefined ||
    selectionKey(t.selection) !== selectionKey(completeScore(w, t.selection.compact))
  )
    return false;
  const played = new Set(t.trace.bars);
  for (let bar = 1; bar <= w.bars; bar++) if (!played.has(bar)) return false;
  return true;
}

function preparation(w: Work, rows: readonly SessionRow[], now: number) {
  const id = w.id;
  if (isStageSong(id)) {
    const p = stageProgress(
      id,
      rows,
      now,
      [],
      id === 'first-snow' ? firstRecital : piecePlan(id)
    );
    return {
      url: stagePieceUrl(id) + '&programme',
      learned: p.passed,
      started: p.started,
    };
  }
  if (!isCourse(id)) {
    const p = repertoire(rows, id);
    return {
      url: songUrl(id),
      learned: p.takes.some((t) => t.correct && !t.take.assisted && t.ts <= now),
      started: p.completed.size > 0,
    };
  }
  if (w.independent)
    return { url: workUrl(w) + '&score', learned: false, started: false };
  const set = taughtPiece(id);
  // Extra library works use the same whole-take rule as their automatic
  // lessons. Their section maps are loaded only in the lesson itself.
  const p = pieceProgress(
    set ?? {
      id,
      tempo: courses[id].tempo,
      sections: [],
      keyboard: '',
      intro: '',
      order: '',
    },
    pieceAttempts(rows),
    now
  );
  return { url: pieceUrl(id), learned: p.passed, started: !!p.attempts.length };
}
export function workPlan(
  w: Work,
  settings: Pick<Settings, 'recital'>,
  rows: readonly SessionRow[],
  now: number
) {
  const index = stageFor(w);
  const log = settings.recital;
  const intent = log?.intentions?.[w.id];
  const plan = intent && intent.ts <= now && intent.text.trim() ? intent : undefined;
  const prep = preparation(w, rows, now);
  const rehearsals = rows
    .flatMap((r) => (r.startTs <= now ? (r.studies ?? []) : []))
    .filter((a) => a.ts <= now);
  const takes = rehearsals
    .flatMap((a) =>
      a.performance && a.performance.ts <= now && matchesTake(w, a.performance)
        ? [a.performance]
        : []
    )
    .sort((a, b) => b.ts - a.ts);
  const seen = new Set<string>();
  // Date a review by when the performance happened, even if the learner
  // comes back to listen and add feedback days later.
  const history = (log?.reviews ?? [])
    .filter((r) => r.id === w.id && r.ts <= now)
    .sort((a, b) => b.ts - a.ts)
    .flatMap((r) => {
      const take = r.take
        ? takes.find((t) => t.id === r.take && t.ts <= r.ts)
        : undefined;
      if (r.take && (!take || seen.has(r.take))) return [];
      if (r.take) seen.add(r.take);
      const ts = take?.ts ?? r.ts;
      const gap = firstGap(w, r);
      const ok =
        !gap &&
        !!r.note.trim() &&
        !!r.intention.trim() &&
        (!w.independent || (!!plan && plan.ts < ts && r.independent === true));
      return [{ r, ts, take, gap, ok }];
    })
    .sort((a, b) => b.ts - a.ts);
  const fresh = takes.find(
    (t) =>
      t.ts > (history[0]?.ts ?? 0) &&
      !seen.has(t.id) &&
      (!w.independent || (plan && t.ts > plan.ts))
  );
  const passed = history.filter((h) => h.ok);
  const days = new Set(passed.map((h) => dayStart(h.ts)));
  const today = days.has(dayStart(now));
  const source = requiredSource(index);
  const heard = passed.some(
    ({ r }) =>
      source === 'self' ||
      r.source === 'teacher' ||
      (source === 'listener' && r.source === 'listener')
  );
  const memoryKeys = [true, false].map((c) => selectionKey(recallScore(w, c)));
  const memory = rehearsals.some(
    (a) =>
      a.rehearsal?.kind === 'memory' &&
      a.result === 'pass' &&
      a.mode === 'independent' &&
      a.rehearsal.clean &&
      !a.rehearsal.assisted &&
      a.rehearsal.start === 0 &&
      a.rehearsal.length > 0 &&
      memoryKeys.includes(selectionKey(a.rehearsal.selection)) &&
      (!w.independent || (plan && a.ts > plan.ts))
  );
  const recalled = memory || passed.some((h) => h.r.recalled);
  const done = days.size >= 2 && heard && recalled;
  const last = history[0];
  const fix = last && !last.ok ? last : undefined;
  const rest = !!fix && fix.r.checks.ease === false && daysBetween(fix.ts, now) === 0;
  const repairs = fix
    ? rehearsals
        .filter(
          (a) =>
            a.ts > fix.ts &&
            a.rehearsal?.kind === 'repair' &&
            a.rehearsal.selection.song === w.id &&
            a.rehearsal.bar === (fix.r.bar ?? w.restart) &&
            a.rehearsal.selection.part === completeScore(w).part &&
            a.rehearsal.selection.full === isCourse(w.id)
        )
        .sort((a, b) => b.ts - a.ts)
    : [];
  const repaired =
    repairs.length >= 2 && repairs.slice(0, 2).every((a) => a.rehearsal?.clean);
  const pending = !done && days.size === 1 && today && !fix && !fresh && recalled;
  const refresh = done && !!last && daysBetween(last.ts, now) >= 14;
  const learned = prep.learned || !!last || !!fresh;
  const status = rest
    ? 'Rest today'
    : fresh
      ? 'Review your take'
      : repaired
        ? 'Try the whole piece'
        : fix
          ? 'Revisit bar ' + (fix.r.bar ?? w.restart)
          : done
            ? refresh
              ? 'Refresh'
              : 'Performance ready'
            : w.independent && !plan
              ? 'Plan your study'
              : !learned && !plan
                ? prep.started
                  ? 'Continue learning'
                  : 'Learn the piece'
                : !days.size
                  ? 'First performance'
                  : !recalled
                    ? 'Try from memory'
                    : pending
                      ? 'Return another day'
                      : !heard
                        ? source === 'teacher'
                          ? 'Play for a teacher'
                          : 'Play for a listener'
                        : 'Play it again';
  return {
    w,
    index,
    prep,
    plan,
    learned,
    takes,
    fresh,
    history,
    days: days.size,
    source,
    heard,
    memory,
    recalled,
    done,
    last,
    fix,
    repaired,
    rest,
    pending,
    refresh,
    status,
  };
}
export type WorkPlan = ReturnType<typeof workPlan>;
export function programmePlan(
  index: number,
  settings: Pick<Settings, 'recital'>,
  rows: readonly SessionRow[],
  now: number
) {
  const programme = programmes[index]!;
  const pieces = programme.works.map((w) => workPlan(w, settings, rows, now));
  const count = pieces.filter((p) => p.done).length;
  const available = pieces.filter((p) => !p.rest && !p.pending);
  const next =
    available.find((p) => p.fix || (!p.done && p.fresh)) ??
    available.find((p) => !p.done && p.days) ??
    available.find((p) => !p.done && (p.learned || p.prep.started || p.plan)) ??
    available.find((p) => !p.done) ??
    pieces.find((p) => !p.done) ??
    available.find((p) => p.refresh);
  return { ...programme, index, pieces, next, count, done: count === pieces.length };
}
export type Programme = ReturnType<typeof programmePlan>;

// A performance can fall due after the lesson path has moved forward.
// Offer just one invitation and leave the short daily session intact.
export function nextPerformance(
  settings: Settings,
  rows: readonly SessionRow[],
  now: number,
  stage: number
) {
  if (settings.technique?.restAt && daysBetween(settings.technique.restAt, now) === 0)
    return;
  const started = new Set(
    (settings.recital?.reviews ?? []).filter((r) => r.ts <= now).map((r) => r.id)
  );
  const pool = programmes
    .flatMap((p, i) =>
      p.works.filter((w) => started.has(w.id) || i === stage || i === stage - 1)
    )
    .map((w) => workPlan(w, settings, rows, now))
    .filter((p) => !p.rest && !p.pending);
  return (
    pool.find((p) => p.fix) ??
    pool.find((p) => !p.done && p.days) ??
    pool.find((p) => !p.done && p.learned) ??
    pool.find(
      (p) =>
        !p.done &&
        p.w.id === 'first-snow' &&
        stageProgress('first-snow', rows, now).passed
    ) ??
    pool.find((p) => p.refresh)
  );
}

// Keep full performances outside the practice clock. A marked join or a
// short recall can occupy the existing rehearsal slot between skill days.
export function programmeRehearsal(
  settings: Settings,
  rows: readonly SessionRow[],
  now: number
): import('../performance/plan.ts').Request | undefined {
  const reviews = settings.recital?.reviews;
  if (!reviews?.length || settings.diploma?.active) return;
  const latest = rows.findLast((r) => r.daily && r.startTs <= now);
  if (latest?.daily?.coach?.rehearsal || latest?.studies?.some((a) => a.rehearsal))
    return;
  const seen = new Set<SongId>();
  for (const entry of reviews.filter((r) => r.ts <= now).sort((a, b) => b.ts - a.ts)) {
    if (seen.has(entry.id) || (settings.songGoal && entry.id !== settings.songGoal))
      continue;
    seen.add(entry.id);
    const w = findWork(entry.id);
    if (!w) continue;
    const p = workPlan(w, settings, rows, now);
    if (!p.last || p.rest || p.repaired || daysBetween(p.last.ts, now) > 14 || p.fresh)
      continue;
    const bar = p.fix?.r.bar ?? w.restart;
    if (!p.fix && (p.recalled || !p.days)) continue;
    if (bar < 1 || bar > w.bars || !Number.isInteger(bar)) continue;
    const kind = p.fix ? 'repair' : 'memory';
    const previous = rows
      .flatMap((r) => r.studies ?? [])
      .filter(
        (a) =>
          a.ts >= p.last!.ts &&
          a.ts <= now &&
          a.rehearsal?.selection.song === w.id &&
          a.rehearsal.bar === bar &&
          a.rehearsal.kind === kind
      );
    if (
      previous.some((a) => daysBetween(a.ts, now) === 0) ||
      previous.filter((a) => a.rehearsal?.clean).length >= 2
    )
      continue;
    const selection = p.fix
      ? {
          ...completeScore(w, compactScore(settings)),
          from: Math.max(1, bar - 1),
          to: Math.min(w.bars, bar + 1),
        }
      : recallScore(w, compactScore(settings));
    return { kind, bar, selection, pinned: true };
  }
}
