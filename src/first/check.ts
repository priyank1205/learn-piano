import { legatoLine, legatoPitches } from '../drills/legato.ts';
import { rhythmTap } from '../drills/rhythmTap.ts';
import { gradeSet } from '../grade/set.ts';
import { graderFor } from '../grade/graders.ts';
import { DEFAULT_TOLERANCES, latencyBand, type DrillInstance } from '../grade/types.ts';
import type { NormalizedEvent } from '../midi.ts';
import type { Settings } from '../store/types.ts';
import { intervalSemitones, pitchClassOf, triadPitches } from '../theory.ts';
import type { Level, Probe } from './profile.ts';

export const major = triadPitches('C', 'maj', 0, 60);
export const minor = triadPitches('A', 'min', 1, 60);
export const line = legatoPitches({ key: 'C', hand: 'R' }).slice(0, 5);

export interface Question {
  title: string;
  detail: string;
  targets: number[][];
  bpm?: number;
  tip: string;
  success: string;
}

export function question({ skill, difficulty }: Probe): Question {
  const easy = difficulty === 'gentle';
  const hard = difficulty === 'stretch';
  switch (skill) {
    case 'keys':
      return {
        title: easy ? 'Find a C' : 'Find an F♯',
        detail: 'Play it once, anywhere on the piano.',
        targets: [[easy ? 60 : 66]],
        tip: easy
          ? 'Look just left of two black keys.'
          : 'Look for the first black key in a group of three.',
        success: easy ? 'You found C.' : 'You found F♯.',
      };
    case 'chords':
      return {
        title: hard ? 'Play D minor' : 'Play C major',
        detail: 'Play the three notes together, root at the bottom.',
        targets: [hard ? triadPitches('D', 'min', 0, 60) : major],
        tip: hard ? 'Try D, F and A together.' : 'Try C, E and G together.',
        success: hard ? 'That’s D minor.' : 'That’s C major.',
      };
    case 'inversions':
      return {
        title: hard ? 'Play C/G' : 'Play C/E',
        detail: hard
          ? 'Play C major with G as the lowest note.'
          : 'Play C major with E as the lowest note.',
        targets: [triadPitches('C', 'maj', hard ? 2 : 1, 60)],
        tip: hard ? 'Stack G, C and E in that order.' : 'Stack E, G and C in that order.',
        success: hard
          ? 'G underneath gives C its second inversion.'
          : 'E underneath gives C its first inversion.',
      };
    case 'changes':
      return {
        title: hard ? 'C → Am → F' : 'C → Am',
        detail: 'Play each chord together. Lift between chords. Any inversion works.',
        targets: hard ? [major, minor, triadPitches('F', 'maj', 2, 60)] : [major, minor],
        tip: 'Start on C, E and G. For Am, change G to A.',
        success: 'You found each chord in order.',
      };
    case 'ear':
      return {
        title: 'Echo two notes',
        detail: 'Listen first. Then play both notes in order, starting on middle C.',
        targets: [[60], [60 + intervalSemitones(easy ? 'M2' : hard ? 'm6' : 'P5')]],
        tip: 'Sing the second note before you reach for it.',
        success: 'You echoed the melody.',
      };
    case 'rhythm':
      return {
        title: 'Stay with the beat',
        detail: 'Listen for four clicks. Then tap middle C on the next four.',
        bpm: easy ? 60 : 80,
        targets: Array.from({ length: 4 }, () => [60]),
        tip: 'Try tapping your foot through the first four clicks.',
        success: 'You kept a steady pulse.',
      };
    case 'touch':
      return {
        title: easy ? 'Connect three notes' : 'Connect five notes',
        detail:
          'After four clicks, play one note per beat. Let each key go just as the next sounds.',
        bpm: easy ? 60 : 72,
        targets: line.slice(0, easy ? 3 : 5).map((n) => [n]),
        tip: 'Keep each finger down until the next one lands.',
        success: 'Your notes flowed together.',
      };
  }
}

export interface Result {
  level: Level | null;
  message: string;
  matched: boolean;
}
export type Calibration = Pick<
  Settings,
  'legatoBandMs' | 'latencyBandsMs' | 'splitPoint'
>;

/** Short diagnostic excerpts share practice's templates, criteria and calibrated grid.
 * No runner subscription, item updates or review history. */
export function timedSpec(
  probe: Probe,
  q: Question,
  start: number,
  settings: Calibration
): DrillInstance {
  const template = probe.skill === 'touch' ? legatoLine : rhythmTap;
  return {
    itemId: 'first/' + probe.skill,
    drillId: template.id,
    nodeIds: template.nodeIds,
    promptReadyAt: start,
    gridStartMs: start,
    expected: {
      tempoBpm: q.bpm,
      events: q.targets.map((pitches, atBeat) => ({ pitches, atBeat })),
    },
    constraints: { ...template.constraints, splitPoint: settings.splitPoint },
    grading: { ...template.grading, tolerances: { legatoBandMs: settings.legatoBandMs } },
  };
}

export function checkTimed(
  events: NormalizedEvent[],
  spec: DrillInstance,
  q: Question,
  now: number
): Result | null {
  const grader = graderFor(spec.grading.graderId);
  if (!grader.isFinished(events, spec, { nowMs: now })) return null;
  const grade = grader.grade(events, spec);
  if (!grade.perEvent.some((e) => e.onsetTs !== null))
    return {
      level: null,
      matched: false,
      message: 'No notes heard yet. Start again when you’re ready.',
    };
  const timing = grade.timingErrorMs;
  const missing = grade.perEvent.some(
    (e) => e.status === 'missing' || e.status === 'wrong'
  );
  const guidance = missing
    ? 'Follow the marked keys, one note on each click.'
    : timing &&
        spec.grading.graderId === 'sequence' &&
        Math.abs(timing.mean) > DEFAULT_TOLERANCES.timingWindowFloorMs
      ? timing.mean > 0
        ? 'A little behind the beat. Aim to land with the click.'
        : 'A little ahead. Let your foot follow the clicks first.'
      : q.tip;
  return grade.correct
    ? { level: 'Strong', matched: true, message: q.success }
    : { level: 'Exploring', matched: false, message: guidance };
}

export function checkGroup(
  probe: Probe,
  target: number[],
  events: NormalizedEvent[],
  readyAt: number,
  settings: Calibration
) {
  const spec: DrillInstance = {
    itemId: 'first/' + probe.skill,
    drillId: 'set',
    nodeIds: [],
    promptReadyAt: readyAt,
    expected: { events: [{ pitches: target, bassPc: pitchClassOf(target[0]!) }] },
    grading: { graderId: 'set' },
    constraints: {
      octaveEquivalent: probe.skill !== 'ear',
      inversionStrict: probe.skill === 'chords' || probe.skill === 'inversions',
    },
  };
  const grade = gradeSet(events, spec);
  const band = latencyBand(grade.latencyMs, settings.latencyBandsMs);
  const level: Level = !grade.correct
    ? 'Exploring'
    : band === 'automatic'
      ? 'Fluent'
      : band === 'known'
        ? 'Strong'
        : 'Developing';
  return {
    matched: grade.correct,
    level,
    bass: grade.perEvent[0]?.status === 'wrong-inversion',
  };
}

/** Hold the next question until the whole MIDI chord has arrived. */
export const settleMs = DEFAULT_TOLERANCES.settleMs;
export const clusterMs = DEFAULT_TOLERANCES.chordClusterMs;

// Tapping a chord is a visual rehearsal. There is no timing or practice grade.
export function previewShape(probe: Probe, expected: number[], played: number[]) {
  const sorted = (notes: number[]) =>
    notes.map((n) => (probe.skill === 'ear' ? n : pitchClassOf(n))).sort((a, b) => a - b);
  const actual = sorted(played);
  const same =
    played.length === expected.length &&
    sorted(expected).every((n, i) => actual[i] === n);
  const bass =
    same &&
    (probe.skill === 'chords' || probe.skill === 'inversions') &&
    pitchClassOf(Math.min(...played)) !== pitchClassOf(expected[0]!);
  return { matched: same && !bass, bass };
}
