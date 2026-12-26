import { compactScore } from '../keyboard/range.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import type { Track } from '../daily/coach.ts';
import type { Focus } from '../daily/music.ts';
import { isEdition, voiceLengths } from '../song/editions/index.ts';
import { piece, songIds, type SongId } from '../song/catalog.ts';
import { masteryPlan } from '../song/mastery.ts';
import { courses, isCourse, courseProgress } from '../song/course/plan.ts';
import { dailyPlace, locationKey, type Place } from '../song/skills/progress.ts';
import { studyBar, lineSide } from '../song/skills/bar.ts';
import { recentPlaces } from '../portfolio/focus.ts';
import { daysBetween } from '../store/weeks.ts';
import type { Settings, SessionRow } from '../store/types.ts';
const stages: Partial<Record<SongId, number>> = {
  'first-snow': 1,
  'lantern-lake': 2,
  'paper-kites': 2,
  'last-train': 3,
  'after-hours': 4,
  'ode-to-joy': 2,
  'twinkle-theme': 2,
  'minuet-in-g': 3,
  melodie: 2,
  'prelude-in-c': 4,
  gymnopedie: 5,
  arabesque: 6,
  'sonatina-in-c': 7,
  'prelude-in-e-minor': 8,
  'fur-elise': 8,
};
export const stageOf = (id: SongId) =>
  syllabus.findIndex((s) => s.pieces.includes(id)) + 1 ||
  (piece(id).stage ?? stages[id] ?? 1);
export function atStage(
  stage: number,
  focus: Focus,
  rows: readonly SessionRow[],
  saved: readonly SongId[] = []
) {
  const played = new Set(rows.flatMap((r) => (r.song ? [r.song.id] : [])));
  const candidates = songIds.filter((id) => stageOf(id) === stage);
  const score = (id: SongId) => {
    const p = piece(id);
    return (
      (played.has(id) ? -12 : 0) +
      (saved.includes(id) ? 4 : 0) +
      (p.focus === focus ? 5 : p.skills.includes(focus) ? 2 : 0) +
      (p.stage ? 1 : 0)
    );
  };
  return candidates.sort((a, b) => score(b) - score(a))[0] ?? 'first-snow';
}
// The compact density index avoids loading a volume just to choose a bar.
function previewLine(place: Place) {
  if (place.full && isEdition(place.song)) {
    const [right, left] = voiceLengths(place.song, place.bar);
    const side = lineSide(place, right, left);
    return { point: { ...place, side }, length: side === 'right' ? right : left };
  }
  const bar = studyBar(place);
  return { point: bar.point, length: bar.line.length };
}
const trackFocus: Record<Track, Focus> = {
  ear: 'ear',
  reading: 'keys',
  improv: 'rhythm',
  theory: 'chords',
};
export function repertoireTarget(
  settings: Settings,
  past: readonly SessionRow[],
  now: number,
  stage: number,
  focus: Focus,
  track: Track,
  gentle: boolean,
  assignment?: SongId
) {
  const latest = dailyPlace(settings, past, now);
  const saved = recentPlaces(past, settings.portfolio?.notes ?? [], now)
    .filter((e) => !settings.songGoal || e.point.song === settings.songGoal)
    .sort((a, b) => b.ts - a.ts);
  const recurring =
    saved.find((e) => e.priority) ??
    saved.find((e) => e.repeated && daysBetween(e.ts, now) <= 14);
  const trouble = recurring ?? saved.find((e) => e.fault && daysBetween(e.ts, now) <= 7);
  const need = Object.values(settings.barPractice ?? {})
    .flatMap(({ point, work }) => {
      const log = work[track];
      if (
        !log ||
        (!log.helped && !log.misses) ||
        daysBetween(log.ts, now) < 1 ||
        daysBetween(log.ts, now) > 14 ||
        (settings.songGoal && settings.songGoal !== point.song)
      )
        return [];
      return [{ point, ts: log.ts }];
    })
    .sort((a, b) => b.ts - a.ts)[0];
  // Keep active work in place. Between scheduled reviews of completed
  // music, offer an unplayed piece at this stage, including saved favourites.
  const finished =
    latest &&
    !gentle &&
    !settings.songGoal &&
    (latest.full && isCourse(latest.song)
      ? courseProgress(past, latest.song).finished
      : masteryPlan(past, now, latest.song).resting);
  const nextPiece = !gentle && !settings.songGoal ? assignment : undefined;
  const target =
    trouble?.point ??
    need?.point ??
    (finished || (nextPiece && nextPiece !== latest?.song) ? undefined : latest);
  const candidate =
    nextPiece ??
    atStage(
      stage,
      focus === 'keys' ? trackFocus[track] : focus,
      past,
      settings.savedSongs
    );
  const place: Place = target
    ? { ...target, compact: !target.full || compactScore(settings, target.compact) }
    : {
        song: candidate,
        bar: 1,
        full: isCourse(candidate),
        compact: !isCourse(candidate) || compactScore(settings),
      };
  let why = trouble?.priority
    ? 'You marked this bar for another look.'
    : trouble?.fault
      ? (trouble.repeated
          ? 'The same spot came up in multiple takes. '
          : 'Your last take flagged a change here. ') + trouble.fault
      : need
        ? 'You used help here. Try the same bar again.'
        : target
          ? settings.songGoal
            ? 'Continue your chosen piece.'
            : 'Return to the last passage you played.'
          : nextPiece
            ? 'This piece is the next step on your path.'
            : (settings.savedSongs?.includes(place.song)
                ? 'From your saved pieces'
                : 'Stage ' + stage) +
              ' · ' +
              piece(place.song).skill;
  const bar = previewLine(place);
  const done = settings.barPractice?.[locationKey(bar.point)]?.work[track];
  const verified = done && done.ts <= now && !done.misses && !done.helped;
  const completed = verified && (!trouble || done.ts >= trouble.ts);
  const gentleEntry =
    stageOf(place.song) > stage + 1 &&
    !target?.side &&
    !trouble &&
    !need &&
    !settings.barPractice?.[locationKey(bar.point)];
  let selected: Place = place;
  if (!gentle && !trouble && !need && completed) {
    const total = place.full && isCourse(place.song) ? courses[place.song].bars : 8;
    for (let n = 1; n < total; n++) {
      const p = { ...place, bar: ((place.bar - 1 + n) % total) + 1 };
      const b = previewLine(p);
      const result = settings.barPractice?.[locationKey(b.point)]?.work[track];
      if (b.length <= Math.max(4, stage * 3) && (!result || result.ts > now)) {
        selected = p;
        why = 'Try the same idea in a fresh bar.';
        break;
      }
    }
  }
  // Do not replace a deliberately chosen score with another song. When
  // a new goal is far ahead, offer the short edition before dense passages.
  if (isEdition(place.song) && gentleEntry && bar.length > 5) {
    selected = { song: place.song, bar: 1, compact: true, full: false };
    why = 'Start with the short arrangement of your goal.';
  }
  const visited = past.findLast(
    ({ daily }) => !daily?.coach?.tune && (daily?.coach?.applied || daily?.coach?.outcome)
  )?.daily?.coach;
  const apply =
    !gentle &&
    !visited?.applied &&
    ((!completed && !!(trouble || need)) ||
      (visited?.lesson?.track === track &&
        (visited.outcome === 'pass' || visited.outcome === 'kept')));
  return {
    place: selected,
    why,
    apply,
    focus: !completed ? trouble?.focus : undefined,
    repair: !!trouble && !completed,
  };
}
