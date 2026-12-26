import { pieceAttempts, pieceProgress, stepNames, WHOLE } from '../lesson/progress.ts';
import type { PiecePick } from '../lesson/today.ts';
import type { Selection } from '../portfolio/capture.ts';
import { courses } from '../song/course/plan.ts';
import type { Settings, SessionRow } from '../store/types.ts';
import { dayStart, daysBetween } from '../store/weeks.ts';
import { chapters, sectionAt, works, workFor, type Work } from './course.ts';

export interface Hearing {
  ts: number;
  id: string;
  source: 'self' | 'listener' | 'teacher';
  // Each answer describes the same uninterrupted, unassisted performance.
  flow: boolean;
  ease: boolean;
  sound: boolean;
  note: string;
  bar?: number;
  minutes?: number;
  take?: string;
}
export interface DiplomaState {
  active?: boolean;
  reviews?: Hearing[];
  intentions?: Record<string, string>;
}
export const recital = 'programme';
export const recitalTitle = 'Diploma · Six-work recital';
export const programme = [
  'mutopia-596',
  'mutopia-1211',
  'mutopia-489',
  'mutopia-535',
  'mutopia-1277',
  'mutopia-743',
].map((id) => workFor(id)!);
export const whole = (w: Work, compact = true): Selection => ({
  song: w.id,
  full: true,
  compact,
  part: 'together',
  from: 1,
  to: courses[w.id].bars,
});
export const clear = (h: Hearing) => h.flow && h.ease && h.sound && !!h.note.trim();
export function hearings(id: string, log: Hearing[], now: number) {
  const final = id === recital;
  const history = log
    .filter((h) => h.id === id && h.ts <= now)
    .sort((a, b) => b.ts - a.ts);
  const strong = history.filter(
    (h) => clear(h) && (!final || (!!h.minutes && h.minutes > 0 && h.source !== 'self'))
  );
  const days = new Set(strong.map((h) => dayStart(h.ts)));
  const teacher = strong.some((h) => h.source === 'teacher');
  const heard = final ? teacher : strong.some((h) => h.source !== 'self');
  const last = history[0];
  const passed = days.size >= 2 && heard;
  const today = days.has(dayStart(now));
  return { history, last, days: days.size, teacher, heard, passed, today };
}
export function diplomaPlan(
  settings: Pick<Settings, 'diploma'>,
  rows: readonly SessionRow[],
  now: number
) {
  const log = settings.diploma?.reviews ?? [];
  const attempts = pieceAttempts(rows).filter((a) => a.piece?.diploma);
  const pieces = works.map((work) => {
    const score = pieceProgress(work, attempts, now);
    const runs = hearings(work.id, log, now);
    const last = runs.last;
    // An in-person teacher can check a reading on an acoustic piano. This
    // never awards MIDI passes or changes ordinary library lesson progress.
    const prepared = score.passed || runs.teacher;
    const done = prepared && runs.passed;
    const repair = last && !clear(last) ? last : undefined;
    const focus = repair ? sectionAt(work, repair.bar ?? work.recover) : undefined;
    const due = done && !!last && (!!repair || daysBetween(last.ts, now) >= 14);
    const pending = prepared && !done && !repair && runs.today && runs.days === 1;
    const next = focus ?? score.next.section;
    const status = repair
      ? 'Revisit bar ' + (repair.bar ?? work.recover)
      : done
        ? due
          ? 'Refresh'
          : 'Ready'
        : pending
          ? 'Return another day'
          : prepared
            ? runs.days && !runs.heard
              ? 'Play for a listener'
              : 'Performance check'
            : score.attempts.length
              ? score.ready + ' / ' + score.own + ' sections'
              : score.own + ' sections';
    return {
      work,
      score,
      runs,
      prepared,
      done,
      repair,
      focus,
      next,
      pending,
      due,
      status,
    };
  });
  const parts = chapters.map((c) => ({
    ...c,
    pieces: pieces.filter((p) => c.works.includes(p.work)),
  }));
  const chapter = parts.find((c) => c.pieces.some((p) => !p.done));
  const next =
    chapter?.pieces.find((p) => !p.done && !p.pending) ??
    chapter?.pieces.find((p) => !p.done);
  const count = pieces.filter((p) => p.done).length;
  const final = hearings(recital, log, now);
  const due = pieces
    .filter((p) => p.due)
    .sort((a, b) => a.runs.last!.ts - b.runs.last!.ts)[0];
  return {
    pieces,
    parts,
    chapter,
    next,
    count,
    final,
    due,
    finished: !next && final.passed,
  };
}
export type Programme = ReturnType<typeof diplomaPlan>;
export type WorkProgress = Programme['pieces'][number];

/** A short return to a previous concert work, or the current section.
 * A short session never demands an entire long movement. */
export function diplomaPick(
  settings: Pick<Settings, 'diploma' | 'technique'>,
  rows: readonly SessionRow[],
  now: number,
  long = false
): PiecePick | undefined {
  if (!settings.diploma?.active) return;
  const paused = (ts?: number) =>
    ts !== undefined && ts <= now && daysBetween(ts, now) === 0;
  if (
    paused(settings.technique?.restAt) ||
    rows.some((r) => r.studies?.some((a) => a.technique?.ease === 'stop' && paused(a.ts)))
  )
    return;
  const { next, due } = diplomaPlan(settings, rows, now);
  const last = rows
    .flatMap((r) => r.studies ?? [])
    .findLast((a) => a.piece?.diploma && a.ts <= now);
  if (
    !long &&
    last &&
    rows.filter((r) => r.startTs <= now && r.daily?.coach?.outcome).at(-1)?.daily?.coach
      ?.tune?.diploma
  )
    return;
  const p =
    due && (!next || next.pending || last?.piece?.id !== due.work.id) ? due : next;
  if (!p || p.pending || (p.repair && !p.repair.ease && paused(p.repair.ts))) return;
  const { work, prepared, score, focus } = p;
  const landmark = sectionAt(work, work.recover)!;
  const section =
    focus ??
    (prepared ? landmark : (score.next.section ?? (long ? undefined : landmark)));
  const reason = focus
    ? 'Revisit bar ' + (p.repair?.bar ?? work.recover) + '. ' + focus.look
    : prepared || (!score.next.section && section)
      ? 'Start here without a run-up. Then return to Diploma for a whole take.'
      : section
        ? section.title + ' · ' + stepNames[score.next.next]
        : 'Join the sections in one complete take.';
  return {
    id: work.id,
    diploma: true,
    title: work.name,
    focusBar: focus
      ? (p.repair?.bar ?? work.recover)
      : prepared || (!score.next.section && section)
        ? work.recover
        : undefined,
    section: section?.id ?? WHOLE,
    reason,
    review: p.done,
  };
}

export function diplomaProject(query: URLSearchParams) {
  const work = workFor(query.get('diploma'));
  if (!work) return;
  const selection = whole(work, query.get('edition') !== 'written');
  return {
    selection,
    goal: work.question,
    back: '#/diploma?work=' + work.id + '&step=perform',
    place: {
      song: work.id,
      bar: 1,
      side: undefined,
      full: true,
      compact: selection.compact,
    },
  };
}
