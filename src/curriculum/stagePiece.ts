import { KNOWN, passMarks } from '../book/progress.ts';
import type { TunePick } from '../book/today.ts';
import type { Feedback } from '../reading/check.ts';
import type { Part } from '../reading/music.ts';
import type { Trace } from '../portfolio/capture.ts';
import { piece, type SongId } from '../song/catalog.ts';
import { courses, isCourse } from '../song/course/plan.ts';
import { finale, score, songOf } from '../song/score.ts';
import { nodeById } from '../tree.ts';
import type { SessionRow } from '../store/types.ts';
import type { StudyAttempt } from './progress.ts';

export const stageSongs = [
  'first-snow',
  'ode-to-joy',
  'minuet-in-g',
  'mutopia-76',
  'arabesque',
] as const satisfies SongId[];
export type StageSong = (typeof stageSongs)[number];
export const isStageSong = (id?: string | null): id is StageSong =>
  stageSongs.some((s) => s === id);
export const stagePieceUrl = (id: StageSong) => '#/path?piece=' + id;

export interface Passage {
  from: number;
  to: number;
  part: Part;
  kind: 'learn' | 'pulse' | 'check' | 'repair';
}
export interface StageTake extends Passage {
  id: StageSong;
  accuracy: number;
  pulse?: number;
  skippedBar?: boolean;
  /** First slip, in the original score's bar numbers. */
  bar?: number;
}
const tier = nodeById('rep-tier1')!.masteryThreshold;
function build(id: StageSong, wholeMelody = false) {
  const long = isCourse(id);
  const solo = id === 'first-snow';
  const bars = long ? courses[id].bars : solo && !wholeMelody ? 2 : 8;
  const accuracy = long ? Number(tier.noteAccuracy) : passMarks.accuracy;
  const takes = long ? Number(tier.cleanPasses) : 1;
  const rate = long ? Number(tier.tempoShareOfTarget) : passMarks.tempo;
  const target = Math.round((long ? courses[id].tempo : piece(id).tempo) * rate);
  const parts: Passage[] = [];
  for (let from = 1; from <= bars;) {
    // Arabesque opens with two bars for the left hand alone.
    const opening = id === 'arabesque' && from === 1;
    const span = !long || opening ? 2 : bars - from === 4 ? 3 : 4;
    const to = Math.min(bars, from + span - 1);
    const add = (part: Part, kind: Passage['kind'] = 'learn') =>
      parts.push({ from, to, part, kind });
    if (!opening) add('treble');
    if (!solo) {
      add('bass');
      if (!opening) add('both');
      if (long) add(opening ? 'bass' : 'both', 'pulse');
    }
    from = to + 1;
  }
  const check: Passage = {
    from: 1,
    to: bars,
    kind: 'check',
    part: solo ? 'treble' : 'both',
  };
  const groups = parts
    .filter((step, i) => step.from !== parts[i - 1]?.from)
    .map((first) => parts.filter((p) => p.from === first.from));
  return {
    id,
    title: piece(id).title,
    bars,
    accuracy,
    takes,
    target,
    parts,
    groups,
    check,
  };
}
const plans = stageSongs.map((id) => build(id));
export const firstRecital = build('first-snow', true);
export const piecePlan = (id: StageSong) => plans.find((p) => p.id === id)!;
export type PiecePlan = ReturnType<typeof piecePlan>;
const hands = { treble: 'Right hand', bass: 'Left hand', both: 'Together' };
export const barLabel = (p: Passage) =>
  p.from === p.to ? 'Bar ' + p.from : 'Bars ' + p.from + '–' + p.to;
export const partLabel = (p: Passage) =>
  p.kind === 'check'
    ? 'Stage check'
    : p.kind === 'pulse'
      ? 'With the beat'
      : hands[p.part];
export function describe(p: Passage) {
  return p.kind === 'repair'
    ? 'Revisit bar ' + p.from
    : barLabel(p) + ' · ' + partLabel(p);
}
export const checkSpeed = (plan: PiecePlan, p: Passage) =>
  p.kind === 'pulse' ? Math.round(plan.target * 0.75) : plan.target;
const matches = (a: Passage, b: Passage) =>
  a.kind === b.kind && a.from === b.from && a.to === b.to && a.part === b.part;
const timed = (p: Passage) => p.kind === 'pulse' || p.kind === 'check';
const steady = (plan: PiecePlan, t: StageTake) =>
  !t.skippedBar &&
  t.accuracy >= (t.kind === 'check' ? plan.accuracy : passMarks.accuracy) &&
  (t.pulse ?? 0) >= passMarks.pulse;
function clean(plan: PiecePlan, t: StageTake, bpm?: number) {
  return timed(t)
    ? steady(plan, t) && (bpm ?? 0) >= checkSpeed(plan, t)
    : t.accuracy >= KNOWN;
}

/** Only a complete independent check can earn a pass. Never file a
 * preview, interrupted take or empty count-in in the session log. */
export function stageAttempt(
  plan: PiecePlan,
  p: Passage,
  feedback: Feedback,
  bar: number | undefined,
  bpm: number,
  ms: number,
  ts: number
): StudyAttempt {
  const t: StageTake = {
    ...p,
    id: plan.id,
    accuracy: feedback.accuracy,
    pulse: feedback.pulse,
    skippedBar: feedback.skippedBar,
    bar,
  };
  const ok = clean(plan, t, bpm);
  return {
    key: ['stage-piece', plan.id, p.from, p.to, p.kind, p.part].join('/'),
    ts,
    ms,
    mode: timed(p) ? 'timed' : 'guided',
    bpm: timed(p) ? bpm : undefined,
    result:
      p.kind === 'check' && matches(plan.check, p) && ok
        ? 'pass'
        : (timed(p) ? steady(plan, t) : ok)
          ? 'practice'
          : 'retry',
    stagePiece: t,
    trouble: feedback.trouble,
  };
}

// A saved performance can have many mistakes. Only trust the complete
// timed score's graded attacks. Extra attacks count against both ratios.
function passedTrace(plan: PiecePlan, trace: Trace, bpm: number) {
  if (!trace.changes || trace.onTime === undefined || trace.onTime > trace.changes)
    return false;
  const played = new Set(trace.bars);
  for (let bar = 1; bar <= plan.bars; bar++) if (!played.has(bar)) return false;
  const extra = trace.faults.filter((f) => f.kind === 'extra').length;
  const wrong = trace.faults.filter(
    (f) => f.kind === 'missing' || f.kind === 'wrong'
  ).length;
  const total = trace.changes + extra;
  return clean(
    plan,
    {
      ...plan.check,
      id: plan.id,
      accuracy: (trace.changes - wrong) / total,
      pulse: trace.onTime / total,
    },
    bpm
  );
}
function libraryPasses(plan: PiecePlan, rows: readonly SessionRow[], now: number) {
  const { id } = plan;
  const passed = new Set<string>();
  for (const row of rows) {
    if (row.startTs > now) continue;
    if (isCourse(id)) {
      if (row.song?.id !== id) continue;
      for (const t of row.song.recordings ?? []) {
        const s = t.selection;
        if (
          t.ts <= now &&
          s.song === id &&
          s.full &&
          s.part === 'together' &&
          s.from === 1 &&
          s.to === plan.bars &&
          t.source === 'midi' &&
          t.timed &&
          !t.take.assisted &&
          t.take.notes.length &&
          // The Songs course requires every change to land on time.
          t.trace.onTime === t.trace.changes &&
          !t.trace.faults.length &&
          passedTrace(plan, t.trace, t.bpm)
        )
          passed.add(t.id);
      }
    } else if (songOf(row) === id && (row.endTs ?? row.startTs) <= now) {
      const work = row.song?.work ?? row.daily?.mastery;
      const result = row.song?.performance ?? work?.performance;
      if (
        !result?.timed ||
        !result.correct ||
        result.take.assisted ||
        !result.take.notes.length ||
        !result.trace
      )
        continue;
      if (
        result.trace.changes === score(finale, id).length &&
        passedTrace(plan, result.trace, work?.bpm ?? row.song!.bpm)
      )
        passed.add(row.id);
    }
  }
  return passed.size;
}

export function stageProgress(
  id: StageSong,
  rows: readonly SessionRow[],
  now: number,
  extra: readonly StudyAttempt[] = [],
  plan = piecePlan(id)
) {
  const attempts = rows
    .flatMap((r) => (r.startTs <= now ? (r.studies ?? []) : []))
    .concat(extra)
    .filter(
      (a): a is StudyAttempt & { stagePiece: StageTake } =>
        a.stagePiece?.id === id &&
        a.ts <= now &&
        (a.stagePiece.kind === 'check'
          ? matches(plan.check, a.stagePiece)
          : a.stagePiece.to <= plan.bars)
    )
    .sort((a, b) => a.ts - b.ts);
  const won = attempts.filter(
    (a) =>
      a.result === 'pass' &&
      a.mode === 'timed' &&
      matches(plan.check, a.stagePiece) &&
      clean(plan, a.stagePiece, a.bpm)
  );
  const count = Math.min(
    plan.takes,
    new Set(won.map((a) => a.ts)).size + libraryPasses(plan, rows, now)
  );
  const passed = count >= plan.takes;
  const learned = plan.parts.filter((step) =>
    attempts.some(
      (a) =>
        matches(step, a.stagePiece) &&
        (!timed(step) || a.mode === 'timed') &&
        clean(plan, a.stagePiece, a.bpm)
    )
  );
  const last = attempts.at(-1);
  // Going straight to the check is fine. A miss there goes back to the
  // exact bar, with the complete check waiting after the repair.
  const recent = attempts.findLast((a) => a.stagePiece.kind !== 'repair');
  const retry =
    recent?.result === 'retry' &&
    plan.parts.find((step) => matches(step, recent.stagePiece));
  const resume = recent?.stagePiece.kind === 'check' || count > 0;
  const goal =
    (retry ||
      (resume ? undefined : plan.parts.find((step) => !learned.includes(step)))) ??
    plan.check;
  const slip = recent?.stagePiece.bar;
  const needsRepair =
    !passed &&
    recent?.result === 'retry' &&
    slip !== undefined &&
    matches(goal, recent.stagePiece) &&
    slip >= goal.from &&
    slip <= goal.to &&
    (last === recent || last?.result === 'retry');
  const next: Passage = needsRepair
    ? { kind: 'repair', from: slip, to: slip, part: goal.part }
    : goal;
  return {
    plan,
    passed,
    count,
    next,
    goal,
    learned: learned.length,
    started: !!last || count > 0,
    last,
  };
}
export type StageProgression = ReturnType<typeof stageProgress>;

export function dailyStagePiece(progress?: StageProgression): TunePick | undefined {
  if (!progress || progress.passed) return;
  const { plan, next } = progress;
  return {
    id: plan.id,
    stagePiece: plan.id,
    title: plan.title,
    review: false,
    reason: describe(next),
  };
}
