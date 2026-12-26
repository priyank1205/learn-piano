import { compactScore } from '../../keyboard/range.ts';
import { recentPlaces } from '../../portfolio/focus.ts';
import type { Track } from '../../daily/coach.ts';
import type { ClipNote } from '../../audio/index.ts';
import type { Settings, SessionRow } from '../../store/types.ts';
import { counts, daysBetween } from '../../store/weeks.ts';
import { songUrl, type SongId } from '../catalog.ts';
import { courses, isCourse } from '../course/plan.ts';
import { barOf, finale, score, songOf } from '../score.ts';

export type Side = 'left' | 'right';
export interface Place {
  song: SongId;
  bar: number;
  full: boolean;
  compact: boolean;
  side?: Side;
}
export type Point = Place & { side: Side };
export type Evidence = {
  ts: number;
  helped: boolean;
  misses: number;
  listens: number;
  fresh?: boolean;
  take?: ClipNote[];
};
export type Log = Partial<Record<Track, Evidence>>;
export type BarHistory = Record<
  string,
  {
    point: Point;
    work: Log;
    // Earlier visits remain visible without keeping another copy of the notes.
    previous?: (Omit<Evidence, 'take'> & { track: Track })[];
  }
>;
export const sequence: Track[] = ['ear', 'reading', 'theory', 'improv'];

// Links preselect a bar. Starting the piano still takes an explicit click.
export function barUrl(place: Place) {
  return (
    songUrl(place.song) +
    (place.full ? '' : '&edition=easy') +
    '&bar=' +
    place.bar +
    (place.side ? '&hand=' + place.side : '') +
    (place.full ? '&range=' + (place.compact ? '61' : 'written') : '')
  );
}
export function linkedBar(song: SongId, query: URLSearchParams): Place | undefined {
  const bar = Number(query.get('bar'));
  const full = isCourse(song) && query.get('edition') !== 'easy';
  if (!Number.isInteger(bar) || bar < 1 || bar > (full ? courses[song].bars : 8)) return;
  const hand = query.get('hand');
  return {
    song,
    bar,
    full,
    compact: !full || query.get('range') !== 'written',
    side: hand === 'left' || hand === 'right' ? hand : undefined,
  };
}

export function locationKey(p: Point) {
  return [p.song, p.full ? (p.compact ? '61' : 'score') : 'short', p.bar, p.side].join(
    '/'
  );
}
export function remember(
  history: BarHistory | undefined,
  point: Point,
  track: Track,
  entry: Evidence
): BarHistory {
  const key = locationKey(point);
  const prior = history?.[key];
  const work = prior?.work;
  const last = work?.[track];
  const previous =
    last && last.ts !== entry.ts
      ? [
          ...(prior?.previous ?? []),
          {
            track,
            ts: last.ts,
            helped: last.helped,
            misses: last.misses,
            listens: last.listens,
            fresh: last.fresh,
          },
        ]
      : prior?.previous;
  return { ...history, [key]: { point, work: { ...work, [track]: entry }, previous } };
}
export function suggested(work: Log, now: number) {
  const repeat = sequence.find(
    (t) => work[t]?.helped && daysBetween(work[t]!.ts, now) >= 1
  );
  return (
    repeat ??
    sequence.find((t) => !work[t]) ??
    sequence.toSorted((a, b) => work[a]!.ts - work[b]!.ts)[0]!
  );
}

export function latestBar(history: BarHistory | undefined, place: Place) {
  let ts = 0;
  let latest: Point | undefined;
  for (const { point, work } of Object.values(history ?? {})) {
    if (
      point.song !== place.song ||
      point.full !== place.full ||
      (place.full && point.compact !== place.compact)
    )
      continue;
    const time = Math.max(...Object.values(work).map((w) => w.ts));
    if (time > ts) {
      ts = time;
      latest = point;
    }
  }
  return latest;
}

// A goal has first claim. Prefer a known trouble spot or the most recent
// passage in that edition. This never changes a song's lesson checkpoint.
export function dailyPlace(
  settings: Settings,
  rows: readonly SessionRow[],
  now: number
): Place | undefined {
  const history: { point: Place; ts: number }[] = Object.values(
    settings.barPractice ?? {}
  )
    .map(({ point, work }) => ({
      point,
      ts: Math.max(
        ...Object.values(work)
          .map((w) => w.ts)
          .filter((ts) => ts <= now)
      ),
    }))
    .filter((e) => Number.isFinite(e.ts));
  // Only saved MIDI performances can redirect the daily prompt. Keep
  // screen experiments and unfinished drafts out of the practice plan.
  history.push(...recentPlaces(rows, settings.portfolio?.notes ?? [], now));
  history.sort((a, b) => b.ts - a.ts);
  const recent = rows.findLast((r) => r.startTs <= now && counts(r) && songOf(r));
  const song =
    settings.songGoal ??
    (history[0] && history[0].ts > (recent?.endTs ?? recent?.startTs ?? 0)
      ? history[0].point.song
      : recent && songOf(recent));
  if (!song) return;
  const row = rows.findLast((r) => r.startTs <= now && counts(r) && songOf(r) === song);
  const saved = history.find((e) => e.point.song === song);
  if (saved && saved.ts >= (row?.endTs ?? row?.startTs ?? 0))
    return saved.point.full
      ? { ...saved.point, compact: compactScore(settings, saved.point.compact) }
      : saved.point;
  const course = row?.song?.course;
  if (isCourse(song) && (course || !row)) {
    const key = course?.last ?? '';
    const bar = Number(key.match(/\d+/)?.[0] ?? 1);
    return {
      song,
      full: true,
      compact: compactScore(settings, course?.compact),
      bar: Math.min(courses[song].bars, Math.max(1, bar)),
      side: key.endsWith('-left') ? 'left' : undefined,
    };
  }
  const trouble =
    row?.song?.performance?.trouble ??
    row?.song?.work?.trouble ??
    row?.daily?.mastery?.trouble;
  const step = trouble === undefined ? undefined : score(finale, song)[trouble];
  const part = row?.song?.completed.at(-1) ?? 0;
  return {
    song,
    full: false,
    compact: true,
    bar: step ? barOf(step) + 1 : Math.min(7, Math.floor(part / 3) * 2 + 1),
    side: part % 3 === 1 ? 'left' : undefined,
  };
}
