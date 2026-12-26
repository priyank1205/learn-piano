import { UPPER } from '../lesson/stages.ts';

export const emphases = {
  balanced: 'A bit of everything',
  technique: 'Technique',
  pieces: 'Learning pieces',
  reading: 'Sight-reading',
  ear: 'Playing by ear',
  theory: 'Music theory',
  improv: 'Improvising',
} as const;
export type Emphasis = keyof typeof emphases;
export const lengths = [10, 20, 30, 45, 60] as const;
export interface PlannerState {
  /** Monday is 0. */
  days?: readonly number[];
  minutes?: (typeof lengths)[number];
  emphasis?: Emphasis;
}
// Four short evenings leaves room for a week that goes wrong.
export const defaults = {
  days: [0, 1, 3, 5],
  minutes: 10,
  emphasis: 'balanced',
} as const satisfies PlannerState;

/** Set pieces need longer than ten minutes, unless the pianist says otherwise. */
export const usual = (stage: number) => (stage >= UPPER ? 30 : defaults.minutes);
export function preferences(state: PlannerState | undefined, stage = 0) {
  const days = [...new Set(state?.days ?? defaults.days)]
    .filter((d) => Number.isInteger(d) && d >= 0 && d < 7)
    .sort((a, b) => a - b);
  return {
    days: days.length ? days : [...defaults.days],
    minutes: state?.minutes ?? usual(stage),
    emphasis: state?.emphasis ?? defaults.emphasis,
  };
}
export type Preferences = ReturnType<typeof preferences>;
/** Whether today was left free on purpose. The usual days are only a guess, so
 * nobody is told to rest on a day they never chose. */
export const freeDay = (state: PlannerState | undefined, now: number) =>
  !!state?.days?.length &&
  !preferences(state).days.includes((new Date(now).getDay() + 6) % 7);
