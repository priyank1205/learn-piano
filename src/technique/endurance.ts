import type { StudyAttempt } from '../curriculum/progress.ts';
import type { Take } from '../daily/music.ts';
import { gradeSequence } from '../grade/sequence.ts';
import { tendency, tendencyCue } from '../grade/tendency.ts';
import type { EventGrade } from '../grade/types.ts';
import type { NormalizedEvent } from '../midi.ts';
import type { SessionRow, Settings } from '../store/types.ts';
import { DAY_MS } from '../store/weeks.ts';
import { timedSpecification } from '../curriculum/check.ts';
import { byId, lessons, type Lesson } from './course.ts';
import type { Exercise } from './music.ts';
import {
  attempts,
  comfortable,
  techniquePlan,
  type Ease,
  type RecordOfPlay,
  type TechniqueState,
} from './plan.ts';

// Stamina at the piano is ease that lasts. It is trained with a movement the
// pianist already plays comfortably, below its best tempo, with a breath
// between rounds. The time grows only after a run that stayed even and easy.
export const ladder = [30, 45, 60, 90, 120, 180] as const;
/** Enough to compare the opening rounds with the last ones. */
const FEWEST_ROUNDS = 3;
const TEMPO = 0.8;

export interface RoundScore {
  hits: number;
  onTime: number;
  total: number;
  /** Spread of the timing errors in ms. */
  sd?: number;
}
export interface EnduranceRecord {
  lesson: string;
  /** The rung this run was aiming at. */
  seconds: number;
  rounds: RoundScore[];
  planned: number;
  held: boolean;
}
export type EnduranceAttempt = StudyAttempt & {
  technique: RecordOfPlay & { endurance: EnduranceRecord };
};

export const history = (rows: readonly SessionRow[], now: number) =>
  rows
    .flatMap((r) => r.studies ?? [])
    .filter((a): a is EnduranceAttempt => !!a.technique?.endurance && a.ts <= now)
    .sort((a, b) => b.ts - a.ts);

/** Movements that have earned longer runs, most recently played first. */
export function choices(rows: readonly SessionRow[], now: number) {
  const seen = new Map<string, { lesson: Lesson; bpm: number; ts: number }>();
  for (const a of attempts(rows, now)) {
    const lesson = byId(a.technique.lesson);
    if (!lesson?.exercise.bpm || !comfortable(a)) continue;
    const bpm = a.bpm ?? lesson.exercise.bpm;
    const known = seen.get(lesson.id);
    if (!known) seen.set(lesson.id, { lesson, bpm, ts: a.ts });
    else known.bpm = Math.max(known.bpm, bpm);
  }
  return [...seen.values()].map(({ lesson, bpm }) => ({
    lesson,
    bpm: Math.max(36, Math.round(bpm * TEMPO)),
  }));
}
export type Choice = ReturnType<typeof choices>[number];

/** The shortest rung that fits enough rounds. Slow, long patterns start higher. */
export function lowest({ lesson, bpm }: Choice) {
  const i = ladder.findIndex((s) => roundsIn(lesson, s, bpm) >= FEWEST_ROUNDS);
  return i < 0 ? ladder.length - 1 : i;
}
/** The next rung for one movement. A tense run steps back down. */
export function rung(all: readonly EnduranceAttempt[], choice: Choice) {
  return Math.max(lowest(choice), climb(all, choice.lesson.id));
}
function climb(all: readonly EnduranceAttempt[], id: string) {
  const last = all.find((a) => a.technique.endurance.lesson === id);
  if (!last) return 0;
  const at = Math.max(
    0,
    ladder.findIndex((s) => s === last.technique.endurance.seconds)
  );
  if (last.technique.ease !== 'easy') return Math.max(0, at - 1);
  return last.technique.endurance.held ? Math.min(ladder.length - 1, at + 1) : at;
}
export const best = (all: readonly EnduranceAttempt[], id?: string) =>
  Math.max(
    0,
    ...all
      .filter((a) => a.result === 'pass' && (!id || a.technique.endurance.lesson === id))
      .map((a) => a.technique.endurance.seconds)
  );

export function endurancePlan(
  rows: readonly SessionRow[],
  now: number,
  settings?: TechniqueState
) {
  const all = history(rows, now);
  const options = choices(rows, now);
  const latest = all[0];
  const pick =
    options.find((o) => o.lesson.id === latest?.technique.endurance.lesson) ?? options[0];
  return {
    all,
    options,
    pick,
    pause: techniquePlan(rows, now, settings).pause,
    // One long run a day is plenty.
    today: !!latest && now - latest.ts < DAY_MS / 2 && latest.result === 'pass',
  };
}

export interface Run {
  lesson: Lesson;
  bpm: number;
  seconds: number;
  study: Exercise;
  rounds: number;
  /** Beats in one round, its breath included. */
  span: number;
  /** Steps in one round. */
  size: number;
}
const spanOf = ({ exercise: ex }: Lesson) =>
  (Math.ceil(ex.beats / ex.meter) + 1) * ex.meter;
// The last round needs no breath after it.
const roundsIn = (lesson: Lesson, seconds: number, bpm: number) =>
  Math.round(((seconds * bpm) / 60 + lesson.exercise.meter) / spanOf(lesson));
/** Whole rounds of the exercise with one bar off the keys between them. */
export function build(lesson: Lesson, seconds: number, bpm: number): Run {
  const ex = lesson.exercise;
  const span = spanOf(lesson);
  const rounds = Math.max(FEWEST_ROUNDS, roundsIn(lesson, seconds, bpm));
  const steps = Array.from({ length: rounds }, (_, r) =>
    ex.steps.map((s) => ({ ...s, at: s.at + r * span }))
  ).flat();
  return {
    lesson,
    bpm,
    seconds,
    rounds,
    span,
    size: ex.steps.length,
    study: {
      ...ex,
      bpm,
      steps,
      beats: rounds * span - ex.meter,
      fingers: Array.from({ length: rounds }, () => ex.fingers).flat(),
    },
  };
}
export const clockTime = (run: Run) => Math.round((run.study.beats * 60) / run.bpm);

export interface Verdict {
  rounds: RoundScore[];
  held: boolean;
  title: string;
  message: string;
}
const share = (rounds: readonly RoundScore[], of: 'hits' | 'onTime') =>
  rounds.reduce((n, r) => n + r[of], 0) / rounds.reduce((n, r) => n + r.total, 0);
const spread = (rounds: readonly RoundScore[]) => {
  const list = rounds.flatMap((r) => (r.sd === undefined ? [] : [r.sd]));
  return list.length ? list.reduce((a, b) => a + b, 0) / list.length : undefined;
};

/** Marks each round on its own grid, then compares the start with the end. */
export function judge(
  run: Run,
  events: NormalizedEvent[],
  start: number,
  settings: Pick<Settings, 'splitPoint' | 'legatoBandMs'>,
  stoppedAt = Infinity
): Verdict {
  const beat = 60000 / run.bpm;
  const ex = run.lesson.exercise;
  const rounds: RoundScore[] = [];
  const grades: EventGrade[] = [];
  for (let r = 0; r < run.rounds; r++) {
    const from = start + r * run.span * beat;
    const to = from + ex.beats * beat;
    if (to > stoppedAt) break;
    // The breath between rounds keeps these windows from ever overlapping.
    const pad = (ex.meter * beat) / 2;
    const { perEvent } = gradeSequence(
      events.filter((e) => e.ts >= from - pad && e.ts < to + pad),
      timedSpecification(
        { ...ex, bpm: run.bpm },
        'endurance/' + run.lesson.id,
        'technique',
        run.bpm,
        from,
        settings
      )
    );
    grades.push(...perEvent);
    const hits = perEvent.filter((e) => ['on-time', 'early', 'late'].includes(e.status));
    const errors = hits.map((e) => e.timingErrorMs ?? 0);
    const mean = errors.reduce((a, b) => a + b, 0) / (errors.length || 1);
    rounds.push({
      hits: hits.length,
      onTime: hits.filter((e) => e.status === 'on-time').length,
      total: perEvent.length,
      sd:
        errors.length > 1
          ? Math.round(
              Math.sqrt(errors.reduce((n, e) => n + (e - mean) ** 2, 0) / errors.length)
            )
          : undefined,
    });
  }
  const none = !events.some((e) => e.type === 'on');
  if (!rounds.length || none)
    return {
      rounds,
      held: false,
      title: none && rounds.length ? 'No notes heard' : 'Stopped early',
      message:
        none && rounds.length
          ? 'Check that your keyboard is connected and start after the count-in.'
          : 'Stopping when something feels off is the right call.',
    };
  const third = Math.max(1, Math.floor(rounds.length / 3));
  const opening = rounds.slice(0, third);
  const closing = rounds.slice(-third);
  const early = spread(opening);
  const late = spread(closing);
  const settled = share(opening, 'hits') >= 0.9 && share(opening, 'onTime') >= 0.85;
  const looser =
    share(opening, 'onTime') - share(closing, 'onTime') >= 0.15 ||
    share(opening, 'hits') - share(closing, 'hits') >= 0.1 ||
    (early !== undefined &&
      late !== undefined &&
      late > early * 1.6 &&
      late - early > 15);
  const complete = rounds.length === run.rounds;
  const steady = share(closing, 'hits') >= 0.9 && share(closing, 'onTime') >= 0.85;
  if (!settled)
    return {
      rounds,
      held: false,
      title: 'Settle the pattern first',
      message:
        'The opening rounds were still uneven. Go back to the study, then try a longer run.',
    };
  if (looser || !steady) {
    const slip = rounds.findIndex(
      (r) =>
        share([r], 'onTime') <= share(opening, 'onTime') - 0.15 ||
        share([r], 'hits') <= share(opening, 'hits') - 0.15 ||
        (early !== undefined &&
          r.sd !== undefined &&
          r.sd > early * 1.6 &&
          r.sd - early > 15)
    );
    const habit = tendency(grades);
    return {
      rounds,
      held: false,
      title: 'It loosened towards the end',
      message:
        (slip > 0
          ? 'Even through round ' + slip + ', then the timing spread out. '
          : 'The last rounds were less even than the first. ') +
        (habit?.kind === 'rushing' || habit?.kind === 'dragging'
          ? tendencyCue(habit)
          : 'That’s often where effort creeps in. Stay at this length next time and let go fully in each breath.'),
    };
  }
  return {
    rounds,
    held: complete,
    title: complete ? 'Even to the end' : 'A shorter run',
    message: complete
      ? 'The last rounds were as even as the first.'
      : 'The rounds you played stayed even. Come back to this length when you’re fresh.',
  };
}

export function saveRun(
  run: Run,
  verdict: Verdict,
  ease: Ease,
  take: Take,
  ts: number,
  ms: number
): EnduranceAttempt {
  const { rounds, held, message } = verdict;
  return {
    key: 'endurance/' + run.lesson.id,
    ts,
    ms,
    mode: 'timed',
    bpm: run.bpm,
    result: ease !== 'easy' ? 'practice' : held ? 'pass' : 'retry',
    technique: {
      lesson: 'endurance.' + run.lesson.id,
      ease,
      message,
      take,
      onTime: rounds.reduce((n, r) => n + r.onTime, 0),
      endurance: {
        lesson: run.lesson.id,
        seconds: run.seconds,
        rounds,
        planned: run.rounds,
        held,
      },
    },
  };
}
export const label = (seconds: number) =>
  seconds < 60 ? seconds + ' sec' : seconds / 60 + ' min';
/** Where to start when nothing has been passed yet. */
export const starter = lessons.find((l) => l.exercise.bpm)!;
