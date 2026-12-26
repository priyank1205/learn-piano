import type { Preferences } from './lesson.ts';
import type { Concern, Observations, Spot } from './diagnosis.ts';
import type { Settings } from '../store/types.ts';
import { sizeOf } from '../keyboard/range.ts';

export type Outcome = 'retry' | 'simplified' | 'rejoined' | 'retained' | 'listen';
export type Check = {
  created: number;
  spot: Spot;
  ts: number;
  due?: number;
  outcome: Outcome;
  strategy: number;
  tries: number;
  heard?: Observations;
};
export function nextDay(ts: number) {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
}

function matches(c: Check, spot: Spot) {
  return (
    c.spot.key === spot.key && c.spot.focus === spot.focus && c.spot.kind === spot.kind
  );
}
export function latest(prefs: Preferences | undefined, spot: Spot, now: number) {
  return prefs?.checks?.find((c) => c.ts <= now && matches(c, spot));
}
export function remember(
  prefs: Preferences | undefined,
  spot: Spot,
  strategy: number,
  outcome: Outcome,
  ts: number,
  heard?: Observations
): Preferences {
  const old = latest(prefs, spot, ts);
  // Simple repeats on the day cannot stand in for recall after a break.
  const retained =
    outcome === 'retained' && old?.outcome === 'rejoined' && !!old.due && old.due <= ts;
  const result = outcome === 'retained' && !retained ? 'rejoined' : outcome;
  const check: Check = {
    created: old?.created ?? ts,
    spot,
    ts,
    strategy,
    tries: (old?.tries ?? 0) + 1,
    outcome: result,
    heard: heard ?? old?.heard,
    due: result === 'retained' || result === 'listen' ? undefined : nextDay(ts),
  };
  const other = (prefs?.checks ?? []).filter((c) => !matches(c, spot));
  // Keep only the compact outcome when an exercise is replaced or expires.
  const removed = [...(old ? [old] : []), ...other.slice(23)];
  const previous = removed.length
    ? [
        ...(prefs?.previous ?? []),
        ...removed.map((c) => ({
          ts: c.ts,
          title: c.spot.title,
          label: c.spot.label,
          outcome: c.outcome,
        })),
      ]
    : prefs?.previous;
  return { ...prefs, previous, checks: [check, ...other].slice(0, 24) };
}
export function playable(c: Check, s: Settings) {
  return (
    sizeOf(s) === 88 ||
    c.spot.steps.every((step) => step.keys.every((k) => k >= 36 && k <= 96))
  );
}
export function nextCheck(s: Settings, now: number) {
  return s.teaching?.checks
    ?.filter((c) => c.ts <= now && c.due !== undefined && c.due <= now && playable(c, s))
    .sort((a, b) => a.due! - b.due!)[0];
}
export const checkUrl = (c: Check) => '#/teacher?check=' + c.created;
export function validVisit(href: string, s: Settings) {
  return !!s.teaching?.checks?.some((c) => checkUrl(c) === href && playable(c, s));
}
export const outcomeName: Record<Outcome, string> = {
  retry: 'Try a different approach',
  simplified: 'Small step played',
  rejoined: 'Played in context',
  retained: 'Recalled on a later day',
  listen: 'Listening review',
};

export function compare(
  kind: Concern,
  prior: Observations | undefined,
  current: Observations
) {
  const values: Array<[keyof Observations, string, string]> = [
    ['gap', 'Longest key gap', ' ms'],
    ['spread', 'Widest chord spread', ' ms'],
    ['rhythm', 'Largest spacing difference', '%'],
    ['balance', 'Top minus bottom velocity', ''],
    ['lifts', 'Pedal lifts', ''],
  ];
  const focus: Partial<Record<Concern, keyof Observations>> = {
    pulse: 'rhythm',
    release: 'gap',
    chord: 'spread',
    pedal: 'lifts',
    balance: 'balance',
  };
  if (focus[kind])
    values.sort(([a], [b]) => Number(b === focus[kind]) - Number(a === focus[kind]));
  return values.flatMap(([key, label, unit]) => {
    if (current[key] === undefined) return [];
    const print = (n: Observations) =>
      String(key === 'gap' ? Math.max(0, n.gap!) : n[key]) + unit;
    return [
      label +
        ' · ' +
        (prior?.[key] !== undefined ? print(prior) + ' → ' : '') +
        print(current),
    ];
  });
}
