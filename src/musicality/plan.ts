import { entryFor, nextFrom, relevant, startIndex } from '../curriculum/entry.ts';
import { daysBetween, dayStart } from '../store/weeks.ts';
import type { Settings, SessionRow } from '../store/types.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import type { Take } from '../daily/music.ts';
import { lessons, byId, type Lesson } from './course.ts';
import { focus } from './music.ts';

export type Version = {
  id: string;
  ts: number;
  shape: number[];
  firstTry: boolean;
  help: boolean;
  heard: boolean;
  take: Take;
  targets: number[];
  source: 'screen' | 'midi';
};
export type PianoNote = {
  id: string;
  ts: number;
  source: 'self' | 'listener' | 'teacher';
  text: string;
  clear: boolean;
};
export type MusicalityState = {
  expression?: import('../expression/plan.ts').State;
  artistry?: import('./artistry.ts').ArtState;
  mixes?: Record<string, import('./piece.ts').Mix>;
  sketches?: Version[];
  reviews?: PianoNote[];
  daily?: boolean;
};
export function versions(
  settings: Settings,
  rows: readonly SessionRow[],
  now = Infinity
) {
  return [
    ...(settings.musicality?.sketches ?? []),
    ...rows.flatMap(
      (r) => r.studies?.flatMap((a) => (a.musicality ? [a.musicality] : [])) ?? []
    ),
  ]
    .filter((v) => v.ts <= now && byId(v.id))
    .sort((a, b) => b.ts - a.ts);
}
export const independent = (l: Lesson, v: Version) =>
  v.id === l.id && v.firstTry && v.heard && !v.help && focus(l, v.shape) < 0;
export function musicalityPlan(
  settings: Settings,
  rows: readonly SessionRow[],
  now: number
) {
  const from = entryFor(settings, 'musicality');
  const all = versions(settings, rows, now);
  const progress = lessons.map((lesson) => {
    const history = all.filter((v) => v.id === lesson.id);
    const last = history[0];
    const clean = history.filter((v) => independent(lesson, v));
    const days = new Set(clean.map((v) => dayStart(v.ts))).size;
    const wait = [1, 3, 7, 14, 30][Math.min(4, Math.max(0, days - 1))]!;
    const due = clean.length ? daysBetween(clean[0]!.ts, now) - wait : -1;
    const reviews = (settings.musicality?.reviews ?? [])
      .filter((r) => r.id === lesson.id && r.ts <= now)
      .sort((a, b) => b.ts - a.ts);
    const pianoDays = new Set(reviews.filter((n) => n.clear).map((n) => dayStart(n.ts)))
      .size;
    return {
      pianoDays,
      lesson,
      last,
      days,
      done: days > 0,
      due,
      history,
      reviews,
      retry: !!last && !last.heard,
    };
  });
  const completed = progress.filter((p) => p.done).length;
  const tried = progress.filter((p) => p.last).length;
  const piano = progress.filter((p) => p.reviews.length).length;
  const pianoNext =
    progress
      .filter((p) => p.reviews[0]?.clear === false && relevant(from, p.reviews[0]?.ts))
      .sort((a, b) => b.reviews[0]!.ts - a.reviews[0]!.ts)[0] ??
    progress.find((p) => p.pianoDays === 1 && daysBetween(p.reviews[0]!.ts, now) > 0) ??
    progress.find((p) => p.done && !p.reviews.length) ??
    progress.find((p) => !p.reviews.length);
  // One look back, then a step forward while there is something new to hear.
  const latest = progress.find((p) => p.last && p.last === all[0]);
  const reviewed =
    progress.some(
      (p) =>
        p.days > 1 &&
        p.last &&
        daysBetween(p.last.ts, now) === 0 &&
        independent(p.lesson, p.last)
    ) ||
    (!!latest &&
      latest.days > 1 &&
      independent(latest.lesson, latest.last!) &&
      progress.some((p) => !p.last));
  const review = progress
    .filter((p) => p.due >= 0 && relevant(from, p.last?.ts))
    .sort((a, b) => b.due - a.due)[0];
  const retry = progress
    .filter((p) => p.retry && relevant(from, p.last?.ts))
    .sort((a, b) => b.last!.ts - a.last!.ts)[0];
  const placed = progress.slice(startIndex(from));
  const next =
    retry ??
    (!reviewed ? review : undefined) ??
    nextFrom(progress, from, (p) => (typeof from === 'number' ? !p.last : !p.done)) ??
    placed.filter((p) => !p.done).sort((a, b) => a.last!.ts - b.last!.ts)[0] ??
    review ??
    placed.sort((a, b) => a.last!.ts - b.last!.ts)[0] ??
    progress.at(-1)!;
  return { progress, next, tried, completed, piano, pianoNext, latest: all[0] };
}
export const versionId = (v: Version) => 'musicality-' + v.ts;
export function midiAttempt(v: Version, ms: number): StudyAttempt {
  if (v.source !== 'midi' || !v.take.notes.length)
    throw new Error('Only played MIDI phrases can be logged here.');
  return {
    ts: v.ts,
    key: 'musicality/' + v.id,
    mode: 'guided',
    result: 'practice',
    ms,
    musicality: v,
  };
}
