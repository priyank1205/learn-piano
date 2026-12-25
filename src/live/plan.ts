import { piece, isSong, type SongId } from '../song/catalog.ts';
import { isCourse, courses } from '../song/course/plan.ts';
import { dayStart, daysBetween } from '../store/weeks.ts';
import {
  audience,
  heard,
  needsMark,
  outcomes,
  rooms,
  steps,
  wholeRun,
  type Step,
  type Feeling,
} from './path.ts';

export type Project = {
  key: string;
  title: string;
  song?: SongId;
  bars?: number;
  bar?: number;
  landmark: string;
  intention: string;
  date?: string;
  occasion?: string;
  order?: string[];
};
export function library(song: SongId): Project {
  const c = isCourse(song) ? courses[song] : undefined;
  const bars = c?.bars ?? piece(song).bars.length;
  const section = c?.chapters.find((s) => s.start > 1 && s.start < bars);
  return {
    key: song,
    song,
    title: piece(song).title,
    bars,
    bar: section?.start ?? Math.max(2, Math.floor(bars / 2) + 1),
    landmark: section?.title ?? 'The second phrase',
    intention:
      song === 'fur-elise'
        ? 'Let the opening sound like a quiet question.'
        : 'Let the listener follow one singing line.',
  };
}
export function personal(title: string) {
  return 'own:' + title.toLowerCase().trim().replace(/\s+/g, ' ');
}
export const locationOf = (p: Project) =>
  p.bar ? 'bar ' + p.bar + (p.landmark ? ' · ' + p.landmark : '') : p.landmark;
export type Response = {
  source: 'listener' | 'teacher';
  heard: keyof typeof heard;
  note: string;
};
export type Entry = {
  key: string;
  step: Step;
  ts: number;
  duration: number;
  mark: string;
  intention: string;
  before: Feeling;
  after?: Feeling;
  outcome: keyof typeof outcomes;
  didTask: boolean;
  response?: Response;
  note?: string;
  take?: string;
  // Optional observation on a MIDI cold start. Unavailable on a different edition.
  checked?: boolean;
  forecast?: import('../concert/rubric.ts').Forecast;
};
export type State = {
  active?: boolean;
  current?: string;
  projects?: Project[];
  entries?: Entry[];
};
export function selected(state: State | undefined, raw?: string | null, goal?: SongId) {
  const key = raw ?? state?.current;
  return (
    state?.projects?.find((p) => p.key === key) ??
    library(isSong(key) ? key : isSong(goal) ? goal : 'fur-elise')
  );
}
export function listener(r?: Response) {
  return (
    !!r &&
    (r.source === 'listener' || r.source === 'teacher') &&
    Object.hasOwn(heard, r.heard) &&
    !!r.note?.trim()
  );
}
export function qualifies(n: Entry) {
  if (
    !n.didTask ||
    !Object.hasOwn(rooms, n.step) ||
    !Object.hasOwn(outcomes, n.outcome) ||
    n.outcome === 'restart' ||
    n.outcome === 'stopped' ||
    !n.intention?.trim()
  )
    return false;
  if (needsMark(n.step) && (!n.mark?.trim() || n.checked === false)) return false;
  if (n.step === 'slip' && n.outcome === 'rejoined') return false;
  if (audience(n.step) && (!listener(n.response) || n.response?.heard === 'lost'))
    return false;
  return true;
}
export function feedback(n: Entry) {
  if (n.outcome === 'stopped')
    return 'You can stop here for today. When you come back, play only a phrase you trust.';
  if (n.checked === false)
    return 'The first keys differed from this edition. Check the landmark, or try without the MIDI check if you use a different score.';
  if (n.outcome === 'restart')
    return (
      'Practise starting at ' +
      n.mark +
      '. Next time, skip ahead to that place instead of returning to the opening.'
    );
  if (!n.didTask) return rooms[n.step].retry;
  if (n.response?.heard === 'lost')
    return 'Start just before the place your listener noticed. Play across it once, keeping the pulse underneath.';
  if (audience(n.step) && !listener(n.response))
    return 'Keep this as experience. Invite one listener to share a moment at the next performance.';
  if (!qualifies(n)) return rooms[n.step].retry;
  if (n.outcome === 'recovered' || n.outcome === 'rejoined')
    return 'You found your way back. Remember what helped you return to the music.';
  if (n.before !== 'steady')
    return 'You played with nerves present. Keep the preparation that helped you begin.';
  return 'Keep the same opening ritual next time. Let the ending settle before you move.';
}
export function calendar(date: string | undefined, now: number) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  const target = new Date(date + 'T00:00:00').getTime();
  if (Number.isFinite(target)) return daysBetween(now, target);
}
export function progress(state: State | undefined, p: Project, now: number) {
  const history = (state?.entries ?? [])
    .filter(
      (n) => n.key === p.key && n.ts > 0 && n.ts <= now && Object.hasOwn(rooms, n.step)
    )
    .sort((a, b) => b.ts - a.ts);
  const latest = history[0];
  const checks = steps.map((step) => {
    const runs = history.filter((n) => n.step === step);
    const days = new Set(runs.filter(qualifies).map((r) => dayStart(r.ts)));
    const need = step === 'stage' ? 2 : 1;
    return {
      step,
      days: days.size,
      need,
      done: days.size >= need,
      waiting: days.size < need && days.has(dayStart(now)),
      last: runs[0],
    };
  });
  const count = checks.reduce((n, s) => n + Math.min(s.days, s.need), 0);
  const total = steps.length + 1;
  const last = checks.at(-1)!;
  const remaining = calendar(p.date, now);
  const practice = checks.find((x) => !x.done && !x.waiting)?.step;
  const retry = latest && !qualifies(latest) ? latest : undefined;
  const today = !!latest && dayStart(latest.ts) === dayStart(now);
  const rest = today && latest?.outcome === 'stopped';
  let next: Step | undefined = practice;
  if (retry) {
    next =
      retry.outcome === 'restart' && wholeRun(retry.step)
        ? 'blank'
        : retry.outcome === 'stopped'
          ? 'opening'
          : retry.step;
  } else if (!practice && latest && daysBetween(latest.ts, now) >= 14) next = 'dress';
  // Never ask for a second performance on the day of an event. A missing
  // response is a reason to ask next time, not to repeat the concert.
  const playedToday = !!last.last && dayStart(last.last.ts) === dayStart(now);
  const eventToday = remaining === 0 && !playedToday && !rest;
  if (eventToday) next = 'stage';
  if (rest || (playedToday && (latest?.step === 'stage' || next === 'stage')))
    next = undefined;
  const runs = history.filter((n) => wholeRun(n.step));
  const recent = runs.slice(0, 5);
  const recovered = runs.filter(
    (n) => n.didTask && (n.outcome === 'recovered' || n.outcome === 'rejoined')
  ).length;
  return {
    p,
    history,
    checks,
    latest,
    rest,
    today,
    next,
    retry,
    count,
    total,
    remaining,
    eventToday,
    playedToday,
    done: count === total,
    title: next
      ? rooms[next].title
      : rest
        ? 'Rest for today'
        : playedToday && count < total
          ? 'Return another day'
          : 'Return to the stage',
    days: last.days,
    waiting: last.waiting,
    recent,
    recovered,
    reminders: history.filter((n) => n.note && qualifies(n)),
    runs,
  };
}
export type Progress = ReturnType<typeof progress>;
