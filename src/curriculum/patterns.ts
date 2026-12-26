import { Chord, Note, Scale } from 'tonal';
import type { ClipNote } from '../audio/index.ts';
import { noteNameOf } from '../theory.ts';

export interface Strike {
  at: number;
  keys: number[];
}
export interface Study {
  title: string;
  steps: Strike[];
  beats: number;
  meter: number;
  // Untimed studies ask for an accurate independent response.
  bpm?: number;
  flat?: boolean;
  spelling?: Record<number, string>;
}

export function pitch(name: string) {
  const key = Note.midi(name);
  if (key === null || key < 21 || key > 108) throw new RangeError(name);
  return key;
}

export function names(keys: number[], study?: Study) {
  return keys
    .map((k) =>
      (study?.spelling?.[k] ?? noteNameOf(k, { sharps: !study?.flat }))
        .replaceAll('#', '♯')
        .replaceAll('b', '♭')
    )
    .join(' + ');
}

function regular(
  title: string,
  keys: number[][],
  bpm?: number,
  division = 1,
  spelling: Record<number, string> = {}
): Study {
  return {
    title,
    bpm,
    meter: 4,
    spelling,
    steps: keys.map((keys, i) => ({ keys, at: i / division })),
    beats: Math.ceil(keys.length / division),
  };
}

// A space separates successive attacks, a plus joins simultaneous pitches.
// Underscores leave a subdivision empty. The pulse continues through rests.
export function line(
  title: string,
  text: string,
  bpm?: number,
  division = 1,
  meter = 4
): Study {
  const tokens = text.split(' ');
  return {
    title,
    bpm,
    meter,
    flat: text.includes('b'),
    spelling: Object.fromEntries(
      tokens
        .filter((token) => token !== '_')
        .flatMap((token) => token.split('+').map((name) => [pitch(name), name]))
    ),
    beats: Math.ceil(tokens.length / division),
    steps: tokens.flatMap((s, i) =>
      s === '_' ? [] : [{ at: i / division, keys: s.split('+').map(pitch) }]
    ),
  };
}

// Match the spelling of a scale or chord even for enharmonic keys
// like E sharp. MIDI alone can't distinguish them.
function spell(notes: string[], both: boolean) {
  return Object.fromEntries(
    notes.flatMap((n) =>
      (both ? [n, Note.transpose(n, '-8P')] : [n]).map((name) => [pitch(name), name])
    )
  );
}

const turn = (notes: number[]) => [...notes, ...notes.slice(0, -1).reverse()];
const octave = (name: string) => Note.transpose(name, '8P');
const lower = (key: number) => pitch(Note.transpose(noteNameOf(key), '-8P'));

export function scales(
  roots: string,
  type: 'major' | 'minor' | 'harmonic minor',
  hand: 'Left' | 'Right' | 'Both',
  bpm: number,
  octaves = 1,
  division = 2
) {
  return roots.split(' ').map((root) => {
    let tonic = root + (hand === 'Left' ? '3' : '4');
    const notes: string[] = [];
    for (let i = 0; i < octaves; i++) {
      notes.push(...Scale.get(tonic + ' ' + type).notes);
      tonic = octave(tonic);
    }
    const keys = turn([...notes, tonic].map(pitch)).map((k) =>
      hand === 'Both' ? [lower(k), k] : [k]
    );
    return regular(
      root + ' ' + (type === 'minor' ? 'natural minor' : type) + ' · ' + hand,
      keys,
      bpm,
      division,
      spell([...notes, tonic], hand === 'Both')
    );
  });
}

export function arpeggios(
  roots: string,
  quality: 'M' | 'm' | '7' | 'dim7',
  bpm: number,
  both = false,
  octaves = 1,
  division = 2
) {
  return roots.split(' ').map((root) => {
    let tonic = root + '4';
    const tones = Chord.getChord(quality, root).intervals;
    const notes: string[] = [];
    for (let i = 0; i < octaves; i++) {
      notes.push(...tones.map((interval) => Note.transpose(tonic, interval)));
      tonic = octave(tonic);
    }
    const keys = turn([...notes, tonic].map(pitch)).map((k) =>
      both ? [lower(k), k] : [k]
    );
    return regular(
      root + { M: ' major', m: ' minor', '7': '7', dim7: ' diminished 7th' }[quality],
      keys,
      bpm,
      division,
      spell([...notes, tonic], both)
    );
  });
}

export function crossRhythm(
  right: number,
  left: number,
  bpm: number,
  reverse = false
): Study {
  // Use a common subdivision to merge both attacks exactly on the downbeat.
  const steps: Strike[] = [];
  const pulses = right * left;
  for (let i = 0; i < 4 * pulses; i++) {
    const keys: number[] = [];
    if (i % right === 0) keys.push(reverse ? pitch('C4') : pitch('C3'));
    if (i % left === 0) keys.push(reverse ? pitch('C3') : pitch('C4'));
    if (keys.length) steps.push({ at: i / pulses, keys: keys.sort((a, b) => a - b) });
  }
  return {
    title: 'Right ' + (reverse ? left : right) + ' · Left ' + (reverse ? right : left),
    steps,
    bpm,
    beats: 4,
    meter: 4,
  };
}

export function beatLabel(at: number, meter: number) {
  const slot = Math.round((at % 1) * 12);
  const fraction: Record<number, string> = {
    0: '',
    3: ' e',
    4: ' ⅓',
    6: ' &',
    8: ' ⅔',
    9: ' a',
  };
  return 'Beat ' + ((Math.floor(at) % meter) + 1) + (fraction[slot] ?? '');
}

export function demonstration(study: Study, bpm: number, legato = false): ClipNote[] {
  const seconds = 60 / bpm;
  return study.steps.flatMap(({ keys, at }, i) =>
    keys.map((pitch) => ({
      pitch,
      at: at * seconds,
      duration:
        legato && study.steps[i + 1]
          ? (study.steps[i + 1]!.at - at) * seconds + 0.03
          : Math.min(1, (study.steps[i + 1]?.at ?? study.beats) - at) * seconds * 0.9,
    }))
  );
}

// A short repair loop starts one attack before a slip, on a fresh grid.
export function repairStart(study: Study, index: number) {
  return Math.max(0, Math.min(index - 1, study.steps.length - 3));
}
export function repair(study: Study, index: number): Study {
  const start = repairStart(study, index);
  const slice = study.steps.slice(start, start + 3);
  const steps = slice.map((step) => ({ ...step, at: step.at - slice[0]!.at }));
  return { ...study, steps, beats: Math.ceil(steps.at(-1)!.at + 0.5) };
}
