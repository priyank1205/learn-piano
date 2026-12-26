import type { Settings } from '../store/types.ts';
import type { PieceId } from '../lesson/plan.ts';
import type { KeyboardCheck } from './measure.ts';

export type Size = 61 | 88;
export const limits = { 61: [36, 96], 88: [21, 108] } as const;
export type Instrument = {
  check?: KeyboardCheck;
  port?: string;
  name?: string;
  verified?: boolean;
  touch?: boolean;
  pedal?: boolean;
};
export type PianoState = {
  size: Size;
  profiles: Partial<Record<Size, Instrument>>;
  /** An explicit preference for the practice copy even on a larger piano. */
  compact?: boolean;
};
type Equipment = Pick<Settings, 'piano' | 'keyboard'>;
export function measured(low?: number, high?: number): Size | undefined {
  return low === 21 && high === 108 ? 88 : low === 36 && high === 96 ? 61 : undefined;
}
export function sizeOf(s: Equipment): Size {
  return s.piano?.size ?? measured(s.keyboard?.low, s.keyboard?.high) ?? 61;
}
export function compactScore(s: Equipment, fallback = true) {
  if (!s.piano && !measured(s.keyboard?.low, s.keyboard?.high)) return fallback;
  return sizeOf(s) === 61 || !!s.piano?.compact;
}
/** A switch changes equipment only. Keep the active check in the legacy slot
 * so all existing timing consumers continue to use the same beat grid. */
export function switchPiano(s: Equipment, size: Size, device?: Instrument): Equipment {
  const current = sizeOf(s);
  const profiles = { ...s.piano?.profiles };
  // Other spans (e.g. a borrowed 49-key controller) may have a timing
  // result in the legacy slot. It must never replace either piano's check.
  if (
    s.keyboard &&
    (s.keyboard.low === undefined ||
      measured(s.keyboard.low, s.keyboard.high) === current)
  )
    profiles[current] = { ...profiles[current], check: s.keyboard };
  const old = profiles[size];
  const changed = !!device?.port && device.port !== old?.port;
  const next = { ...(changed ? {} : old), ...device };
  profiles[size] = next;
  return { piano: { ...s.piano, profiles, size }, keyboard: next.check };
}
export function checkedPiano(
  s: Equipment,
  check: KeyboardCheck,
  port?: { id: string; name: string }
): Equipment {
  const size = measured(check.low, check.high);
  if (!size && !s.piano) return { keyboard: check };
  // A timing-only test is never evidence that the endpoints were played.
  if (!size && check.low !== undefined && check.high !== undefined) {
    return { keyboard: check, piano: s.piano };
  }
  return switchPiano(s, size ?? sizeOf(s), {
    check,
    ...(port
      ? { ...(size ? { verified: true } : {}), port: port.id, name: port.name }
      : {}),
  });
}
export function otherPiano(s: Equipment, port?: string): Size | undefined {
  const other = sizeOf(s) === 61 ? 88 : 61;
  const profiles = s.piano?.profiles;
  if (port && profiles?.[other]?.port === port && profiles[sizeOf(s)]?.port !== port)
    return other;
}
export function correction(s: Equipment, port?: string) {
  if (otherPiano(s, port)) return 0;
  const saved = s.piano?.profiles[sizeOf(s)]?.port;
  return saved && port && saved !== port ? 0 : (s.keyboard?.shiftMs ?? 0);
}
export const rangeUrl = (id?: PieceId, bar?: number) =>
  '#/piano' +
  (id
    ? '?piece=' + encodeURIComponent(id) + (bar !== undefined ? '&bar=' + bar : '')
    : '');
export type Proof = 'midi' | 'self' | 'teacher';
export type Finding = { ts: number; by: Proof; clear: boolean };
export type BarCheck = {
  fingering?: string;
  printed?: string;
  range?: Finding;
  pedal?: Finding;
  voicing?: Finding;
};
export type Aspect = 'range' | 'pedal' | 'voicing';
export type Transfer = {
  active?: PieceId;
  pieces?: Partial<Record<PieceId, { bars: number[]; checks: Record<number, BarCheck> }>>;
};
export function remember(
  state: Transfer | undefined,
  id: PieceId,
  bars: number[],
  bar: number,
  patch: BarCheck
): Transfer {
  if (!bars.includes(bar)) throw new Error('Choose a changed bar.');
  const checks = state?.pieces?.[id]?.checks ?? {};
  return {
    ...state,
    pieces: {
      ...state?.pieces,
      [id]: { bars, checks: { ...checks, [bar]: { ...checks[bar], ...patch } } },
    },
  };
}
export const aspects = ['range', 'voicing', 'pedal'] as const;
export const aspectName = { range: 'Written notes', voicing: 'Voicing', pedal: 'Pedal' };
export function transferPlan(
  state: Transfer | undefined,
  id: PieceId,
  bars: number[],
  now: number
) {
  const checks = state?.pieces?.[id]?.checks ?? {};
  const clear = (bar: number, aspect: Aspect) => {
    const f = checks[bar]?.[aspect];
    return !!(f && f.ts <= now && f.clear);
  };
  const progress = aspects.map((aspect) => {
    const open = bars.filter((b) => !clear(b, aspect));
    return { aspect, count: bars.length - open.length, open };
  });
  const goal = progress.find((p) => p.open.length);
  return { progress, goal, next: goal?.open[0], checks, clear };
}
export function nextTransfer(s: Equipment & Pick<Settings, 'transfer'>, now: number) {
  const id = s.transfer?.active;
  if (!id || sizeOf(s) !== 88) return;
  const bars = s.transfer?.pieces?.[id]?.bars;
  if (!bars?.length) return;
  const q = transferPlan(s.transfer, id, bars, now);
  if (q.next === undefined || !q.goal) return;
  return { id, bar: q.next, aspect: q.goal.aspect, href: rangeUrl(id, q.next) };
}
