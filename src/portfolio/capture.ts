import { Rehearsal, type Take } from '../daily/music.ts';
import type { NormalizedEvent } from '../midi.ts';
import { clusterNoteOns } from '../grade/preprocess.ts';
import { DEFAULT_TOLERANCES, type EventGrade } from '../grade/types.ts';
import type { SongId } from '../song/catalog.ts';
import type { Part, Span } from '../song/course/plan.ts';

export type Selection = Span & {
  song: SongId;
  full: boolean;
  compact: boolean;
  part: Part;
};
export type Change = { bar: number; at: number; keys: number[] };
export type Fault = {
  bar: number;
  step: number;
  kind: 'wrong' | 'extra' | 'missing' | 'late' | 'early' | 'gap' | 'short';
  expected: number[];
  played?: number[];
  ms?: number;
};
export type Trace = {
  /** One bar number per played attack, never inferred from playback speed. */
  bars: number[];
  faults: Fault[];
  changes: number;
  onTime?: number;
};
export type Performance = {
  id: string;
  ts: number;
  source: 'midi' | 'screen';
  selection: Selection;
  take: Take;
  bpm: number;
  timed: boolean;
  trace: Trace;
  recital?: 'private' | 'audience';
  livePreparation?: boolean;
  pedal?: { at: number; down: boolean }[];
};
export type Feedback = {
  id: string;
  entry: string;
  ts: number;
  source: 'self' | 'teacher' | 'listener';
  text: string;
  bar?: number;
  next: boolean;
  done?: boolean;
};
export type PortfolioState = {
  sketches?: Performance[];
  notes?: Feedback[];
  stars?: string[];
};

function faultAt(steps: Change[], i: number, kind: Fault['kind']): Fault {
  const { bar, keys } = steps[i]!;
  return {
    bar,
    step: i - steps.findIndex((s) => s.bar === bar) + 1,
    kind,
    expected: keys,
  };
}

// The rehearsal already knows where the pianist is, even after a wrong key.
// Only suggest a gap when there is enough clean music to infer a usual beat.
export function freeTrace(hand: Rehearsal, steps: Change[], take: Take): Trace {
  const faults: Fault[] = [];
  const starts: number[] = [];
  const bars = take.notes.map((note, k) => {
    const i = hand.targets[k]!;
    const step = steps[i]!;
    starts[i] ??= note.at;
    if (!step.keys.includes(note.pitch))
      faults.push({ ...faultAt(steps, i, 'wrong'), played: [note.pitch] });
    return step.bar;
  });
  if (!take.corrections && starts.length === steps.length && steps.length >= 5) {
    const gaps = steps
      .slice(1)
      .map((s, i) => {
        const beats = s.at - steps[i]!.at;
        const actual = starts[i + 1]! - starts[i]!;
        return { beats, actual, perBeat: actual / beats, i: i + 1 };
      })
      .filter((g) => g.beats >= 0.22 && g.perBeat > 0);
    if (gaps.length >= 4) {
      const pulse = gaps.map((g) => g.perBeat).sort((a, b) => a - b)[
        Math.floor(gaps.length / 2)
      ]!;
      for (const g of gaps) {
        const over = g.actual - pulse * g.beats;
        if (over > 0.48 && g.perBeat > pulse * 1.85)
          faults.push({ ...faultAt(steps, g.i, 'gap'), ms: Math.round(over * 1000) });
      }
    }
  }
  return { bars, faults, changes: steps.length };
}

export function timedTrace(
  steps: Change[],
  grades: EventGrade[],
  events: NormalizedEvent[],
  start: number,
  bpm: number,
  clusterMs = DEFAULT_TOLERANCES.chordClusterMs
): Trace {
  const byTime = (ts: number) =>
    Math.max(
      0,
      steps.findLastIndex((s) => start + (s.at * 60000) / bpm <= ts)
    );
  const faults: Fault[] = [];
  // A chord can straddle the bar line. Use the same cluster as the grader
  // so that both hands play back in the bar they were matched against.
  const byOnset = new Map(grades.map((g) => [g.onsetTs, g.index]));
  const bySeq = new Map<number, number>();
  for (const c of clusterNoteOns(events, clusterMs)) {
    const i = byOnset.get(c.onsetTs);
    const bar = steps[i !== undefined && i >= 0 ? i : byTime(c.onsetTs)]!.bar;
    for (const seq of c.seqs) bySeq.set(seq, bar);
  }
  const bars = events.filter((e) => e.type === 'on').map((e) => bySeq.get(e.seq)!);
  for (const g of grades) {
    if (g.status === 'on-time' || g.status === 'matched') continue;
    const index = g.index < 0 ? byTime(g.onsetTs ?? start) : g.index;
    faults.push({
      ...faultAt(steps, index, g.status === 'wrong-inversion' ? 'wrong' : g.status),
      played: g.played,
      ms: g.timingErrorMs === null ? undefined : Math.round(g.timingErrorMs),
    });
  }
  return {
    bars,
    faults,
    changes: steps.length,
    onTime: grades.filter((g) => g.status === 'on-time').length,
  };
}

// A timed pass may contain slips. A silent count-in or abandoned run is
// never archived as a complete performance. The shared grader owns scores.
export function captureTimed(
  steps: Change[],
  events: NormalizedEvent[],
  grades: EventGrade[],
  start: number,
  end: number,
  bpm: number,
  clusterMs = DEFAULT_TOLERANCES.chordClusterMs
) {
  const heard = grades.filter((g) => g.index >= 0 && g.onsetTs !== null);
  if (!heard.length || heard.length * 2 < steps.length) return;
  const played = new Set(heard.map((g) => steps[g.index]!.bar));
  if (played.size !== new Set(steps.map((s) => s.bar)).size) return;
  const first = Math.min(
    ...grades.flatMap((g) => (g.onsetTs === null ? [] : [g.onsetTs]))
  );
  const from =
    clusterNoteOns(events, clusterMs).find((c) => c.onsetTs === first)?.startTs ?? start;
  const kept = events.filter(
    (e) => e.ts >= Math.min(start, from) && e.ts <= end && e.type !== 'cc'
  );
  const hand = new Rehearsal();
  let origin: number | undefined;
  for (const event of kept) {
    if (event.type === 'on') origin ??= event.ts;
    hand.record({ pitch: event.pitch, ts: event.ts, down: event.type === 'on' }, false);
  }
  if (origin === undefined) return;
  hand.releaseAll(end);
  const take = hand.take();
  const trace = timedTrace(steps, grades, kept, start, bpm, clusterMs);
  take.corrections = trace.faults.length;
  return { take, trace };
}

export function performanceOf(
  selection: Selection,
  take: Take,
  trace: Trace,
  bpm: number,
  source: Performance['source'],
  ts: number
): Performance {
  return {
    id: 'play-' + ts + '-' + selection.song,
    ts,
    selection,
    take,
    trace,
    bpm,
    source,
    timed: trace.onTime !== undefined,
  };
}
