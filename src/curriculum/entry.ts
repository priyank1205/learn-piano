import type { Settings } from '../store/types.ts';
import { syllabus } from './syllabus.ts';

// Someone who starts at stage 6 shouldn’t be asked to find middle C. Every course
// has a first lesson for each stage. The ones before it stay open, and come up
// again once the rest is done.
export const floors = {
  reading: [0, 3, 7, 11, 14, 17, 19, 21, 22],
  ear: [0, 3, 7, 10, 13, 17, 21, 24, 26],
  theory: [0, 4, 8, 12, 18, 24, 28, 32, 36],
  improv: [0, 3, 6, 10, 13, 16, 20, 23, 25],
  musicality: [0, 3, 6, 9, 12, 15, 20, 24, 27],
  technique: [0, 5, 9, 14, 20, 26, 33, 42, 50],
};
export type Course = keyof typeof floors;
export type Placement = { stage: string; at: number; via: 'check' | 'choice' };
export type Entry = number | { index: number; since: number };
export const courses = Object.keys(floors) as Course[];
export function courseStage(course: Course, index: number) {
  return Math.max(
    0,
    floors[course].findLastIndex((n) => n <= index)
  );
}
export function placedStage(settings: Pick<Settings, 'path'>, course: Course) {
  const saved = settings.path?.placements?.[course];
  const stage = syllabus.findIndex((s) => s.id === saved?.stage);
  return saved && stage >= 0 && Number.isFinite(saved.at)
    ? { ...saved, number: stage }
    : undefined;
}
/** The stage the pianist picked. Zero when the app chose, since that proves less. */
export const pickedStage = (settings: Pick<Settings, 'path'>) =>
  Math.max(
    0,
    syllabus.findIndex((s) => s.id === settings.path?.start)
  );
export function entryFor(settings: Pick<Settings, 'path'>, course: Course): Entry {
  const own = placedStage(settings, course);
  return own
    ? { index: floors[course][own.number]!, since: own.at }
    : floors[course][pickedStage(settings)]!;
}
// A deliberate change of starting point supersedes old bookmarks and repairs.
// Keep all history and resume anything attempted after that change.
export const relevant = (entry: Entry, ts: number | undefined) =>
  typeof entry === 'number' || (ts !== undefined && ts >= entry.since);
export const startIndex = (entry: Entry) =>
  typeof entry === 'number' ? entry : entry.index;
/** The next one to open: from the entry on, then back through what was skipped. */
export const nextFrom = <T>(all: readonly T[], from: Entry, open: (item: T) => boolean) =>
  all.find((item, i) => i >= startIndex(from) && open(item)) ??
  all.findLast((item, i) => i < startIndex(from) && open(item));
