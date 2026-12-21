import { nodeById } from '../tree.ts';
import { daysBetween, dayStart } from '../store/weeks.ts';
import type { SessionRow } from '../store/types.ts';
import type { Take } from '../daily/music.ts';
import {
  score,
  songOf,
  finale,
  barOf,
  phraseOf,
  type SongPerformance,
  type Step,
} from './score.ts';

import { original, piece, type SongId } from './catalog.ts';

export const path = [
  'Learn',
  'Connect',
  'Remember',
  'Polish',
  'Perform',
  'Retain',
] as const;
export type Phase = (typeof path)[number];
export type Goal = Exclude<Phase, 'Learn'>;
export type Issue = 'pause' | 'notes' | 'early' | 'late' | 'short' | 'help' | 'slow';
export interface Assignment {
  song?: SongId;
  kind: Goal;
  /** Zero-based phrase. For a join this is the phrase being entered. */
  phrase: number;
  bpm: number;
  reason?: Issue;
}
export interface Attempt extends Assignment {
  passed: boolean;
  helped: boolean;
  issue?: Issue;
  trouble?: number;
  onTime?: number;
  performance?: SongPerformance;
}
export interface PathState {
  phase: Phase;
  task: Assignment;
  joins: Set<number>;
  recalled: Set<number>;
  polished: boolean;
  passes: number;
  due?: number;
  resting: boolean;
  interval: number;
}

const target = nodeById('rep-tier1')!.masteryThreshold;
export const requiredPasses = Number(target.cleanPasses);
export const passingTempo = (song?: SongId) =>
  Math.ceil(Number(target.tempoShareOfTarget) * piece(song).tempo);
export const minimumBpm = passingTempo();
export const accuracy = Number(target.noteAccuracy);
const gaps = [1, 3, 7, 14, 30];

export const wholeRun = (kind: Goal) => kind === 'Perform' || kind === 'Retain';
export const hiddenStart = (kind: Goal) => kind === 'Remember' || wholeRun(kind);

// Both sides of the bar line belong in a connection exercise. In particular,
// the repeated D at the third join needs to be played twice.
export function passage({ kind, phrase, song }: Assignment) {
  const music = score(finale, song);
  if (wholeRun(kind)) return music;
  const start = phrase * 2 - (kind === 'Connect' ? 1 : 0);
  return music.filter((s) => barOf(s) >= start && barOf(s) < start + 2);
}
export const indexOfStep = (step: Step) =>
  score(finale, step.song).findIndex((s) => s.at === step.at);
export function phraseAt(index: number, song?: SongId) {
  const step = score(finale, song)[index];
  return step ? phraseOf(step) : 0;
}
export function taskTitle(task: Assignment) {
  if (task.kind === 'Connect')
    return 'Phrases ' + task.phrase + ' → ' + (task.phrase + 1);
  if (wholeRun(task.kind))
    return task.kind === 'Perform' ? 'From memory' : 'Revisit ' + piece(task.song).title;
  return piece(task.song).titles[task.phrase]!;
}
export function instruction(task: Assignment) {
  switch (task.kind) {
    case 'Connect':
      return (
        (task.reason === 'pause'
          ? 'You paused here. '
          : task.reason === 'notes'
            ? 'This change needed a retry. '
            : '') +
        'Play the last bar of phrase ' +
        task.phrase +
        ' straight into phrase ' +
        (task.phrase + 1) +
        '.'
      );
    case 'Remember':
      return 'Play “' + taskTitle(task) + '” with both hands and the notes hidden.';
    case 'Polish':
      return (
        'Keep a steady pulse in “' +
        taskTitle(task) +
        '”. Hold each bass note until the next change.'
      );
    case 'Perform':
      return 'Play all eight bars from memory. Keep going through any slips.';
    case 'Retain':
      return 'Try one run from memory before listening to the song again.';
  }
}
export function reviewLabel(due: number, now: number) {
  const days = daysBetween(now, due);
  if (days <= 0) return 'Ready to revisit';
  if (days === 1) return 'Revisit tomorrow';
  return (
    'Revisit ' +
    new Date(due).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  );
}

/** Only compare clean takes. Normalise each gap by the written note length
 * and compare it to the player's own beat, so a held note isn't a stumble.
 * This is a coaching suggestion for untimed playing, never a timing grade. */
export function hesitation(take: Take, steps: Step[]) {
  if (
    take.corrections ||
    take.notes.length !== steps.reduce((n, s) => n + s.keys.length, 0)
  )
    return;
  let offset = 0;
  const starts = steps.map((step) => {
    const at = take.notes[offset]!.at;
    offset += step.keys.length;
    return at;
  });
  const times = steps
    .slice(1)
    .map((s, i) => ({
      index: indexOfStep(s),
      duration: (starts[i + 1]! - starts[i]!) / steps[i]!.duration,
    }))
    .sort((a, b) => a.duration - b.duration);
  if (times.length < 3) return;
  const usual = times[Math.floor(times.length / 2)]!.duration;
  const worst = times.at(-1)!;
  if (usual > 0 && worst.duration > usual * 1.8 && worst.duration - usual > 0.45)
    return worst.index;
}

function addDays(ts: number, days: number) {
  const date = new Date(dayStart(ts));
  date.setDate(date.getDate() + days);
  return date.getTime();
}

export function evidence(row: SessionRow) {
  return row.song?.work ?? row.daily?.mastery;
}

/** Fold only completed, local visits. Earlier backups have takes with no
 * evidence about score visibility. Never infer a memory pass from them. */
export function masteryPlan(
  rows: readonly SessionRow[],
  now: number,
  song: SongId = original
): PathState {
  const music = score(finale, song);
  const { tempo, meter } = piece(song);
  const phraseBeats = meter * 2;
  const joins = new Set<number>(),
    recalled = new Set<number>(),
    learnt = new Set<number>();
  let polished = false,
    passes = 0,
    interval = 0,
    due: number | undefined;
  let learned = false;
  let focus = 0,
    reason: Issue | undefined,
    trouble: number | undefined;
  let bpm = tempo;
  let repair: Goal | undefined;
  for (const row of rows
    .filter((r) => r.startTs <= now && !r.song?.course && songOf(r) === song)
    .sort((a, b) => a.startTs - b.startTs)) {
    const work = evidence(row);
    const take = row.song?.performance ?? work?.performance;
    row.song?.completed.forEach((i) => learnt.add(i));
    if (take?.take.notes.length) learned = true;
    bpm = work?.bpm ?? row.song?.bpm ?? bpm;
    if (!work) {
      if (take) {
        trouble =
          take.trouble ?? (!take.timed ? hesitation(take.take, music) : undefined);
        reason =
          trouble === undefined
            ? undefined
            : (take.issue ?? (take.trouble !== undefined ? 'notes' : 'pause'));
        if (trouble !== undefined) focus = phraseAt(trouble, song);
      }
      continue;
    }
    learned = true;
    const ts = row.startTs;
    if (work.kind === 'Connect' && work.passed) joins.add(work.phrase);
    if (work.kind === 'Remember' && work.passed && !work.helped)
      recalled.add(work.phrase);
    if (work.kind === 'Polish' && work.passed) polished = true;
    if (work.passed) {
      if (repair === work.kind) repair = undefined;
      if (work.kind === 'Connect' || work.kind === 'Remember') reason = undefined;
    } else {
      if (!wholeRun(work.kind)) repair = work.kind;
      focus = work.phrase;
      reason = work.issue;
      trouble = work.trouble;
    }
    if (!wholeRun(work.kind)) continue;
    // A complete timed run can demonstrate several earlier skills at once.
    if (
      work.passed &&
      !work.helped &&
      work.performance?.timed &&
      work.performance.fromMemory &&
      work.performance.correct &&
      work.bpm >= passingTempo(song)
    ) {
      repair = undefined;
      passes = Math.min(requiredPasses, passes + 1);
      if (passes === requiredPasses && (due === undefined || ts >= due)) {
        if (due !== undefined) interval = Math.min(interval + 1, gaps.length - 1);
        due = addDays(ts, gaps[interval]!);
      }
    } else {
      if (due !== undefined) {
        interval = 0;
        due = addDays(ts, gaps[0]!);
      }
      if (trouble !== undefined) focus = phraseAt(trouble, song);
      const boundary =
        trouble !== undefined &&
        music[trouble]?.at &&
        music[trouble]!.at % phraseBeats === 0;
      repair = work.helped
        ? 'Remember'
        : boundary
          ? 'Connect'
          : reason === 'notes'
            ? 'Remember'
            : 'Polish';
    }
  }
  learned ||= learnt.size >= finale;
  const missingJoins = [1, 2, 3].filter((i) => !joins.has(i));
  const missingMemory = [0, 1, 2, 3].filter((i) => !recalled.has(i));
  const phase: Phase =
    repair ??
    (passes === requiredPasses
      ? 'Retain'
      : passes
        ? 'Perform'
        : !learned
          ? 'Learn'
          : missingJoins.length
            ? 'Connect'
            : missingMemory.length
              ? 'Remember'
              : !polished
                ? 'Polish'
                : 'Perform');
  const kind = phase === 'Learn' ? 'Connect' : phase;
  let phrase = focus;
  if (kind === 'Connect') {
    phrase = repair
      ? Math.max(1, focus)
      : missingJoins.includes(focus)
        ? focus
        : (missingJoins[0] ?? 1);
    if (
      phrase !== focus ||
      (reason === 'pause' &&
        (trouble === undefined || music[trouble]?.at !== phrase * phraseBeats))
    )
      reason = undefined;
  }
  if (kind === 'Remember' && !repair && !missingMemory.includes(focus))
    phrase = missingMemory[0] ?? 0;
  const speed = Math.max(36, Math.min(tempo, bpm));
  const task: Assignment = {
    song,
    kind,
    phrase,
    reason,
    bpm:
      kind === 'Connect'
        ? Math.min(54, speed)
        : wholeRun(kind)
          ? Math.max(passingTempo(song), speed)
          : kind === 'Polish'
            ? Math.max(48, speed)
            : speed,
  };
  return {
    phase,
    joins,
    recalled,
    polished,
    passes,
    due,
    interval,
    resting: phase === 'Retain' && due !== undefined && now < due,
    task,
  };
}

export function chooseTask(kind: Goal, state: PathState): Assignment {
  if (state.task.kind === kind) return state.task;
  const phrase =
    kind === 'Connect'
      ? ([1, 2, 3].find((i) => !state.joins.has(i)) ?? 1)
      : kind === 'Remember'
        ? ([0, 1, 2, 3].find((i) => !state.recalled.has(i)) ?? 0)
        : 0;
  const { song } = state.task;
  return { song, kind, phrase, bpm: kind === 'Connect' ? 54 : piece(song).tempo };
}
