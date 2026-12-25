import { works } from '../diploma/course.ts';
import { daysBetween, dayStart } from '../store/weeks.ts';
import { link, studies, studio, type Lesson } from './course.ts';
import type { Profile } from './observe.ts';

export const instruments = {
  fixed: 'Fixed touch or unsure',
  touch: 'Touch-sensitive · no pedal',
  full: 'Responsive piano with sustain pedal',
};
export type Instrument = keyof typeof instruments;
export const sources = { self: 'Me', listener: 'Listener', teacher: 'Teacher' };
export const results = {
  clear: 'It came through',
  faint: 'Hard to hear',
  forced: 'It sounded forced',
  uneasy: 'Felt uncomfortable',
};
export type Report = {
  ts: number;
  source: keyof typeof sources;
  result: keyof typeof results;
  instrument: Instrument;
  note: string;
  heard?: 0 | 1 | 'unsure';
};
export interface Review extends Report {
  id: string;
  mode: 'contrast' | 'return';
  choice: 0 | 1;
  intention: string;
  // Reference the exact idea carried through to the longer phrase.
  origin?: number;
  signals?: Profile[];
  audio?: string;
}
export interface Performance extends Report {
  song: string;
  intention: string;
  // Names the two completed studies by the times of their returns.
  returns: number[];
}
export type State = {
  active?: boolean;
  instrument?: Instrument;
  reviews?: Review[];
  performances?: Performance[];
};
export function suitable(topic: Lesson, piano: Instrument) {
  if (topic.skill === 'time') return Object.hasOwn(instruments, piano);
  if (topic.skill === 'pedal') return piano === 'full';
  return piano === 'touch' || piano === 'full';
}
export function requirement(t: Lesson) {
  return t.skill === 'time'
    ? 'Any piano with audible releases'
    : t.skill === 'pedal'
      ? 'A responsive piano with a sustain pedal'
      : 'A piano that responds to touch';
}
const order = (a: Report, b: Report) => b.ts - a.ts;
const valid = (r: Report) =>
  r.result === 'clear' && !!r.note.trim() && Object.hasOwn(sources, r.source);
const success = (t: Lesson, r: Review) =>
  valid(r) &&
  (r.heard === undefined || (r.source !== 'self' && r.heard === r.choice)) &&
  suitable(t, r.instrument) &&
  !!r.intention.trim() &&
  (r.choice === 0 || r.choice === 1);
function progress(topic: Lesson, state: State | undefined, now: number) {
  const history = (state?.reviews ?? [])
    .filter((r) => r.id === topic.id && r.ts <= now)
    .sort(order);
  const last = history[0];
  const contrasts = history.filter((r) => r.mode === 'contrast' && success(topic, r));
  const base = contrasts[0];
  const byTime = new Map(contrasts.map((r) => [r.ts, r]));
  const returns = history.filter((r) => {
    if (r.mode !== 'return' || r.origin === undefined || !success(topic, r)) return false;
    const earlier = byTime.get(r.origin);
    return (
      earlier &&
      r.choice === earlier.choice &&
      r.intention === earlier.intention &&
      daysBetween(earlier.ts, r.ts) > 0
    );
  });
  const check = returns.find((r) => r.origin === base?.ts);
  const fresh = !!base && daysBetween(base.ts, now) > 0;
  const rest = last?.result === 'uneasy' && dayStart(last.ts) === dayStart(now);
  const retry = !!last && last.result !== 'clear' && suitable(topic, last.instrument);
  const explore = !!last && !suitable(topic, last.instrument);
  const due = !!check && daysBetween(check.ts, now) >= 14;
  const done = !!check;
  const waiting = !!base && !fresh;
  const status = rest
    ? 'Rest today'
    : retry
      ? 'Refine'
      : waiting
        ? 'Return tomorrow'
        : due
          ? 'Refresh'
          : done
            ? 'Carried through'
            : fresh
              ? 'Longer phrase'
              : explore
                ? 'Try on piano'
                : 'Contrast';
  return {
    topic,
    history,
    last,
    base,
    check,
    returns,
    fresh,
    rest,
    retry,
    explore,
    due,
    done,
    waiting,
    status,
    href: link(topic),
  };
}
export type Progress = ReturnType<typeof progress>;
export const programmeUrl = (song: string) => studio + '&perform=' + song;
const lyrical = new Set(['mutopia-535', 'mutopia-484', 'mutopia-489', 'mutopia-288']);
export function planFor(state: State | undefined, now: number) {
  const all = studies.map((t) => progress(t, state, now));
  const projects = works.map((work) => {
    const pair = all.filter((p) => p.topic.song === work.id);
    const history = (state?.performances ?? [])
      .filter((r) => r.song === work.id && r.ts <= now)
      .sort(order);
    const ready = pair.length === 2 && pair.every((p) => p.done);
    const good = history.filter(
      (r) =>
        valid(r) &&
        r.instrument === 'full' &&
        r.intention.trim() &&
        pair.length === 2 &&
        r.returns?.length === pair.length &&
        pair.every((p, i) => p.returns.some((c) => c.ts === r.returns[i] && c.ts < r.ts))
    );
    const days = new Set(good.map((r) => dayStart(r.ts)));
    const teacher = good.some((r) => r.source === 'teacher');
    const done = days.size >= 2 && teacher;
    const rest =
      history[0]?.result === 'uneasy' && dayStart(history[0].ts) === dayStart(now);
    return {
      work,
      pair,
      ready,
      history,
      days: days.size,
      teacher,
      done,
      rest,
      waiting: days.has(dayStart(now)) && !done,
      kind: lyrical.has(work.id) ? 'Lyrical' : 'Dramatic',
      href: programmeUrl(work.id),
    };
  });
  const available = all.filter((p) => !p.rest && !p.waiting);
  const can = (p: Progress) => !state?.instrument || suitable(p.topic, state.instrument);
  const suggestion =
    available.find((p) => p.retry && can(p)) ??
    available.find((p) => p.fresh && !p.done && can(p)) ??
    available.find((p) => !p.last && can(p)) ??
    available.find((p) => !p.last) ??
    available.find((p) => !p.done && can(p)) ??
    available.find((p) => p.due && can(p)) ??
    available.find((p) => !p.done);
  const completed = all.filter((p) => p.done).length;
  const programmes = new Set(projects.filter((p) => p.done).map((p) => p.kind));
  const resting = all.some((p) => p.rest) || projects.some((p) => p.rest);
  const concert = resting
    ? undefined
    : projects
        .filter((p) => p.ready && !p.rest && !p.waiting && !programmes.has(p.kind))
        .sort((a, b) => b.days - a.days)[0];
  const next =
    resting || (concert && suggestion?.due && !suggestion.retry) ? undefined : suggestion;
  const finished = completed === all.length && programmes.size === 2;
  const latest = [
    ...all.flatMap((p) => (p.last ? [p.last] : [])),
    ...projects.flatMap((p) => p.history.slice(0, 1)),
  ].sort(order)[0];
  return {
    all,
    projects,
    completed,
    programmes,
    resting,
    next,
    concert,
    finished,
    latest,
    count: completed + programmes.size,
    total: all.length + 2,
    url: next?.href ?? concert?.href ?? studio,
    title:
      next?.topic.title ??
      concert?.work.name ??
      (resting ? 'Rest today' : finished ? 'Revisit a reading' : 'Return another day'),
  };
}
export type Plan = ReturnType<typeof planFor>;
export type Project = Plan['projects'][number];
export function adjustment(p: Progress) {
  if (p.rest)
    return 'Leave the keys for today. Ask your teacher about the movement before trying again.';
  if (p.last?.result === 'forced')
    return 'Halve the contrast. Keep the pulse and let the smaller change speak.';
  if (p.last?.result === 'uneasy')
    return 'Check the movement with a teacher. Only return when it feels easy.';
  if (p.explore && !p.done)
    return 'Keep this reading. Check it on the instrument it needs before counting it.';
  if (p.retry) return p.topic.repair;
  if (p.waiting)
    return 'Let it settle. Tomorrow, try a longer phrase before looking at your notes.';
  if (p.done && !p.due)
    return 'You carried the idea into a longer phrase. Listen for it in a complete performance.';
  if (p.fresh)
    return 'Start with a longer phrase today. See what comes back without a reminder.';
  return p.topic.isolate;
}
