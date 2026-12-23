import type { Settings } from '../store/types.ts';
import { syllabus } from './syllabus.ts';

// Someone who starts at stage 6 shouldn’t be asked to find middle C. Every course
// has a first lesson for each stage. The ones before it stay open, and come up
// again once the rest is done.
const floors = {
  reading: [0, 3, 7, 11, 14, 17, 19, 21, 22],
  ear: [0, 3, 7, 10, 13, 17, 21, 24, 26],
  theory: [0, 4, 8, 12, 18, 24, 28, 32, 36],
  improv: [0, 3, 6, 10, 13, 16, 20, 23, 25],
  musicality: [0, 3, 6, 9, 12, 15, 20, 24, 27],
  technique: [0, 5, 9, 14, 20, 26, 33, 42, 50],
};
export type Course = keyof typeof floors;
/** The stage the pianist picked. Zero when the app chose, since that proves less. */
export const pickedStage = (settings: Pick<Settings, 'path'>) =>
  Math.max(
    0,
    syllabus.findIndex((s) => s.id === settings.path?.start)
  );
export const entryFor = (settings: Pick<Settings, 'path'>, course: Course) =>
  floors[course][pickedStage(settings)]!;
/** The next one to open: from the entry on, then back through what was skipped. */
export const nextFrom = <T>(
  all: readonly T[],
  from: number,
  open: (item: T) => boolean
) =>
  all.find((item, i) => i >= from && open(item)) ??
  all.findLast((item, i) => i < from && open(item));
