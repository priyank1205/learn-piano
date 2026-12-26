import { syllabus } from '../curriculum/syllabus.ts';
import { examAttempts, examPlan, type Paper } from '../exam/plan.ts';
import { completeScore, findWork, workUrl } from '../recital/programmes.ts';
import { trainingUrl } from '../performance/plan.ts';
import type { Take } from '../daily/music.ts';
import type { SongId } from '../song/catalog.ts';
import type { SessionRow, Settings } from '../store/types.ts';
import { counts, daysBetween, dayStart } from '../store/weeks.ts';
import type { Panel, Report } from './pilot.ts';
import type { Verdict } from './review.ts';

// Freeze the edition, hand, span and pulse. If a score changes, bump the
// version to keep its earlier checks separate.
function excerpt(id: SongId, from: number, to: number, bpm: number) {
  const work = findWork(id)!;
  return {
    work,
    selection: { ...completeScore(work), from, to },
    bpm,
    key: ['v1', id, from, to, bpm].join('/'),
    bars: 'Bars ' + from + '–' + to,
  };
}
export const targets = [
  excerpt('first-snow', 1, 4, 48),
  excerpt('ode-to-joy', 1, 4, 60),
  excerpt('minuet-in-g', 1, 4, 54),
  excerpt('mutopia-76', 1, 4, 60),
  excerpt('arabesque', 3, 6, 72),
  excerpt('mutopia-98', 1, 4, 66),
  excerpt('fur-elise', 17, 20, 80),
  excerpt('mutopia-511', 33, 36, 96),
  excerpt('mutopia-4', 12, 13, 48),
];
export type Target = (typeof targets)[number];
export type Method = 'midi' | 'self';
export type Recall = 'remembered' | 'partial' | 'needed' | 'rehearsed' | 'skip';
export const recallText: Record<Recall, string> = {
  remembered: 'Played it from memory',
  partial: 'Remembered part',
  needed: 'Needed the score',
  rehearsed: 'Already looked or played today',
  skip: 'Didn’t check',
};
export type Flow = 'steady' | 'hesitated' | 'stopped';
export const flowText: Record<Flow, string> = {
  steady: 'Played through steadily',
  hesitated: 'Hesitated but kept going',
  stopped: 'Stopped or restarted',
};
export interface Measurement {
  accuracy: number;
  pulse: number;
  skipped: boolean;
  bar?: number;
  cue: string;
  take: Take;
  shift: number;
  device: string;
  timingReliable: boolean;
}
export interface Check {
  id: string;
  ts: number;
  key: string;
  method: Method;
  elapsed: number;
  recall?: Recall;
  flow: Flow;
  reportedBar?: number;
  measured?: Measurement;
  memory?: Pick<Measurement, 'accuracy' | 'skipped'>;
  // The later take has an independent coin toss for blind feedback.
  reverse: boolean;
}
export interface Validation {
  checks?: Check[];
  feedback?: Record<string, Verdict>;
  panel?: Panel;
  reports?: Report[];
}
export const url = (stage: number, method: Method) =>
  '#/journey?progress&stage=' + (stage + 1) + '&method=' + method;
export const pct = (v: number) => Math.round(v * 100) + '%';
export const label = (ts: number) =>
  new Date(ts).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
export const dueDate = (ts: number) => {
  const d = new Date(dayStart(ts));
  d.setDate(d.getDate() + 7);
  return d.getTime();
};
export function latestCheck(state: Validation | undefined, now: number) {
  return state?.checks
    ?.filter((t) => t.ts <= now && targets.some((target) => target.key === t.key))
    .sort((a, b) => b.ts - a.ts)[0];
}
export function checkHistory(
  state: Validation | undefined,
  target: Target,
  method: Method,
  now: number
) {
  const eligible = (state?.checks ?? [])
    .filter(
      (t) =>
        t.key === target.key &&
        t.ts <= now &&
        t.method === method &&
        (method === 'self'
          ? !t.measured
          : !!t.measured?.take.notes.length && !t.measured.take.assisted)
    )
    .sort((a, b) => a.ts - b.ts);
  const history: Check[] = [];
  for (const t of eligible) {
    const last = history.at(-1);
    if (!last || t.ts >= dueDate(last.ts)) history.push(t);
  }
  const first = history[0],
    last = history.at(-1);
  const due = last ? dueDate(last.ts) : undefined;
  return { first, last, history, due, open: !due || now >= due };
}
export function practiceBetween(rows: readonly SessionRow[], from: number, to: number) {
  const seen = new Set<string>();
  const played = rows.filter((r) => {
    if (seen.has(r.id) || r.startTs <= from || !r.endTs || r.endTs > to || !counts(r))
      return false;
    seen.add(r.id);
    return true;
  });
  const daily = played.filter(
    (r) => r.daily && r.plannedBudgetMin && r.plannedBudgetMin > 0 && r.daily.activeMs > 0
  );
  return {
    days: new Set(played.map((r) => dayStart(r.startTs))).size,
    minutes: Math.round(played.reduce((sum, r) => sum + r.durationMin, 0)),
    sessions: daily.length,
    planned: daily.reduce((sum, r) => sum + r.plannedBudgetMin!, 0),
    actual: Math.round(daily.reduce((sum, r) => sum + r.daily!.activeMs, 0) / 60000),
  };
}
const ranks: Record<Flow, number> = { steady: 2, hesitated: 1, stopped: 0 };
export const reliable = (a: Measurement, b: Measurement) =>
  a.timingReliable && b.timingReliable && a.shift === b.shift && a.device === b.device;
export const meets = (m: Measurement) =>
  !m.skipped && m.accuracy >= 0.9 && m.pulse >= 0.85;
export function comparison(a: Check, b: Check) {
  if (a.key !== b.key || a.method !== b.method || b.ts < dueDate(a.ts)) return;
  const x = a.measured,
    y = b.measured;
  if (a.method === 'midi' && x && y) {
    const notes = Math.round(y.accuracy * 100) - Math.round(x.accuracy * 100);
    const pulse = reliable(x, y)
      ? Math.round(y.pulse * 100) - Math.round(x.pulse * 100)
      : undefined;
    const moves = [notes, ...(pulse === undefined ? [] : [pulse])];
    const title = y.skipped
      ? 'A bar went missing'
      : moves.some((n) => n > 0) && moves.some((n) => n < 0)
        ? 'A mixed result'
        : moves.every((n) => n === 0)
          ? 'Similar scores this time'
          : moves.some((n) => n > 0)
            ? notes > 0 && pulse && pulse > 0
              ? 'More accurate and steadier'
              : notes > 0
                ? 'More notes landed'
                : 'More notes landed on time'
            : notes < 0
              ? 'Fewer notes landed'
              : 'Fewer notes landed on time';
    return { title, notes, pulse };
  }
  if (a.method === 'self')
    return {
      title:
        a.flow === b.flow
          ? 'You reported the same flow'
          : ranks[b.flow] > ranks[a.flow]
            ? 'You reported a smoother run'
            : 'You reported more stops or hesitations',
    };
}
export function transfer(stage: number, rows: readonly SessionRow[], now: number) {
  const standing = examPlan(
    rows.filter((r) => r.startTs <= now),
    now
  ).stages[stage]!;
  function line(paper: Paper) {
    const tests = standing.attempts.filter(
      (a) => a.exam.paper === paper && a.mode !== 'guided' && a.exam.item
    );
    const last = tests.at(-1);
    const prior =
      last &&
      tests.find(
        (a) => a.exam.item !== last.exam.item && daysBetween(a.ts, last.ts) >= 7
      );
    const status = standing.status.find((s) => s.paper === paper)!;
    return {
      paper,
      last,
      prior,
      status,
      href:
        status.repair && !status.repair.ready
          ? status.repair.href
          : '#/exam?stage=' + standing.stage + (status.open ? '&paper=' + paper : ''),
    };
  }
  return [line('reading'), line('piece'), line('ear'), line('technique')];
}
// Both dates and the stage must match the personal check. Use the first
// independent draw that day, never a hand-picked best paper.
export function readingPair(
  stage: number,
  rows: readonly SessionRow[],
  now: number,
  first: Check,
  last: Check
) {
  if (last.ts < dueDate(first.ts)) return;
  const exams = examAttempts(rows, now).filter(
    (a) =>
      a.mode !== 'guided' &&
      a.exam.stage === syllabus[stage]!.id &&
      a.exam.paper === 'reading' &&
      a.exam.item
  );
  const before = exams.find((a) => daysBetween(first.ts, a.ts) === 0);
  const after = exams.find((a) => daysBetween(last.ts, a.ts) === 0);
  if (before && after && before.exam.item !== after.exam.item)
    return { start: before.exam.accuracy, final: after.exam.accuracy };
}

export function progressPlan(
  stage: number,
  method: Method,
  settings: Settings,
  rows: readonly SessionRow[],
  now: number
) {
  const target = targets[stage]!;
  const series = checkHistory(settings.validation, target, method, now);
  const { first, last } = series;
  const diff = first && last ? comparison(first, last) : undefined;
  const outside = transfer(stage, rows, now);
  const feedback = last && settings.validation?.feedback?.[last.id];
  const measured = last?.measured;
  const bar = measured?.bar ?? last?.reportedBar;
  const missed = (measured && !meets(measured)) || last?.flow !== 'steady';
  const needsRecall = last?.recall === 'needed' || last?.recall === 'partial';
  const practice =
    trainingUrl(target.selection, needsRecall ? 'memory' : 'repair') +
    '&programme=' +
    target.work.id +
    (needsRecall ? '&bar=' + target.selection.from : bar ? '&bar=' + bar : '');
  const next = feedback?.next
    ? { title: 'Try the feedback', text: feedback.next, href: practice }
    : needsRecall
      ? {
          title: 'Practise the memory start',
          text: 'Cover the score. Recall the first two changes, then add the rest of the bar.',
          href: practice,
        }
      : missed
        ? {
            title: bar ? 'Reconnect bar ' + bar : 'Smooth out the hesitation',
            text:
              (measured && !meets(measured) ? measured.cue : undefined) ??
              'Slow the join down. Play past the hesitation twice before returning to the phrase.',
            href: practice,
          }
        : method === 'midi' && outside[0]!.status.open
          ? {
              title: 'Try a fresh page',
              text: 'Check whether your timing holds on music you haven’t practised.',
              href: outside[0]!.href,
            }
          : {
              title: 'Play the whole piece',
              text: 'Keep the pulse through the joins without restarting.',
              href: workUrl(target.work),
            };
  return {
    stage,
    method,
    target,
    ...series,
    diff,
    feedback,
    outside,
    next,
    base: url(stage, method),
    practice: first && practiceBetween(rows, first.ts, diff ? last!.ts : now),
    reading: first && last && readingPair(stage, rows, now, first, last),
  };
}
export type ProgressPlan = ReturnType<typeof progressPlan>;
