import type { IconName } from '../Icon.tsx';
import type { RepRow } from '../store/types.ts';

export const goals = [
  { id: 'songs', label: 'Play my favourite songs', icon: 'piano' },
  { id: 'ear', label: 'Play by ear', icon: 'ear' },
  { id: 'improv', label: 'Improvise freely', icon: 'sparkle' },
  { id: 'technique', label: 'Improve my technique', icon: 'metronome' },
  { id: 'theory', label: 'Understand music theory', icon: 'journey' },
] as const satisfies readonly { id: string; label: string; icon: IconName }[];
export type Goal = (typeof goals)[number]['id'];

export const skills = {
  keys: 'Finding notes',
  chords: 'Chord recall',
  inversions: 'Inversions',
  rhythm: 'Keeping time',
  touch: 'Connected playing',
  ear: 'Playing by ear',
  changes: 'Chord changes',
};
export type Skill = keyof typeof skills;
export const stages = [
  'connect',
  'goals',
  'free',
  'check',
  'profile',
  'lesson',
  'plan',
] as const;
export type Stage = (typeof stages)[number];
export type Level = 'Exploring' | 'Developing' | 'Strong' | 'Fluent';
export type Finding = Level | 'Skipped';
export interface Observation {
  low: number;
  high: number;
  shapes: string[];
  changes: number;
  bothRegisters: boolean;
}

export interface FirstRun {
  stage: Stage;
  preview: boolean;
  goals: Goal[];
  observation?: Observation;
  answers: Partial<Record<Skill, Finding>>;
  /** A simpler follow-up keeps the original attempt, even if this one is skipped. */
  followUp?: Skill;
  measuredAt?: number;
  /** They told us they are new, so there was nothing to assess. */
  novice?: boolean;
}
export interface FirstSession {
  draft?: FirstRun;
  profile?: FirstRun;
}
export function freshRun(selected: Goal[] = []): FirstRun {
  return { stage: 'connect', preview: false, goals: selected, answers: {} };
}

/** A test someone cannot pass is a poor welcome. A new player starts by learning. */
export function startNew(run: FirstRun, now: number): FirstRun {
  return {
    ...run,
    observation: undefined,
    answers: { keys: 'Exploring' },
    followUp: undefined,
    novice: true,
    stage: 'lesson',
    measuredAt: now,
  };
}

const independent = (finding?: Finding) => finding === 'Strong' || finding === 'Fluent';
export interface Probe {
  skill: Skill;
  difficulty: 'gentle' | 'standard' | 'stretch';
}

/** Resolve the next question from the last observation, never a fixed test length. */
export function nextProbe(run: FirstRun): Probe | null {
  const { answers: a, goals: g, followUp } = run;
  if (followUp) return { skill: followUp, difficulty: 'gentle' };
  const experienced = (run.observation?.shapes.length ?? 0) >= 2;
  const order: Skill[] = ['keys'];
  if (g.includes('ear') || g.includes('improv')) order.push('ear');
  if (g.includes('technique')) order.push('rhythm', 'touch');
  if (a.keys !== 'Exploring' || experienced) order.push('chords');
  if (independent(a.chords) || a.chords === 'Developing') order.push('inversions');
  order.push('rhythm', 'touch', 'ear');
  if (independent(a.chords)) order.push('changes');
  const skill = order.find((key) => !a[key]);
  if (!skill) return null;
  const stretch =
    (skill === 'chords' && experienced && independent(a.keys)) ||
    (skill === 'inversions' && a.chords === 'Fluent' && experienced) ||
    (skill === 'changes' && independent(a.inversions)) ||
    (skill === 'ear' && experienced && g.includes('ear'));
  const gentle =
    (skill === 'touch' && !independent(a.rhythm)) ||
    (skill === 'ear' && a.keys === 'Exploring');
  return { skill, difficulty: stretch ? 'stretch' : gentle ? 'gentle' : 'standard' };
}

export function answer(run: FirstRun, finding: Finding, now: number): FirstRun {
  const probe = nextProbe(run);
  if (!probe) return run;
  const { skill, difficulty } = probe;
  const simpler =
    finding === 'Exploring' &&
    difficulty !== 'gentle' &&
    ['keys', 'ear', 'rhythm'].includes(skill);
  const answers = { ...run.answers };
  if (!run.followUp || finding !== 'Skipped') {
    answers[skill] =
      difficulty === 'gentle' && independent(finding) ? 'Developing' : finding;
  }
  const next = { ...run, answers, followUp: simpler ? skill : undefined };
  return nextProbe(next) ? next : { ...next, stage: 'profile', measuredAt: now };
}

export const decks = {
  keys: 'kt-geography',
  chords: 'kt-triads-root',
  inversions: 'kt-inv-maj-triads',
  ear: 'ear-intervals-1',
  rhythm: 'pr-pulse-sync',
  touch: 'pr-legato-5finger',
};
type Drill = keyof typeof decks;
const preferences: Record<Goal, Drill[]> = {
  songs: ['chords', 'inversions', 'rhythm'],
  ear: ['ear', 'keys', 'rhythm'],
  improv: ['ear', 'chords', 'touch'],
  technique: ['touch', 'rhythm', 'keys'],
  theory: ['inversions', 'chords', 'keys'],
};

// Only deliberate practice after the assessment can change a fingerprint.
// A root-position triad also belongs to an inversion node. Count it only once.
export function fingerprint(run: FirstRun, reps: readonly RepRow[] = []) {
  const levels: Partial<Record<Skill, Level>> = {};
  for (const skill of Object.keys(skills) as Skill[]) {
    const finding = run.answers[skill];
    if (!run.preview && finding && finding !== 'Skipped') levels[skill] = finding;
    if (skill === 'changes') continue;
    const recent = reps
      .filter(
        (rep) =>
          rep.ts > (run.measuredAt ?? Infinity) &&
          (skill === 'inversions'
            ? !rep.nodeIds.includes(decks.chords) &&
              rep.nodeIds.some(
                (id) => id === decks.inversions || id === 'kt-inv-min-triads'
              )
            : rep.nodeIds.includes(decks[skill]))
      )
      .slice(-8);
    if (recent.length < 3) continue;
    const accuracy = recent.filter((r) => r.correct).length / recent.length;
    levels[skill] =
      recent.length >= 5 && recent.every((r) => r.rating === 'easy')
        ? 'Fluent'
        : accuracy >= 0.8
          ? 'Strong'
          : accuracy >= 0.5
            ? 'Developing'
            : 'Exploring';
  }
  return levels;
}

export interface Block {
  nodeId: string;
  label: string;
  minutes: number;
  skill: Drill;
}
export function practicePlan(
  run: FirstRun = { ...freshRun(), measuredAt: 0 },
  reps: readonly RepRow[] = []
): Block[] {
  const levels = fingerprint(run, reps);
  const selected = run.goals.length ? run.goals : ['songs' as const];
  const ranking = (skill: Drill) => {
    const interests = selected.reduce((n, g) => {
      const index = preferences[g].indexOf(skill);
      return n + (index < 0 ? 0 : [5, 2, 1][index]!);
    }, 0);
    const need = { Exploring: 6, Developing: 4, Strong: 0, Fluent: -2 };
    const level = levels[skill];
    const link = skill === 'inversions' && levels.changes && !independent(levels.changes);
    return interests + (level ? need[level] : 1) + (link ? 4 : 0);
  };
  const ranked = (Object.keys(decks) as Drill[])
    .filter((skill) => skill !== 'inversions' || independent(levels.chords))
    .sort((a, b) => ranking(b) - ranking(a));
  const focus = levels.keys === 'Exploring' ? 'keys' : ranked[0]!;
  const warm: Drill =
    focus === 'keys' || (focus !== 'rhythm' && independent(levels.keys))
      ? 'rhythm'
      : 'keys';
  const finish = ranked.find((d) => d !== focus && d !== warm)!;
  return [warm, focus, finish].map((skill, i) => ({
    nodeId: decks[skill],
    skill,
    label: skills[skill],
    minutes: i === 1 ? 4 : 3,
  }));
}

export function lessonFor(run: FirstRun): Skill {
  if (run.novice) return 'keys';
  const levels = fingerprint(run);
  if (levels.keys && !independent(levels.keys)) return 'keys';
  if (levels.chords === 'Exploring') return 'chords';
  const focus = practicePlan(run)[1]!.skill;
  if (focus === 'ear' || focus === 'touch' || focus === 'rhythm' || focus === 'keys')
    return focus;
  return 'changes';
}
