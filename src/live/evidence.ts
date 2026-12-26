import { Rehearsal } from '../daily/music.ts';
import { clusterNoteOns } from '../grade/preprocess.ts';
import { DEFAULT_TOLERANCES } from '../grade/types.ts';
import { performanceOf, type Selection, type Change } from '../portfolio/capture.ts';
import { defaultTempo, material } from '../portfolio/model.ts';
import type { Recording } from '../portfolio/Recorder.tsx';
import { pedalTrace } from '../performance/sound.ts';
import type { NormalizedEvent } from '../midi.ts';
import { isCourse } from '../song/course/plan.ts';
import { audience, wholeRun, type Step } from './path.ts';
import type { Project } from './plan.ts';

export function scope(
  p: Project,
  landmark = false,
  compact = true
): Selection | undefined {
  if (!p.song || !p.bars) return;
  const from = landmark && p.bar ? p.bar : 1;
  return {
    song: p.song,
    part: p.song === 'first-snow' ? 'right' : 'together',
    full: isCourse(p.song),
    compact: !isCourse(p.song) || compact,
    from,
    to: landmark ? Math.min(p.bars, from + 1) : p.bars,
  };
}
export type Observation = {
  issue?: string;
  checked?: boolean;
  recording?: Recording;
  attacks?: number;
};
export function matchesStart(steps: Pick<Change, 'keys'>[], events: NormalizedEvent[]) {
  const targets = steps.slice(0, 4);
  if (!targets.length) return;
  const played = clusterNoteOns(events, DEFAULT_TOLERANCES.chordClusterMs);
  return targets.every(({ keys }, i) => {
    const chord = played[i];
    return (
      !!chord &&
      keys.length === chord.pitches.length &&
      keys.every((k) => chord.pitches.includes(k))
    );
  });
}
// Capture only a pianist's own input. The portfolio treats these as listening
// takes. A landmark check never becomes a timing grade or an exam pass.
export function observe(
  p: Project,
  step: Step,
  events: NormalizedEvent[],
  end: number,
  ts: number,
  compact = true
): Observation {
  const s = scope(p, step === 'blank', compact);
  const notes = events.filter((e) => e.type === 'on');
  const first = notes[0];
  if (!s || (!wholeRun(step) && step !== 'blank')) return {};
  if (!first) return { issue: 'No MIDI keys arrived. You can still save a reflection.' };
  if (notes.some((e) => e.portId !== first.portId || e.channel !== first.channel))
    return { issue: 'Several inputs played together. Use one keyboard for a MIDI take.' };
  const filtered = events.filter(
    (e) => e.portId === first.portId && e.channel === first.channel
  );
  if (
    filtered.some(
      (e, i) =>
        e.tsSynthetic ||
        !Number.isFinite(e.ts) ||
        e.ts > end ||
        (i > 0 && e.ts < filtered[i - 1]!.ts)
    )
  )
    return {
      issue: 'The input clock was interrupted. Only your reflection is available.',
    };
  const steps = material(s).steps;
  if (step === 'blank') {
    const checked = matchesStart(steps, filtered);
    return checked === undefined
      ? { issue: 'No attacks at this landmark. Choose another bar.' }
      : { checked, attacks: Math.min(4, steps.length) };
  }
  const hand = new Rehearsal();
  for (const event of filtered)
    if (event.type !== 'cc')
      hand.record(
        { event, pitch: event.pitch, ts: event.ts, down: event.type === 'on' },
        false
      );
  hand.releaseAll(end);
  const performance = performanceOf(
    s,
    hand.take(),
    { bars: [], changes: steps.length, faults: [] },
    defaultTempo(s),
    'midi',
    ts
  );
  performance.recital = audience(step) ? 'audience' : 'private';
  performance.livePreparation = true;
  performance.pedal = pedalTrace(filtered);
  return {
    attacks: notes.length,
    recording: { performance, events: filtered, started: first.ts },
  };
}
