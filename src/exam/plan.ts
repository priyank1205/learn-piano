import type { StudyAttempt } from '../curriculum/progress.ts';
import { recoveryFor, type PracticeAttempt, type Spot } from './recovery.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import type { Take } from '../daily/music.ts';
import type { SessionRow } from '../store/types.ts';
import { DAY_MS, dayStart, daysBetween } from '../store/weeks.ts';

export const papers = ['technique', 'reading', 'piece', 'ear'] as const;
export type Paper = (typeof papers)[number];
export const paperNames: Record<Paper, string> = {
  technique: 'Technique',
  reading: 'Sight-reading',
  piece: 'Unseen piece',
  ear: 'Playing by ear',
};

/** What a paper needs. Notes are attacks that matched, on time or not. */
export const passMarks: Record<Paper, { notes: number; pulse: number }> = {
  technique: { notes: 0.9, pulse: 0.85 },
  reading: { notes: 0.9, pulse: 0.85 },
  piece: { notes: 0.9, pulse: 0.8 },
  ear: { notes: 0.75, pulse: 0.75 },
};
export const meets = (paper: Paper, accuracy: number, pulse?: number) =>
  accuracy >= passMarks[paper].notes &&
  (pulse === undefined || pulse >= passMarks[paper].pulse);

export interface ExamEvidence {
  stage: string;
  paper: Paper;
  /** The exact draw, so it is never set twice. */
  item: string;
  title: string;
  accuracy: number;
  pulse?: number;
  cue: string;
  take?: Take;
  spot?: Spot;
}
export type ExamAttempt = StudyAttempt & { exam: ExamEvidence };

/** All four papers count together when they are passed this close to each other. */
export const WINDOW_DAYS = 14;
/** A second set this much later shows the skills lasted. */
export const RECHECK_DAYS = 7;

export function examAttempts(rows: readonly SessionRow[], now: number) {
  return rows
    .flatMap((r) => r.studies ?? [])
    .filter((a): a is ExamAttempt => !!a.exam && a.ts <= now)
    .sort((a, b) => a.ts - b.ts);
}

function standing(
  stage: string,
  number: number,
  all: ExamAttempt[],
  now: number,
  practices: PracticeAttempt[]
) {
  const attempts = all.filter((a) => a.exam.stage === stage);
  const completions: number[] = [];
  const held = new Map<Paper, ExamAttempt>();
  const expire = (at: number) => {
    for (const [paper, a] of held)
      if (daysBetween(a.ts, at) > WINDOW_DAYS) held.delete(paper);
  };
  const rests = (at: number) =>
    completions.length > 0 && daysBetween(completions.at(-1)!, at) < RECHECK_DAYS;
  for (const a of attempts) {
    if (rests(a.ts)) continue;
    expire(a.ts);
    if (a.result === 'pass') held.set(a.exam.paper, a);
    if (held.size < papers.length) continue;
    completions.push(a.ts);
    held.clear();
  }
  expire(now);
  const resting = rests(now);
  const status = papers.map((paper) => {
    const history = attempts.filter((a) => a.exam.paper === paper);
    const last = history.at(-1);
    const passed = held.has(paper);
    // One try a day keeps a paper a check, not a drill.
    const tomorrow = !passed && !!last && daysBetween(last.ts, now) === 0;
    const repair =
      last?.result === 'retry' && !passed && !resting
        ? recoveryFor(
            last,
            practices,
            now,
            history.length - history.findLastIndex((a) => a.result === 'pass') - 2
          )
        : undefined;
    return {
      paper,
      last,
      passed,
      tomorrow,
      repair,
      open: !resting && !passed && !tomorrow && (!repair || repair.ready),
    };
  });
  return {
    stage,
    number,
    attempts,
    status,
    passes: completions,
    level: completions.length > 1 ? 'confirmed' : completions.length ? 'passed' : 'open',
    // Local midnight, so a check late at night opens on the right day.
    opensAt: resting
      ? dayStart(dayStart(completions.at(-1)!) + RECHECK_DAYS * DAY_MS + DAY_MS / 2)
      : undefined,
    count: status.filter((s) => s.passed).length,
    next: status.find((s) => s.open)?.paper,
  } as const;
}
export type Standing = ReturnType<typeof standing>;

export function examPlan(
  rows: readonly SessionRow[],
  now: number,
  active = 0,
  /** Where the pianist joined the path. Earlier stages were never taught here. */
  start = 0
) {
  const all = examAttempts(rows, now);
  const practices = rows
    .flatMap((r) => r.studies ?? [])
    .filter((a): a is PracticeAttempt => !!a.repair && a.ts <= now)
    .sort((a, b) => a.ts - b.ts);
  const stages = syllabus.map((s, i) => standing(s.id, i, all, now, practices));
  // Finish a set that is under way, then check the stage behind the current
  // one, which has been taught in full. Someone who has just joined has none
  // behind them, so they get the stage they are on.
  const current =
    stages.find((s) => s.count > 0) ??
    stages.slice(start, active).findLast((s) => s.level === 'open') ??
    stages.find(
      (s) => s.number < active && s.level === 'passed' && s.opensAt === undefined
    ) ??
    stages[active]!;
  return { all, stages, current };
}
export type ExamPlan = ReturnType<typeof examPlan>;

/** The paper most worth practising after a recent miss, for the planner. */
export function examNeed(rows: readonly SessionRow[], now: number) {
  const latest = new Map<string, ExamAttempt>();
  for (const a of examAttempts(rows, now))
    latest.set(a.exam.stage + '/' + a.exam.paper, a);
  return [...latest.values()]
    .filter((a) => a.result === 'retry' && daysBetween(a.ts, now) <= WINDOW_DAYS)
    .sort((a, b) => b.ts - a.ts)[0];
}
