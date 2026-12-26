import { planDay } from '../daily/schedule.ts';
import { studios } from '../daily/studios.ts';
import { progression } from '../mastery/progression.ts';
import { entryFor } from '../curriculum/entry.ts';
import { tuneById } from '../book/tunes.ts';
import { journey, stageNumber } from '../curriculum/progress.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import { coachedPlan, tracks, type Track } from '../daily/coach.ts';
import { earPlan } from '../ear/lessons.ts';
import { examPlan, paperNames, papers } from '../exam/plan.ts';
import { practiceFor, reviewFocus } from '../exam/review.ts';
import { improvPlan } from '../improv/path.ts';
import { atStage, stageOf } from '../mastery/repertoire.ts';
import { hoursFor, yearsText } from '../lesson/hours.ts';
import { setPieces, taught } from '../lesson/pieces/index.ts';
import { UPPER } from '../lesson/stages.ts';
import { nameOf } from '../lesson/open.ts';
import type { PieceId } from '../lesson/plan.ts';
import { openPieces } from '../lesson/today.ts';
import { diplomaPick } from '../diploma/plan.ts';
import { nextStep, setPlan } from '../lesson/progress.ts';
import { musicalityPlan } from '../musicality/plan.ts';
import { readingPlan } from '../reading/levels.ts';
import { piece, songUrl, type SongId } from '../song/catalog.ts';
import { barUrl } from '../song/skills/progress.ts';
import type { RepRow, SessionRow, Settings } from '../store/types.ts';
import {
  counts,
  DAY_MS,
  dayStart,
  daysBetween,
  nextReturnMode,
  weekStart,
} from '../store/weeks.ts';
import { url as techniqueUrl } from '../technique/course.ts';
import { endurancePlan, label, ladder, rung } from '../technique/endurance.ts';
import { techniquePlan } from '../technique/plan.ts';
import { theoryPlan } from '../theory/course.ts';

import { preferences, usual, type Emphasis } from './preferences.ts';
export * from './preferences.ts';

/** Local calendar arithmetic, so a clock change never moves a day. */
const addDays = (ts: number, n: number) => {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();
};
const monthStart = (ts: number, n = 0) => {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime();
};

type Inputs = {
  settings: Settings;
  reps: readonly RepRow[];
  rows: readonly SessionRow[];
  now: number;
};

/* Pace */

const HISTORY_DAYS = 56;
/** Sessions of evidence before the pianist's own pace outweighs the guess. */
const TRUST = 12;
/** A guess at sessions per path step. Later stages ask for much more per step. */
export const stepCost = (stage: number) => 1 + stage * 0.5;

function pathAt({ settings, rows }: Inputs, at: number) {
  const reflections = Object.fromEntries(
    Object.entries(settings.path?.reflections ?? {}).filter(([, r]) => r.ts <= at)
  );
  return journey(
    { ...settings, path: { ...settings.path, reflections } },
    rows.filter((r) => r.startTs <= at),
    at
  );
}
const doneCost = (path: ReturnType<typeof journey>) =>
  path.stages.reduce((sum, s) => sum + s.cleared * stepCost(s.number), 0);

/** Practice days a week and work per session, blended with a cautious guess. */
export function pace(input: Inputs) {
  const { settings, rows, now } = input;
  const want = preferences(settings.planner, pathAt(input, now).active.number);
  const played = rows.filter((r) => counts(r) && r.startTs <= now);
  const first = Math.min(now, ...played.map((r) => r.startTs));
  const from = Math.max(dayStart(first), addDays(now, -HISTORY_DAYS));
  const recent = played.filter((r) => r.startTs >= from);
  const days = new Set(recent.map((r) => dayStart(r.startTs))).size;
  const weeks = played.length ? (daysBetween(from, now) + 1) / 7 : 0;
  // Chosen days count as two weeks of evidence, then real ones take over.
  const perWeek = (want.days.length * 2 + days) / (2 + weeks);
  const work = Math.max(0, doneCost(pathAt(input, now)) - doneCost(pathAt(input, from)));
  const speed = (work + TRUST) / (days + TRUST);
  // Extra blocks help, but not in proportion to the clock.
  const reach = 1 + (want.minutes - 10) / 40;
  return { perWeek, speed, weekly: perWeek * speed * reach, days, personal: days >= 6 };
}
export type Pace = ReturnType<typeof pace>;

/* Week */

export interface Block {
  title: string;
  detail: string;
  href: string;
}
export interface Day {
  ts: number;
  state: 'played' | 'today' | 'planned' | 'free';
  minutes: number;
  /** What was actually played. */
  done: string[];
  focus?: Block;
  action?: string;
  extras: Block[];
}

const taskName = (row: SessionRow) => {
  const names = new Set<string>();
  if (row.daily?.phrases) names.add('Daily session');
  for (const a of row.studies ?? [])
    names.add(
      a.repair
        ? 'Practice · ' + paperNames[a.repair.paper]
        : a.exam
          ? 'Exam · ' + paperNames[a.exam.paper]
          : a.stagePiece
            ? piece(a.stagePiece.id).title
            : a.piece
              ? nameOf(a.piece.id as PieceId).title
              : a.tune
                ? (tuneById(a.tune.id)?.title ?? 'Tune book')
                : a.technique
                  ? 'Technique'
                  : a.reading
                    ? 'Sight-reading'
                    : a.ear
                      ? 'Ear training'
                      : a.theory
                        ? 'Music theory'
                        : a.improv
                          ? 'Improvisation'
                          : a.performance
                            ? 'Performance'
                            : a.rehearsal
                              ? 'Practice loop'
                              : a.musicality
                                ? 'Musicality'
                                : 'Learning path'
    );
  if (row.song) names.add(piece(row.song.id as SongId).title);
  if (row.reps) names.add('Drills');
  return [...names];
};

const isTrack = (e: Emphasis): e is Track => e in tracks;

export function weekPlan(input: Inputs) {
  const { settings, reps, rows, now } = input;
  const want = preferences(settings.planner, pathAt(input, now).active.number);
  const monday = weekStart(now);
  const today = dayStart(now);
  const day = planDay(input);
  const coach = day.coach.options.length
    ? day.coach
    : coachedPlan(settings, reps, rows, now);
  const technique = techniquePlan(
    rows,
    now,
    settings.technique,
    entryFor(settings, 'technique')
  );
  const path = pathAt(input, now);
  const exam = examPlan(rows, now, path.active.number, path.start);
  const review = settings.coach?.teacher
    ? undefined
    : reviewFocus(settings.exam?.reviews, now);
  const gentle = nextReturnMode(rows, now) !== 'normal';
  const order = coach.options.map((o) => o.track);
  const lesson = (track: Track): Block => {
    const option = coach.options.find((o) => o.track === track)!;
    return { title: tracks[track].name, detail: option.title, href: '#/daily' };
  };

  const music = musicalityPlan(settings, rows, now).next.lesson;
  const place = coach.place;
  const set = openPieces(setPlan(rows, now), path.active.stage.id, 1).at(-1);
  const diploma =
    !gentle && !technique.pause ? diplomaPick(settings, rows, now, true) : undefined;
  const pieces: Block | undefined = diploma
    ? {
        title: 'Diploma',
        detail: diploma.title + ' · ' + diploma.reason,
        href: '#/diploma?work=' + diploma.id,
      }
    : set
      ? {
          title: 'Set piece',
          detail: piece(set.piece.id).title + ' · ' + nextStep(set),
          href: '#/piece?minutes=' + Math.max(10, want.minutes - 10),
        }
      : place && {
          title: 'Your piece',
          detail: piece(place.song).title + ' · Bar ' + place.bar,
          href: barUrl(place),
        };
  // Hands rest for the day after pain, so nothing here asks them to work.
  const moves: Block | undefined = technique.pause
    ? undefined
    : {
        title: 'Technique',
        detail: technique.next.lesson.title,
        href: techniqueUrl(technique.next.lesson),
      };
  const long = endurancePlan(rows, now, settings.technique);
  const stamina: Block | undefined =
    !technique.pause && long.pick
      ? {
          title: 'Endurance',
          detail:
            label(ladder[rung(long.all, long.pick)]!) + ' · ' + long.pick.lesson.title,
          href: '#/technique?endurance',
        }
      : undefined;
  const paper =
    !coach.checkpoint &&
    !gentle &&
    !technique.pause &&
    exam.current.number < path.active.number
      ? exam.current.next
      : undefined;
  const asked: Block | undefined = review && {
    title: 'From your teacher',
    detail: review.criterion.title,
    href: practiceFor[review.criterion.id].href,
  };
  const favourite =
    want.emphasis === 'technique' ? moves : want.emphasis === 'pieces' ? pieces : asked;
  const others = [
    asked,
    moves,
    pieces,
    stamina,
    {
      title: 'Musicality',
      detail: music.title,
      href: '#/musicality',
    } satisfies Block,
  ].filter((b): b is Block => !!b && b !== favourite);

  const slots = Math.round((want.minutes - 10) / 10);
  let turn = 0;
  let recheck = settings.coach?.teacher?.due;
  const dates = settings.live?.projects?.some(
    (p) =>
      p.date &&
      (p.key === settings.concert?.pinned ||
        (settings.live?.active && p.key === settings.live.current))
  );
  const recent = rows.filter((r) => r.startTs >= monday && r.startTs <= now && counts(r));
  let extra = 0;
  const days = Array.from({ length: 7 }, (_, i): Day => {
    const ts = addDays(monday, i);
    const played = recent.filter((r) => dayStart(r.startTs) === ts);
    const base = {
      ts,
      minutes: played.reduce((n, r) => n + r.durationMin, 0),
      done: [...new Set(played.flatMap(taskName))],
      extras: [],
    };
    if (
      ts === today &&
      (day.mode === 'rest' ||
        day.mode === 'resume' ||
        day.bookmark ||
        day.mode === 'focus' ||
        (day.mode === 'done' && !played.length) ||
        (day.mode === 'timed' && day.minutes === 3))
    ) {
      const timed = day.mode === 'timed' || day.mode === 'focus' || day.mode === 'resume';
      return {
        ...base,
        state: 'today',
        action: day.action,
        minutes: timed ? day.total : base.minutes,
        focus: {
          title: day.title,
          detail:
            (day.bookmark ? 'In progress · ' : timed ? day.total + ' min · ' : '') +
            (day.lead?.label ?? day.detail),
          href: '#/daily',
        },
      };
    }
    if (played.length) return { ...base, state: 'played' };
    const free = ts === today ? day.free : !want.days.includes(i);
    if (ts < today || free) return { ...base, state: ts === today ? 'today' : 'free' };
    const n = turn++;
    if (ts > today && dates && !gentle) {
      const event = studios({ ...input, now: ts }, want.minutes, {}).options.find(
        (o) => o.area === 'live' && o.priority >= 100
      );
      if (event)
        return {
          ...base,
          state: 'planned',
          action: 'Rehearsal',
          focus: { title: event.title, detail: event.label, href: '#/daily' },
        };
    }
    if (ts > today && recheck && recheck <= ts) {
      const task = planDay({ ...input, now: ts }).lead;
      if (task?.area === 'teacher') {
        recheck = undefined;
        return {
          ...base,
          state: 'planned',
          focus: { title: task.title, detail: task.label, href: '#/daily' },
          action: 'Recheck',
        };
      }
    }
    // The chosen emphasis takes every other day. The rest keep rotating, which
    // is what the daily coach does with them too.
    const rest = order.filter((t) => t !== want.emphasis);
    const track =
      n === 0
        ? order[0]!
        : isTrack(want.emphasis)
          ? n % 2 === (order[0] === want.emphasis ? 0 : 1)
            ? want.emphasis
            : rest[Math.floor(n / 2) % rest.length]!
          : order[n % order.length]!;
    const extras: Block[] = [];
    const blocks = ts === today && (day.advanced || day.today.minutes) ? 0 : slots;
    for (let slot = 0; slot < blocks && !(gentle && n < 2); slot++) {
      const block =
        favourite && (extra % 2 === 0 || !others.length)
          ? favourite
          : others[Math.floor(favourite ? extra / 2 : extra) % others.length]!;
      extra++;
      if (!extras.includes(block)) extras.push(block);
    }
    return {
      ...base,
      state: ts === today ? 'today' : 'planned',
      focus:
        gentle && n < 2
          ? {
              title: 'Something familiar',
              detail: 'An easy way back in',
              href: '#/daily',
            }
          : ts === today &&
              (day.coach.tune?.stagePiece || day.coach.rehearsal || day.advanced)
            ? { title: day.title, detail: day.detail, href: '#/daily' }
            : ts === today && day.coach.tune
              ? { ...lesson(track), title: day.coach.tune.title }
              : n === 0 && coach.checkpoint?.task
                ? {
                    title: coach.checkpoint.task.title,
                    detail:
                      'Stage ' +
                      (coach.checkpoint.stage.number + 1) +
                      ' · ' +
                      coach.checkpoint.task.label,
                    href: '#/daily',
                  }
                : n === 0 && coach.tune?.stagePiece
                  ? {
                      title: coach.tune.title,
                      detail: coach.tune.reason,
                      href: '#/daily',
                    }
                  : lesson(track),
      extras,
    };
  });
  // One paper, on the last practice day, when there is a taught stage to check.
  const last = days.findLast((d) => d.focus && !d.action && d.ts > today);
  if (paper && last)
    last.extras = [
      ...last.extras,
      {
        title: 'Exam · ' + paperNames[paper],
        detail: 'Stage ' + (exam.current.number + 1) + ' · About 3 min',
        href: '#/exam?stage=' + exam.current.stage + '&paper=' + paper,
      },
    ];
  const minutes = recent.reduce((n, r) => n + r.durationMin, 0);
  return {
    days,
    gentle,
    rest: day.mode === 'rest',
    played: new Set(recent.map((r) => dayStart(r.startTs))).size,
    minutes,
  };
}
export type WeekPlan = ReturnType<typeof weekPlan>;

/* Month */

export interface Goal {
  title: string;
  detail: string;
  href: string;
  done: number;
  target: number;
}

type Area = Track | 'technique';
const areas: Record<Area, { title: string; unit: string; href: string }> = {
  technique: { title: 'Technique', unit: 'exercise', href: '#/technique' },
  reading: { title: 'Sight-reading', unit: 'level', href: '#/reading' },
  ear: { title: 'Ear training', unit: 'level', href: '#/ear' },
  theory: { title: 'Music theory', unit: 'idea', href: '#/theory' },
  improv: { title: 'Improvisation', unit: 'goal', href: '#/improv' },
};
function level({ settings, rows }: Inputs, area: Area, at: number) {
  const past = rows.filter((r) => r.startTs <= at);
  const list =
    area === 'technique'
      ? techniquePlan(past, at, settings.technique).progress.map((p) => p.done)
      : area === 'reading'
        ? readingPlan(past, at).progress.map((p) => p.done)
        : area === 'ear'
          ? earPlan(past, at).progress.map((p) => p.done)
          : area === 'theory'
            ? theoryPlan(settings.theory, past, at).progress.map((p) => p.passed)
            : improvPlan(settings.improv, past, at).progress.map((p) => p.done);
  return { done: list.filter(Boolean).length, total: list.length };
}

/**
 * Goals come from where the month began and the pace so far. They shrink to
 * fit the days that are left, so a quiet week never turns into a backlog.
 */
export function monthPlan(input: Inputs) {
  const { settings, rows, now } = input;
  const want = preferences(settings.planner, pathAt(input, now).active.number);
  const start = monthStart(now);
  const end = monthStart(now, 1);
  const played = rows.filter((r) => counts(r) && r.startTs <= now);
  const first = played.length
    ? dayStart(Math.min(...played.map((r) => r.startTs)))
    : dayStart(now);
  const from = Math.max(start, first);
  const speed = pace(input);
  const total = daysBetween(from, end) / 7;
  const left = daysBetween(now, end) / 7;
  const fit = (began: number, current: number, most: number, weekly: number) => {
    const plan = Math.max(1, Math.round(weekly * total));
    const reachable = current - began + Math.max(1, Math.ceil(weekly * left));
    return {
      done: current - began,
      target: Math.min(
        most - began,
        Math.max(current - began, Math.min(plan, reachable))
      ),
    };
  };

  const before = pathAt(input, from - 1);
  const path = pathAt(input, now);
  const cleared = (p: typeof path) => p.stages.reduce((n, s) => n + s.cleared, 0);
  const goals: Goal[] = [];
  const active = path.active;
  if (!path.finished) {
    const steps = fit(
      cleared(before),
      cleared(path),
      path.stages.reduce((n, s) => n + s.total, 0),
      speed.weekly / stepCost(active.number)
    );
    goals.push({
      title: 'Learning path',
      detail: 'Steps in ' + active.stage.title,
      href: active.url,
      ...steps,
    });
  }
  // Carry one unfinished concert milestone into the month. Only actual
  // studio evidence can advance it, never a daily reflection.
  const targets = studios(input, want.minutes, {}).milestones;
  const studio = targets.find((m) => m.count < m.total);
  if (studio) {
    const past = studios({ ...input, now: from - 1 }, want.minutes, {}).milestones.find(
      (m) => m.title === studio.title
    );
    const began = Math.min(studio.count, past?.count ?? 0);
    goals.push({
      title: studio.title,
      detail: studio.next,
      href: studio.href,
      done: studio.count - began,
      target: Math.min(studio.total - began, Math.max(1, studio.count - began)),
    });
  }
  const coach = coachedPlan(settings, input.reps, rows, now);
  const main: Area = isTrack(want.emphasis)
    ? want.emphasis
    : want.emphasis === 'technique'
      ? 'technique'
      : (coach.pick?.track ?? 'reading');
  // Two sides of playing beyond the path. More goals than that is a chore list.
  const chosen = [main, main === 'technique' ? 'reading' : 'technique'] as const;
  for (const area of chosen) {
    if (studio && goals.length >= 3) break;
    const began = level(input, area, from - 1);
    const current = level(input, area, now);
    if (began.done === began.total) continue;
    const share = area === main && want.emphasis !== 'balanced' ? 0.2 : 0.12;
    const { title, unit, href } = areas[area];
    const goal = fit(began.done, current.done, began.total, speed.perWeek * share);
    goals.push({
      title,
      detail: (goal.target === 1 ? 'New ' + unit : 'New ' + unit + 's') + ' passed',
      href,
      ...goal,
    });
  }
  const exam = examPlan(rows, now, active.number, path.start).current;
  if (exam.number < active.number || exam.count > 0)
    goals.push({
      title: 'Stage ' + (exam.number + 1) + ' exam',
      detail:
        exam.opensAt !== undefined
          ? 'Passed. Confirm it later with new material'
          : 'Papers passed on unseen music',
      href: '#/exam?stage=' + exam.stage,
      done: exam.opensAt !== undefined ? papers.length : exam.count,
      target: papers.length,
    });
  return { start, end, goals, pace: speed };
}
export type MonthPlan = ReturnType<typeof monthPlan>;

/* Year */

export interface Chapter {
  number: number;
  title: string;
  goal: string;
  href: string;
  /** Estimated month of finishing, early and late. Late can pass the year. */
  early: number;
  late: number;
  piece?: { id: SongId; title: string; href: string };
}
/** How far off an estimate this rough can be, either way. */
const EARLY = 0.75;
const LATE = 1.6;

const upperHours = hoursFor(taught.map((p) => p.level));
export function yearPlan(input: Inputs) {
  const { settings, rows, now } = input;
  const path = pathAt(input, now);
  const speed = pace(input);
  const want = preferences(settings.planner, pathAt(input, now).active.number);
  const horizon = monthStart(now, 12);
  const goal = settings.songGoal;
  const goalStage = goal ? stageOf(goal) : undefined;
  let weeks = 0;
  const all: Chapter[] = path.finished
    ? []
    : path.stages
        .slice(path.active.number)
        .filter((s) => !s.done)
        .map((s) => {
          // Set pieces take the hours they usually take, however fast the steps go.
          const pieces = setPieces[s.stage.id as keyof typeof setPieces];
          weeks += pieces
            ? (hoursFor(pieces.map((p) => p.level)) * (1 - s.cleared / s.total)) /
              ((speed.perWeek * want.minutes) / 60)
            : ((s.total - s.cleared) * stepCost(s.number)) / Math.max(0.5, speed.weekly);
          const id =
            goal && goalStage === s.number + 1
              ? goal
              : (s.pieces.find((p) => !p.done)?.id ??
                atStage(s.number + 1, 'keys', rows, settings.savedSongs));
          return {
            number: s.number,
            title: s.stage.title,
            goal: s.stage.goal,
            href: '#/path?stage=' + s.stage.id,
            early: now + weeks * EARLY * 7 * DAY_MS,
            late: now + weeks * LATE * 7 * DAY_MS,
            piece: { id, title: piece(id).title, href: songUrl(id) },
          };
        });
  const long = Math.max(want.minutes, path.active.number < UPPER ? usual(UPPER) : 0);
  // The stage in hand is always worth showing, however long it takes.
  const chapters = all.filter((c, i) => !i || c.early < horizon);
  return {
    now,
    horizon,
    chapters,
    milestones: studios(input, want.minutes, {}).milestones,
    later: all.length - chapters.length,
    pace: speed,
    stages: syllabus.map((s) => s.id),
    level: stageNumber(path.active.number),
    finished: path.finished,
    ready: path.finished && progression(settings, rows, now, path).ready,
    // Later stages need longer sessions, so ten minutes is no guide to them.
    upper: {
      hours: upperHours,
      time: yearsText(upperHours, long, speed.perWeek),
      hour: yearsText(upperHours, 60, 6),
      minutes: long,
    },
    song: goal && {
      title: piece(goal).title,
      href: songUrl(goal),
      stage: goalStage!,
      // The stage where the goal sits comfortably, when it is still ahead.
      ahead: goalStage! - 1 > path.active.number,
      name: syllabus[Math.min(syllabus.length, goalStage!) - 1]!.title,
    },
  };
}
export type YearPlan = ReturnType<typeof yearPlan>;
