import type { Course } from '../curriculum/entry.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import type { Take } from '../daily/music.ts';
import type { ClipNote } from '../audio/index.ts';
import type { Settings, SessionRow } from '../store/types.ts';
import { daysBetween, dayStart } from '../store/weeks.ts';
import type { Step } from './skills.ts';

export const retainDays = 7;
export const refreshDays = 30;
export type Phase = 'retain' | 'transfer';
export type PageVisit = {
  stage: string;
  course: Course;
  phase: Phase;
  ts: number;
  item: string;
  song?: string;
  fingerprint: string;
  familiar?: boolean;
};
export type Proof = {
  page: PageVisit;
  title: string;
  accuracy: number;
  pulse: number;
  cue: string;
  take: Take;
  example?: { label: string; notes: ClipNote[] };
  // A first answer, ease report, creative decision or audible intention.
  criterion?: boolean;
  witness?: 'listener' | 'teacher';
  note?: string;
};

export function afterDays(now: number, days: number) {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
}

export function needsListener(course: Course, phase: Phase) {
  return phase === 'transfer' && (course === 'musicality' || course === 'improv');
}
export function thresholds(course: Course) {
  if (course === 'ear') return { notes: 0.85, pulse: 0.75 };
  if (course === 'technique') return { notes: 0.95, pulse: 0.9 };
  if (course === 'improv') return { notes: 1, pulse: 0.75 };
  return { notes: 0.9, pulse: 0.85 };
}
export function marksText(p: Proof) {
  const notes =
    p.page.course === 'improv'
      ? p.accuracy === 1
        ? 'Opening matched'
        : 'Check the opening'
      : Math.round(p.accuracy * 100) + '% notes';
  return notes + ' · ' + Math.round(p.pulse * 100) + '% on time';
}
export function passes(p: Proof) {
  const { course, phase } = p.page;
  const t = thresholds(course);
  return (
    !p.page.familiar &&
    !!p.take?.notes?.length &&
    p.take.assisted === false &&
    p.accuracy >= t.notes &&
    p.accuracy <= 1 &&
    p.pulse >= t.pulse &&
    p.pulse <= 1 &&
    (course === 'ear' || course === 'reading' || p.criterion === true) &&
    (!needsListener(course, phase) ||
      ((p.witness === 'listener' || p.witness === 'teacher') && !!p.note?.trim()))
  );
}

type Attempt = StudyAttempt & { proof: Proof };
export function proofHistory(
  settings: Settings,
  rows: readonly SessionRow[],
  now: number
) {
  // A page is used as soon as it is shown, even on an interrupted check.
  // The first reservation owns the page across courses, retries and stages.
  const pages = (settings.skillPages ?? [])
    .filter((p) => p.ts <= now)
    .toSorted((a, b) => a.ts - b.ts);
  const items = new Set<string>(),
    songs = new Set<string>(),
    music = new Set<string>();
  const reservations = new Map<number, PageVisit>();
  for (const p of pages) {
    if (
      !p.item ||
      !p.fingerprint ||
      items.has(p.item) ||
      music.has(p.fingerprint) ||
      (p.song && songs.has(p.song))
    )
      continue;
    items.add(p.item);
    music.add(p.fingerprint);
    if (p.song) songs.add(p.song);
    if (!p.familiar) reservations.set(p.ts, p);
  }
  const attempts = rows
    .flatMap((r) => r.studies ?? [])
    .filter(
      (a): a is Attempt =>
        !!a.proof &&
        a.ts <= now &&
        a.mode === 'timed' &&
        (a.result === 'pass' || a.result === 'retry')
    )
    .sort((a, b) => a.ts - b.ts);
  const results = new Map<number, Attempt>();
  for (const a of attempts) {
    const p = a.proof.page;
    const visit = reservations.get(p?.ts);
    if (
      !visit ||
      results.has(p.ts) ||
      p.ts > a.ts ||
      p.course !== visit.course ||
      p.stage !== visit.stage ||
      p.item !== visit.item ||
      p.phase !== visit.phase ||
      p.fingerprint !== visit.fingerprint ||
      p.song !== visit.song ||
      a.proof.take?.assisted ||
      !a.proof.take?.notes?.length
    )
      continue;
    results.set(p.ts, a);
  }
  return { pages: [...reservations.values()], results };
}

export function firstDistinct<T extends { ts: number }>(
  wins: T[],
  identify: (a: T) => string,
  count: number
) {
  const seen = new Set<string>();
  return wins.find((a) => seen.add(identify(a)).size >= count)?.ts;
}

export function confidence(
  course: Course,
  stage: string,
  band: Step[],
  history: ReturnType<typeof proofHistory>,
  now: number
) {
  const learned =
    band.length && band.every((s) => s.met && s.earned !== undefined)
      ? Math.max(...band.map((s) => s.earned!))
      : undefined;
  let retained: Attempt | undefined,
    transferred: Attempt | undefined,
    last: Attempt | undefined;
  let lastDay: number | undefined;
  const visits = history.pages.filter((p) => p.stage === stage && p.course === course);
  const attempts: Attempt[] = [];
  const opens = learned === undefined ? undefined : afterDays(learned, retainDays);
  for (const visit of visits) {
    if (opens === undefined || visit.ts < opens || dayStart(visit.ts) === lastDay)
      continue;
    lastDay = dayStart(visit.ts);
    const a = history.results.get(visit.ts);
    if (!a) continue;
    if (
      visit.phase === 'retain' &&
      (!retained || (daysBetween(retained.ts, visit.ts) >= refreshDays && !transferred))
    ) {
      retained = a.result === 'pass' && passes(a.proof) ? a : undefined;
    } else if (
      visit.phase === 'transfer' &&
      retained &&
      daysBetween(retained.ts, visit.ts) >= 1 &&
      (transferred || daysBetween(retained.ts, visit.ts) < refreshDays)
    ) {
      transferred = a.result === 'pass' && passes(a.proof) ? a : undefined;
    } else continue;
    last = a;
    attempts.push(a);
  }
  const setback = band.reduce((t, s) => Math.max(t, s.setback ?? 0), 0);
  if (retained && !transferred && daysBetween(retained.ts, now) >= refreshDays)
    retained = undefined;
  const revisit = !!transferred && setback > transferred.ts;
  const verified = !!transferred && !revisit;
  const phase: Phase = retained ? 'transfer' : 'retain';
  const due =
    opens === undefined
      ? undefined
      : Math.max(
          opens,
          lastDay === undefined ? 0 : afterDays(lastDay, 1),
          retained ? afterDays(retained.ts, 1) : 0,
          transferred && !revisit ? afterDays(transferred.ts, refreshDays) : 0,
          setback ? afterDays(setback, 1) : 0
        );
  const refresh = verified && now >= afterDays(transferred!.ts, refreshDays);
  const retry = revisit || (!!last && (!passes(last.proof) || last.result !== 'pass'));
  const ready = due !== undefined && now >= due;
  const status = retry
    ? 'Revisit'
    : refresh
      ? 'Refresh due'
      : verified
        ? 'Demonstrated'
        : !learned
          ? 'Learning'
          : retained
            ? 'Retained'
            : ready
              ? 'Check recall'
              : 'Learned';
  return {
    learned,
    retained,
    transferred,
    verified,
    refresh,
    retry,
    ready,
    phase,
    due,
    status,
    last,
    attempts,
    needsListener: needsListener(course, phase),
  };
}
export type Confidence = ReturnType<typeof confidence>;
