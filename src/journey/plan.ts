import {
  journey,
  isPathAttempt,
  warmupFor,
  type PathSettings,
  type Target,
} from '../curriculum/progress.ts';
import { practicePlan, skills, type FirstRun } from '../first/profile.ts';
import { instruction, type Assignment } from '../song/mastery.ts';
import { clip, finale, score, phraseOf } from '../song/score.ts';
import { piece, type SongId } from '../song/catalog.ts';
import { collection } from '../song/library.ts';
import { melody, music, type Cue, type Focus, type Take } from '../daily/music.ts';
import type { RepRow, SessionRow } from '../store/types.ts';
import { counts, dayStart, daysBetween, nextReturnMode } from '../store/weeks.ts';
import { phraseFor } from '../daily/etudes.ts';

export interface Recording {
  etude?: string;
  id: string;
  ts: number;
  skill: Focus;
  alternate: boolean;
  first: Take | null;
  latest: Take | null;
  final: Take;
}

export const pieceFor = phraseFor;

export const sequence = (cues: Cue[]) => cues.map((c) => c.label).join(' → ');

export function recordings(sessions: readonly SessionRow[]): Recording[] {
  const out: Recording[] = [];
  for (const row of sessions) {
    const excerpt = row.daily?.performance;
    if (!excerpt || !counts(row) || !Object.hasOwn(music, excerpt.skill)) continue;
    const { first, latest } = excerpt;
    const final = latest ?? first;
    if (!final?.notes.length) continue;
    out.push({ ...excerpt, final, ts: row.startTs, id: row.id });
  }
  return out.sort((a, b) => a.ts - b.ts);
}

export interface Recall {
  etude?: string;
  song?: string;
  songId?: SongId;
  guided?: boolean;
  example?: import('../audio/index.ts').ClipNote[];
  sourceId: string;
  skill: Focus;
  alternate: boolean;
  cues: Cue[];
  yesterday: boolean;
}

export interface DailyPlan {
  musicality?: import('../musicality/course.ts').Lesson;
  technique?: import('../technique/course.ts').Lesson;
  study?: Target;
  assignment?: Assignment;
  focus: Focus;
  alternate: boolean;
  gentle: boolean;
  recall?: Recall;
}

export function introduction(plan: DailyPlan) {
  const { recall, gentle } = plan;
  if (plan.assignment)
    return piece(plan.assignment.song).title + ' · ' + instruction(plan.assignment);
  if (plan.musicality) return 'Musicality warm-up · ' + plan.musicality.title + '.';
  if (plan.technique) return 'Technique warm-up · ' + plan.technique.title + '.';
  if (plan.study)
    return 'Warm up with “' + plan.study.lesson.title + '” from your learning path.';
  if (!recall)
    return gentle ? 'A familiar warm-up, a gentle review and a little music.' : null;
  const label = sequence(recall.cues);
  if (recall.song)
    return (
      'Warm up with ' +
      label +
      ' from ' +
      (recall.songId ? piece(recall.songId).title : recall.song) +
      '.'
    );
  if (gentle) return 'Ease back in with ' + label + '. The keys will light up.';
  return (
    (recall.yesterday ? 'Yesterday' : 'Last time') +
    ' you played ' +
    label +
    '. Try it once from memory.'
  );
}

/** Start from the assessment and graded reps. Excerpts shape the rehearsal
 * only. A skipped session cannot displace the last piece that was played. */
export function dailyPlan(
  profile: FirstRun | undefined,
  reps: readonly RepRow[],
  sessions: readonly SessionRow[],
  now: number,
  minutes: 3 | 10 = 10,
  goal?: SongId,
  path?: PathSettings
): DailyPlan {
  const blocks = practicePlan(profile, reps);
  const past = sessions.filter((row) => row.startTs <= now);
  const gentle = nextReturnMode(past, now) !== 'normal';
  const history = recordings(past);
  const recent = history.at(-1);
  const familiar = gentle
    ? (history.findLast((row) => !row.final.corrections) ?? recent)
    : recent;
  let focus = blocks[1]!.skill;
  // After both versions on separate days, give another skill a turn.
  const prior = history.findLast(
    (row) => recent && dayStart(row.ts) < dayStart(recent.ts)
  );
  if (gentle && familiar) focus = familiar.skill;
  else if (
    !gentle &&
    focus !== 'keys' &&
    recent?.skill === focus &&
    prior?.skill === focus &&
    recent.alternate !== prior.alternate &&
    recent.latest?.corrections === 0 &&
    prior.latest?.corrections === 0 &&
    recent.ts < dayStart(now)
  ) {
    focus = blocks[2]!.skill;
  }
  const { due, pinned, recent: active } = collection(profile, reps, past, now, goal);
  const preparing = !gentle && pinned?.path.phase === 'Learn' ? pinned : undefined;
  if (preparing) focus = preparing.fit.next;
  const last = past.findLast(
    (row) =>
      row.daily &&
      (row.daily.performance
        ? row.daily.performance.skill === focus
        : row.daily.focus === skills[focus]) &&
      row.daily.nextVariation !== undefined &&
      row.daily.phrases > 0
  );
  const alreadyPlayed = past.some(
    (row) => row.startTs >= dayStart(now) && counts(row) && row.daily
  );
  const alternate = gentle
    ? !alreadyPlayed && !!familiar?.alternate
    : !!last?.daily?.nextVariation;
  const plan: DailyPlan = { focus, alternate, gentle };
  // A due return has first claim on the long warm-up. An explicit goal
  // keeps the focus block, even when another song is due for review.
  const entry =
    minutes === 10 && due ? due : pinned && !pinned.path.resting ? pinned : active;
  if (
    !gentle &&
    !alreadyPlayed &&
    entry &&
    entry.path.phase !== 'Learn' &&
    minutes === 10
  ) {
    plan.assignment = entry.path.task;
  }
  const visit = past.findLast((r) => r.song && r.song.id === entry?.id && counts(r));
  const fresh =
    visit && !past.some((r) => r.startTs >= visit.startTs && r.daily && counts(r));
  if (!gentle && entry && (fresh || (preparing && !alreadyPlayed))) {
    const { id, song, progress } = entry;
    const whole = score(finale, id);
    const trouble = visit?.song?.performance?.trouble ?? visit?.song?.work?.trouble;
    const lastPart = visit?.song?.completed.findLast((i) => i % 3 !== 1);
    const phrase =
      trouble !== undefined && whole[trouble]
        ? phraseOf(whole[trouble])
        : fresh && lastPart !== undefined
          ? Math.floor(lastPart / 3)
          : preparing
            ? Math.min(3, Math.floor(progress.resume / 3))
            : visit?.song?.performance
              ? 0
              : undefined;
    if (phrase !== undefined && song.titles[phrase]) {
      const start =
        trouble === undefined || !whole[trouble]
          ? whole.findIndex((step) => phraseOf(step) === phrase)
          : Math.max(0, Math.min(trouble - 1, whole.length - 3));
      const excerpt = whole
        .slice(start, start + 3)
        .map((step) => ({ ...step, keys: [step.right!] }));
      const notes = excerpt.map((step) => step.right!);
      plan.recall = {
        songId: id,
        song: song.title + ' · ' + song.titles[phrase],
        example: clip(excerpt, song.tempo),
        guided:
          !progress.completed.has(phrase * 3) &&
          !progress.completed.has(phrase * 3 + 2) &&
          !progress.takes.length,
        sourceId: visit?.id ?? id,
        skill: 'keys',
        alternate: false,
        yesterday: !!visit && daysBetween(visit.startTs, now) === 1,
        cues: melody(notes),
      };
      return plan;
    }
  }
  // Keep yesterday's recall on alternate days. A song assignment above
  // always owns the warm-up, and the short practice keeps its original flow.
  if (minutes === 10 && !plan.assignment && !alreadyPlayed) {
    const earlier = past.filter((row) => row.daily && counts(row));
    if (
      !familiar ||
      (!earlier.at(-1)?.studies?.some(isPathAttempt) &&
        (earlier.length % 2 === 0 ||
          past.some((row) => row.studies?.some(isPathAttempt))))
    ) {
      plan.study = warmupFor(
        journey({ path, firstSession: { profile } }, past, now),
        gentle
      );
      if (plan.study) return plan;
    }
  }
  if (!familiar || alreadyPlayed) return plan;
  const { skill, alternate: previous, ts, id } = familiar;
  const cues = pieceFor(skill, previous, familiar.etude).cues;
  plan.recall = {
    etude: familiar.etude,
    sourceId: id,
    skill,
    alternate: previous,
    yesterday: daysBetween(ts, now) === 1,
    cues: familiar.etude
      ? cues.slice(0, 4)
      : skill === 'rhythm'
        ? cues
        : cues.slice(0, 2),
  };
  return plan;
}
