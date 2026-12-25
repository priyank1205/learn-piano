import type { Settings, SessionRow } from '../store/types.ts';
import { dayStart } from '../store/weeks.ts';
import { sessionUrl, rooms, type Step } from '../live/path.ts';
import {
  locationOf,
  progress,
  qualifies,
  feedback,
  type Entry,
  type Project,
} from '../live/plan.ts';
import {
  complete,
  declined,
  endorsed,
  linkTo,
  normalized,
  rubric,
  weakness,
  type Review,
  type Forecast,
} from './rubric.ts';
import { current, freshMusic } from './transfer.ts';

export type Input = Pick<Settings, 'concert' | 'live' | 'technique'>;
export type Gate = {
  title: string;
  status: 'clear' | 'missing' | 'repair' | 'expired';
  reason: string;
  action: string;
  detail: string;
  href: string;
  label: string;
};
const day = (n: Entry) => dayStart(n.ts);
export const publicRun = (n: Entry) => n.step === 'group' || n.step === 'stage';
const broken = (n: Entry) =>
  n.outcome === 'stopped' || n.outcome === 'restart' || n.response?.heard === 'lost';
const firstByDay = (runs: Entry[]) => {
  // Sorted newest first. Keep the first attempt on each day, even if a
  // later repeat went better. A later breakdown can still put a hold on it.
  const days = new Map<number, Entry>();
  for (const n of runs) days.set(day(n), n);
  return [...days.values()];
};
export function canReview(n: Entry, now: number) {
  return (
    publicRun(n) &&
    n.ts > 0 &&
    n.ts <= now &&
    day(n) === dayStart(now) &&
    n.duration > 0 &&
    n.didTask &&
    n.outcome !== 'restart' &&
    n.outcome !== 'stopped'
  );
}
export function reviewFor(n: Entry, reviews: Review[], now: number) {
  return reviews
    .filter(
      (r) =>
        r.key === n.key &&
        r.run === n.ts &&
        r.ts >= n.ts &&
        r.ts <= now &&
        canReview(n, r.ts) &&
        complete(r)
    )
    .sort((a, b) => a.ts - b.ts)[0];
}
function drill(p: Project, step: Step) {
  return {
    action: rooms[step].title,
    detail: rooms[step].setup,
    label: 'Start rehearsal',
    href: sessionUrl(p.key, step),
  };
}
function recoveryGate(p: Project, history: Entry[], now: number) {
  const items = (['slip', 'blank', 'noise'] as const).map((step) => {
    const n = history.find(
      (n) => n.step === step && (step === 'slip' || n.mark === locationOf(p))
    );
    const status: Gate['status'] = !n
      ? 'missing'
      : !current(n.ts, now)
        ? 'expired'
        : qualifies(n)
          ? 'clear'
          : 'repair';
    return { step, n, status };
  });
  const missing =
    items.find((s) => s.status === 'repair') ?? items.find((s) => s.status !== 'clear');
  const step = missing?.step ?? 'blank';
  const opening = history.some((n) => current(n.ts, now) && qualifies(n));
  const gate: Gate = {
    title: 'Recover without restarting',
    status: missing?.status ?? 'clear',
    reason:
      items.filter((s) => s.status === 'clear').length +
      ' of 3 drills · ' +
      locationOf(p),
    ...drill(p, opening || missing?.status === 'repair' ? step : 'opening'),
  };
  if (missing?.status === 'repair') gate.detail = feedback(missing.n!);
  return { gate, items };
}
export function readiness(
  s: Input,
  rows: readonly SessionRow[],
  p: Project,
  now: number
) {
  const live = progress(s.live, p, now);
  const base = linkTo(p.key);
  const recovery = recoveryGate(p, live.history, now);
  const all = live.history.filter(publicRun);
  const recent = all.filter((n) => current(n.ts, now));
  const pair = firstByDay(recent).slice(0, 2);
  const first = pair[0];
  const latest = recent[0];
  const reviews = s.concert?.reviews ?? [];
  const reports = pair.map((n) => ({ n, r: reviewFor(n, reviews, now) }));
  const panel = reports.flatMap(({ r }) => (r ? [r] : []));
  const failure = recent.find((n) => broken(n) && pair.some((x) => day(x) === day(n)));
  const good = pair.filter((n) => qualifies(n) && n.duration > 0);
  const full = good.length === 2 && !failure;
  const waiting = !!latest && day(latest) === dayStart(now);
  const readyToPlay =
    live.history.some((n) => current(n.ts, now) && n.step === 'dress' && qualifies(n)) ||
    !!latest;
  const runs: Gate = {
    title: 'Two complete performances',
    status: failure
      ? 'repair'
      : full
        ? 'clear'
        : all.length && !recent.length
          ? 'expired'
          : 'missing',
    reason: failure
      ? feedback(failure)
      : good.length + ' of 2 days · First run for two or more listeners, with feedback.',
    ...drill(
      p,
      failure?.outcome === 'restart'
        ? 'blank'
        : failure
          ? 'dress'
          : readyToPlay
            ? 'group'
            : 'dress'
    ),
  };
  if (failure) runs.detail = feedback(failure);
  else if (first && !qualifies(first))
    runs.detail =
      'One audience response was missing. Ask someone in the room to answer just after your next performance.';
  const rejection = panel.find(declined);
  const practised =
    rejection &&
    s.concert?.repairs?.find(
      (a) =>
        a.key === p.key &&
        a.review === rejection.ts &&
        a.ts > rejection.ts &&
        a.ts <= now &&
        a.note?.trim()
    );
  const teacher = panel.some((r) => r.role === 'teacher');
  const distinct = new Set(panel.map((r) => normalized(r.by))).size === 2;
  const experts = panel.length === 2 && teacher && distinct && panel.every(endorsed);
  const invite = reports.find(({ n, r }) => !r && canReview(n, now));
  const weak = rejection && weakness(rejection);
  const tip = weak && rubric[weak];
  const expert: Gate = {
    title: 'Two independent opinions',
    status: rejection ? 'repair' : experts ? 'clear' : 'missing',
    reason: rejection
      ? rejection.by + ' · ' + rejection.place + ' · ' + rejection.advice
      : panel.some((r) => !r.piano)
        ? 'Arrange a check on a responsive piano with a sustain pedal.'
        : panel.some((r) => !endorsed(r))
          ? 'A reviewer couldn’t judge everything. Repeat with a clear view and sound.'
          : panel.length === 2 && !distinct
            ? 'The same reviewer heard both runs. Invite another specialist.'
            : panel.length === 2 && !teacher
              ? 'Include a piano teacher on the next run.'
              : panel.length +
                ' of 2 reviews · Two different people, including a teacher.',
    action:
      tip?.action ??
      (rejection
        ? 'Work on the reviewer’s suggestion'
        : invite
          ? 'Pass the screen to a reviewer'
          : 'Invite ' + (teacher ? 'another musician' : 'a piano teacher')),
    detail: rejection
      ? rejection.place + ' · ' + rejection.advice + (tip ? ' ' + tip.drill : '')
      : invite
        ? 'Ask someone who heard the entire performance to assess it before discussing it with you.'
        : 'On the next day, invite a teacher or performing pianist to hear the whole set alongside your listeners. They must review it that day.',
    label: rejection
      ? 'Work on this passage'
      : invite
        ? 'Start private review'
        : 'Plan a run',
    href: rejection
      ? base + '&focus'
      : invite
        ? base + '&review=' + invite.n.ts
        : sessionUrl(p.key, 'group'),
  };
  const fresh = freshMusic(s.concert?.readings ?? [], rows, now);
  const last = fresh.last;
  const unseen: Gate = {
    title: 'Play unfamiliar music',
    status: !last
      ? 'missing'
      : !fresh.valid
        ? 'expired'
        : last.passed
          ? 'clear'
          : 'repair',
    reason: !last
      ? 'One fresh Stage 9 paper or a teacher’s first-reading check.'
      : last.source + ' · ' + last.title,
    action:
      fresh.valid && !last?.passed ? 'Steady your first reading' : 'Try a fresh page',
    detail:
      fresh.valid && last && !last.passed
        ? last.cue + ' Practise on a different page before another test.'
        : 'Use a timed Stage 9 reading or unseen piece. On an acoustic piano, ask a teacher to select an unfamiliar page.',
    href: base + '&fresh',
    label: 'Choose a check',
  };
  const gates = [recovery.gate, runs, expert, unseen];
  const count = gates.filter((g) => g.status === 'clear').length;
  const supported = count === gates.length;
  const recital = !!p.order && new Set(p.order.map(normalized).filter(Boolean)).size >= 2;
  const advanced = supported && panel.every((r) => r.advanced);
  const repair = [expert, runs, recovery.gate, unseen].find((g) => g.status === 'repair');
  const verdict: Forecast['verdict'] = supported ? 'supported' : repair ? 'hold' : 'open';
  const title = supported
    ? advanced && recital
      ? 'Ready for this recital'
      : recital
        ? 'Supported for this set'
        : 'Supported for this piece'
    : repair
      ? 'More preparation needed'
      : 'No verdict yet';
  const stop =
    live.rest ||
    (!!s.technique?.restAt && dayStart(s.technique.restAt) === dayStart(now));
  const newRun = {
    ...drill(p, 'group'),
    action: 'Recheck the complete performance',
    detail:
      'Keep your change in the whole performance. Invite a separate listener and a specialist. The two most recent performance days must both be secure.',
  };
  const retried =
    failure &&
    live.history.some(
      (n) =>
        n.ts > failure.ts &&
        n.step === (failure.outcome === 'restart' ? 'blank' : 'dress') &&
        qualifies(n)
    );
  const todo = repair ?? gates.find((g) => g.status !== 'clear');
  const wait = stop || (!invite && waiting);
  const next = wait
    ? {
        action: stop
          ? 'Rest for today'
          : todo
            ? 'Next time · ' +
              (practised || (todo === runs && retried) ? newRun.action : todo.action)
            : 'Rest for today',
        detail: stop
          ? 'Come back when you feel ready. Your previous work is saved.'
          : tip && !practised
            ? tip.drill
            : 'Your first run is on record. Leave the next performance for a different day.',
        label:
          !stop && rejection && !practised ? 'Preview the exercise' : 'Review evidence',
        href: !stop && rejection && !practised ? base + '&focus' : base + '&evidence',
      }
    : invite
      ? {
          ...expert,
          action: 'Collect today’s independent review',
          detail:
            'Hand the screen to a teacher or experienced pianist who heard this whole performance.',
          href: base + '&review=' + invite.n.ts,
          label: 'Pass the screen',
        }
      : practised || (todo === runs && retried)
        ? newRun
        : (todo ?? {
            action: 'Test it in front of an audience',
            detail:
              'Play at a real event. Ask a listener and an independent specialist to respond separately. Compare their reports with today’s prediction.',
            label: 'Prepare live event',
            href: sessionUrl(p.key, 'stage'),
          });
  const reason =
    repair?.reason ??
    (supported
      ? advanced && recital
        ? 'Two specialists back this advanced programme. Keep the same works, order and conditions.'
        : advanced
          ? 'Two specialists support this work. A full recital needs its own assessment.'
          : 'Both reviewers support this engagement. Advanced concert level remains unconfirmed.'
      : count === 0
        ? 'Start with a short rehearsal. You’ll build up to two full performances with independent feedback.'
        : 'There’s more to check before making a call. Missing evidence isn’t a failed performance.');
  return {
    p,
    live,
    base,
    recovery,
    pair,
    latest,
    reports,
    panel,
    expert,
    advanced,
    recital,
    invite,
    rejection,
    practised,
    tip,
    fresh,
    unseen,
    gates,
    count,
    supported,
    verdict,
    title,
    next,
    reason,
    wait,
    waiting,
    stop,
    now,
  };
}
export type Plan = ReturnType<typeof readiness>;
export function forecast(
  s: Input,
  rows: readonly SessionRow[],
  p: Project,
  ts: number
): Forecast {
  const q = readiness(s, rows, p, ts - 1);
  return {
    version: 1,
    key: p.key,
    at: ts,
    days: q.pair.map((n) => n.ts),
    verdict: q.verdict,
    reason: q.reason,
  };
}
// Compare a prediction with the first following event on that day, never
// with the performances or ratings used to make it.
export function comparisons(q: Plan, reviews: Review[]) {
  return firstByDay(q.live.history.filter((n) => n.step === 'stage')).flatMap((n) => {
    const f = n.forecast;
    if (
      f?.version !== 1 ||
      f.key !== q.p.key ||
      f.at !== n.ts ||
      !f.days.every((t) => t < n.ts)
    )
      return [];
    const r = reviewFor(n, reviews, q.now);
    const observed =
      broken(n) || (r && declined(r))
        ? 'hold'
        : qualifies(n) && r && endorsed(r)
          ? 'supported'
          : 'open';
    const result =
      f.verdict === 'open'
        ? 'unrated'
        : observed === 'open'
          ? 'pending'
          : f.verdict === observed
            ? 'agreed'
            : observed === 'hold'
              ? 'optimistic'
              : 'cautious';
    return [{ n, f, r, observed, result } as const];
  });
}
