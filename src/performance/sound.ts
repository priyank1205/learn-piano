import { Note } from 'tonal';
import { noteNameOf } from '../theory.ts';
import type { NormalizedEvent } from '../midi.ts';
import type { Performance } from '../portfolio/capture.ts';
import type { Entry } from '../portfolio/model.ts';

// Only describe observed CC64 transitions from the same MIDI input.
export function pedalTrace(
  events: NormalizedEvent[],
  start?: number,
  end = Infinity
): Performance['pedal'] {
  const first = events.find((e) => e.type === 'on' && e.ts >= (start ?? -Infinity) - 180);
  if (!first) return;
  const pedal: NonNullable<Performance['pedal']> = [];
  for (const e of events) {
    if (
      e.type !== 'cc' ||
      e.cc?.num !== 64 ||
      e.portId !== first.portId ||
      e.channel !== first.channel ||
      e.ts > end ||
      e.ts < (start ?? -Infinity)
    )
      continue;
    const down = e.cc.val >= 64;
    if (pedal.at(-1)?.down === down) continue;
    pedal.push({ down, at: (e.ts - first.ts) / 1000 });
  }
  return pedal.length ? pedal : undefined;
}
export function articulation(
  e: Pick<Entry, 'source' | 'take' | 'selection' | 'trace' | 'pedal'>
) {
  if (e.source !== 'midi' || !e.selection) return;
  const notes = e.take.notes;
  const edges = notes.flatMap((n, i) => {
    const next = notes[i + 1];
    if (
      !next ||
      n.pitch === next.pitch ||
      next.at - n.at < 0.1 ||
      n.at - (notes[i - 1]?.at ?? -1) < 0.085 ||
      (notes[i + 2]?.at ?? Infinity) - next.at < 0.085
    )
      return [];
    return [
      {
        ms: Math.round((n.at + n.duration - next.at) * 1000),
        at: next.at,
        bar: e.trace?.bars[i + 1],
        from: n.pitch,
        to: next.pitch,
      },
    ];
  });
  const ordered = edges.toSorted((a, b) => a.ms - b.ms);
  const mid = ordered[Math.floor(ordered.length / 2)];
  const largest = edges.toSorted((a, b) => Math.abs(b.ms) - Math.abs(a.ms))[0];
  const pedal = e.pedal;
  const downs = pedal?.filter((p) => p.down).length ?? 0;
  const lifts = pedal?.filter((p) => !p.down).length ?? 0;
  const phrase = (ms: number) =>
    ms === 0
      ? 'meeting exactly'
      : Math.abs(ms) + ' ms of ' + (ms > 0 ? 'overlap' : 'space');
  return {
    timing:
      mid && largest
        ? 'Across ' +
          edges.length +
          ' single-note ' +
          (edges.length === 1 ? 'change' : 'changes') +
          ', the middle value was ' +
          phrase(mid.ms) +
          '.'
        : undefined,
    detail: largest
      ? (largest.bar ? 'Bar ' + largest.bar + ' · ' : '') +
        noteNameOf(largest.from) +
        ' to ' +
        noteNameOf(largest.to) +
        ' had ' +
        phrase(largest.ms) +
        '. Listen for whether that separation fits the phrase.'
      : undefined,
    bar: largest?.bar,
    pedal: pedal?.length
      ? downs +
        ' pedal presses · ' +
        lifts +
        ' lifts. ' +
        (pedal.at(-1)?.down
          ? 'The last pedal message was down. Listen to how the final harmony clears.'
          : 'Last lift ' +
            Math.abs(pedal.at(-1)!.at).toFixed(2) +
            ' s ' +
            (pedal.at(-1)!.at < 0 ? 'before' : 'after') +
            ' the opening note. Listen for a clean change.')
      : undefined,
  };
}

const db = (x: number) => 20 * Math.log10(Math.max(1e-8, x));
const quantile = (list: number[], q: number) =>
  list.toSorted((a, b) => a - b)[Math.floor((list.length - 1) * q)]!;
// Estimate the two fundamentals only for a known, isolated dyad. Reject
// nearby tones, likely partials, and energy that cannot clear the local floor.
function balance(data: Float32Array, rate: number, offset: number, pair: number[]) {
  const pitches = [...new Set(pair)].sort((a, b) => a - b);
  if (pitches.length !== 2) return;
  const [a, b] = pitches as [number, number];
  const low = Note.freq(Note.fromMidi(a))!,
    high = Note.freq(Note.fromMidi(b))!;
  const length = Math.min(data.length - offset, Math.floor(0.32 * rate));
  if (
    length < rate * 0.16 ||
    low < 65 ||
    high > 1600 ||
    high - low < 26 ||
    Math.abs(high - low * Math.round(high / low)) < 18
  )
    return;
  function amplitude(hz: number) {
    const omega = (2 * Math.PI * hz) / rate;
    let real = 0,
      imag = 0;
    for (let i = 0; i < length; i++) {
      const v = data[offset + i]! * (1 - Math.cos((2 * Math.PI * i) / (length - 1)));
      real += v * Math.cos(omega * i);
      imag += v * Math.sin(omega * i);
    }
    return db(Math.hypot(real, imag) / length);
  }
  function level(hz: number) {
    const band = Math.max(13, (3 * rate) / length);
    const value = amplitude(hz);
    const floor = Math.max(amplitude(hz - band), amplitude(hz + band));
    return value > floor + 9 && value > -62 ? value : undefined;
  }
  const bass = level(low),
    top = level(high);
  if (bass === undefined || top === undefined) return;
  const difference = Math.round(top - bass);
  return { difference, top: noteNameOf(b), bass: noteNameOf(a) };
}
export function analyse(data: Float32Array, rate: number, pair?: number[]) {
  if (rate < 8000 || data.length < 0.22 * rate) return;
  const width = Math.round(rate * 0.04),
    levels: number[] = [];
  let clipped = 0;
  for (let i = 0; i + width <= data.length; i += width) {
    let sum = 0;
    for (let j = i; j < i + width; j++) {
      const v = data[j]!;
      sum += v * v;
      if (Math.abs(v) >= 0.999) clipped++;
    }
    levels.push(db(Math.sqrt(sum / width)));
  }
  const peak = Math.max(...levels);
  if (!Number.isFinite(peak) || peak < -54) return;
  const active = levels.filter((l) => l >= Math.max(peak - 32, -64));
  if (active.length < 4) return;
  const first = levels.findIndex((l) => l >= peak - 24);
  const early = quantile(active.slice(0, Math.ceil(active.length / 3)), 0.65);
  const late = quantile(active.slice(-Math.ceil(active.length / 3)), 0.65);
  const clippedAudio = clipped > data.length * 0.001;
  return {
    clipped: clippedAudio,
    change: Math.round(late - early),
    spread: Math.round(quantile(active, 0.9) - quantile(active, 0.1)),
    peakTime: (levels.indexOf(peak) * width) / rate,
    bars: Array.from({ length: 48 }, (_, i) => {
      const start = Math.floor((i * levels.length) / 48),
        end = Math.max(start + 1, Math.floor(((i + 1) * levels.length) / 48));
      return Math.max(0, 1 + (Math.max(...levels.slice(start, end)) - peak) / 42);
    }),
    balance:
      !clippedAudio && pair ? balance(data, rate, (first + 1) * width, pair) : undefined,
  };
}
export type Analysis = NonNullable<ReturnType<typeof analyse>>;
export function summary(a: Analysis) {
  if (a.clipped)
    return 'The recording may be clipping. Lower the input level and try again.';
  const change = Math.abs(a.change);
  return (
    (change < 3
      ? 'Opening and ending levels were close.'
      : 'The end was about ' +
        change +
        ' dB ' +
        (a.change > 0 ? 'stronger' : 'quieter') +
        ' than the opening.') +
    ' The strongest moment was near ' +
    a.peakTime.toFixed(1) +
    ' s.'
  );
}
export function voice(a: Analysis) {
  const v = a.balance;
  if (!v)
    return 'The two notes could not be separated reliably. Try the pair alone, holding both keys for a moment.';
  return Math.abs(v.difference) < 3
    ? v.top + ' and ' + v.bass + ' had similar levels at their fundamentals.'
    : (v.difference > 0 ? v.top : v.bass) +
        ' had about ' +
        Math.abs(v.difference) +
        ' dB more energy at its fundamental. Listen for which line stands out.';
}

// Compare shape within each take to avoid comparing absolute microphone gains.
export function compareSound(
  a: Analysis | undefined,
  b: Analysis | undefined,
  dyad: boolean
) {
  if (!a || !b || a.clipped || b.clipped) return;
  if (dyad) {
    if (
      !a.balance ||
      !b.balance ||
      a.balance.top !== b.balance.top ||
      a.balance.bass !== b.balance.bass
    )
      return;
    const delta = b.balance.difference - a.balance.difference;
    return Math.abs(delta) < 3
      ? 'The balance stayed close. Try a softer lower note and listen for the upper line.'
      : 'In B, the upper note was about ' +
          Math.abs(delta) +
          ' dB ' +
          (delta > 0 ? 'stronger' : 'quieter') +
          ' relative to the lower note than in A. Which sounds more like a melody?';
  }
  const delta = b.change - a.change;
  return Math.abs(delta) < 3
    ? 'Both takes had a similar change from start to finish. Compare where each phrase peaks.'
    : 'Relative to its opening, B finished about ' +
        Math.abs(delta) +
        ' dB ' +
        (delta > 0 ? 'stronger' : 'quieter') +
        ' than A. Which ending feels more settled?';
}
