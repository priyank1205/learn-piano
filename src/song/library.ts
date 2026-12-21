import { stageOf } from '../mastery/repertoire.ts';
import { fingerprint, freshRun, type FirstRun } from '../first/profile.ts';
import type { RepRow, SessionRow } from '../store/types.ts';
import { counts } from '../store/weeks.ts';
import { piece, songIds, type SongId } from './catalog.ts';
import { masteryPlan, reviewLabel } from './mastery.ts';
import { courseProgress, isCourse } from './course/plan.ts';
import { finale, repertoire, songOf } from './score.ts';

type Levels = ReturnType<typeof fingerprint>;

export function fitFor(id: SongId, levels: Levels) {
  const { skills, focus } = piece(id);
  const familiar = skills.filter((s) => levels[s] === 'Strong' || levels[s] === 'Fluent');
  const developing = skills.filter(
    (s) => levels[s] === 'Developing' || levels[s] === 'Exploring'
  );
  const unknown = skills.filter((s) => !levels[s]);
  const next =
    developing.find((s) => levels[s] === 'Exploring') ??
    developing[0] ??
    (unknown.includes(focus) ? focus : unknown[0]) ??
    focus;
  return { familiar, developing, unknown, next };
}

export function collection(
  profile: FirstRun | undefined,
  reps: readonly RepRow[],
  sessions: readonly SessionRow[],
  now: number,
  goal?: SongId
) {
  const levels = fingerprint(profile ?? { ...freshRun(), measuredAt: 0 }, reps);
  const history = sessions.filter((row) => row.startTs <= now && counts(row));
  const bySong = new Map<SongId, SessionRow[]>();
  for (const row of history) {
    const key = songOf(row);
    if (!key) continue;
    const list = bySong.get(key) ?? [];
    list.push(row);
    bySong.set(key, list);
  }
  const entries = songIds.map((id) => {
    const song = piece(id);
    const rows = bySong.get(id) ?? [];
    const path = masteryPlan(rows, now, id);
    const progress = repertoire(rows, id);
    const fit = fitFor(id, levels);
    const course = isCourse(id) ? courseProgress(rows, id) : undefined;
    const inCourse = !!rows.at(-1)?.song?.course;
    const last = rows.at(-1)?.startTs;
    const status = inCourse
      ? course?.finished
        ? 'Played through'
        : 'Learning'
      : path.phase === 'Retain'
        ? 'Maintaining'
        : path.phase !== 'Learn'
          ? 'Mastering'
          : last !== undefined
            ? 'Learning'
            : 'New';
    const detail =
      inCourse && course
        ? course.finished
          ? 'Full score'
          : course.joined + ' of ' + course.total + ' sections joined'
        : path.phase === 'Retain' && path.due
          ? reviewLabel(path.due, now)
          : path.phase !== 'Learn'
            ? path.phase
            : progress.completed.size
              ? progress.completed.size + ' of ' + finale + ' parts'
              : song.skill;
    return {
      id,
      song,
      goal: goal === id,
      progress,
      path,
      fit,
      last,
      status,
      detail,
      course,
      inCourse,
    };
  });
  // Aim for a single stretch. More demanding arrangements need more evidence.
  const rank = ({ song, fit }: (typeof entries)[number]) => {
    const difficulty = {
      Starter: 0,
      Beginner: 1,
      Improver: 2,
      Intermediate: 3,
      'Upper intermediate': 4,
      Advanced: 5,
      Concert: 6,
    }[song.level];
    const gaps = fit.developing.length + fit.unknown.length;
    const interest = profile?.goals.includes('ear') && song.skills.includes('ear');
    return (
      fit.familiar.length * 3 -
      (song.stage && !fit.familiar.length ? 4 : 0) -
      gaps * 2 -
      difficulty +
      (gaps === 1 ? 2 : 0) +
      (interest ? 1.5 : 0)
    );
  };
  function choose(shelf: typeof entries, inOrder = false) {
    const due = shelf
      .filter((e) => e.path.due && e.path.due <= now)
      .sort((a, b) => a.path.due! - b.path.due!)[0];
    const recent = shelf
      .filter((e) => e.last !== undefined && !e.path.resting)
      .sort((a, b) => b.last! - a.last!)[0];
    const pinned = shelf.find((e) => e.goal);
    const unplayed = shelf.filter((e) => e.status === 'New');
    if (!inOrder) unplayed.sort((a, b) => rank(b) - rank(a));
    const featured = pinned ?? due ?? recent ?? unplayed[0] ?? shelf[0]!;
    return { featured, due, pinned, recent };
  }
  const { featured, due, pinned, recent } = choose(entries);
  const classics = entries.filter((e) => e.song.genre === 'Classical');
  const classicalPick = choose(classics, true).featured;
  return { entries, featured, due, pinned, recent, classics, classicalPick };
}

export type Entry = ReturnType<typeof collection>['entries'][number];

export type Filters = Partial<
  Record<'q' | 'genre' | 'level' | 'mood' | 'skill' | 'stage' | 'limit', string>
>;
function normalize(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
export function browse(shelf: Entry[], filters: Filters, stage: number) {
  const words = normalize(filters.q ?? '').split(' ');
  return shelf
    .filter(({ id, song }) => {
      if (filters.stage && stageOf(id) !== Number(filters.stage)) return false;
      if (
        (['mood', 'genre', 'level', 'skill'] as const).some(
          (key) => filters[key] && filters[key] !== song[key]
        )
      )
        return false;
      const search = normalize(
        [song.composer, song.title, song.reference, song.skill, id].join(' ')
      );
      return words.every((word) => search.includes(word));
    })
    .sort((a, b) => {
      const priority = (e: Entry) =>
        e.goal
          ? -100
          : e.status !== 'New'
            ? -50
            : Math.abs(stageOf(e.id) - stage) * 2 + Number(stageOf(e.id) > stage);
      return priority(a) - priority(b);
    });
}
