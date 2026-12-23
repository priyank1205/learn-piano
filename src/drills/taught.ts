import type { FirstRun } from '../first/profile.ts';
import type { ItemState } from '../store/types.ts';
import { NOTE_FIND_ID } from './noteFind.ts';
import type { DrillItem } from './types.ts';

const WHITE = new Set([0, 2, 4, 5, 7, 9, 11]);
/** Middle C, D and E come first. The other letter names follow in stage 2. */
const FIRST = new Set([0, 2, 4]);
/** Stage 4 opens with sharps. Until then, black keys are only landmarks. */
const SHARPS = 3;

const keyOf = (item: DrillItem) =>
  item.templateId === NOTE_FIND_ID ? (item.params as { pc: number }).pc : undefined;

/** The drills were written for someone who already knows every note name. For
 * someone who doesn’t, a daily review only asks about what the path has taught.
 * The path stage counts from zero. */
export function taught(
  stage: number,
  run: FirstRun | undefined,
  pool: readonly DrillItem[],
  states: ReadonlyMap<string, ItemState>
): (item: DrillItem) => boolean {
  const keys = run && !run.preview ? run.answers.keys : undefined;
  const assessed = keys === 'Strong' || keys === 'Fluent';
  // Finding two different black keys by name is not luck.
  const found = pool.filter((item) => {
    const key = keyOf(item);
    const state = states.get(item.itemId);
    return key !== undefined && !WHITE.has(key) && !!state?.reps && state.accEMA >= 0.6;
  });
  if (stage >= SHARPS || assessed || found.length > 1) return () => true;
  return (item) => {
    const key = keyOf(item);
    return key === undefined ? stage > 0 : (stage > 0 ? WHITE : FIRST).has(key);
  };
}
