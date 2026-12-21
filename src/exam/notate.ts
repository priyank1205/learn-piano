import { Key, Note } from 'tonal';
import { rowsFor, isEdition, loadScore } from '../song/editions/index.ts';
import { courses } from '../song/course/plan.ts';
import { piece, type SongId } from '../song/catalog.ts';
import { levels } from '../reading/levels.ts';
import type { Mark, Page, Staff } from '../reading/music.ts';

// Real scores on the reading staff. Everything sits on a sixteenth grid with
// one written voice per hand, so a bar that needs more than that is not used.
const TICKS = 96;
const LOW = 36;
const HIGH = 96;
type Sound = { tick: number; length: number; pitch: number; staff: Staff };
type Source = {
  meter: number;
  bars: number;
  tempo: number;
  at: (bar: number) => Sound[];
};

export const ready = (id: SongId) => (isEdition(id) ? loadScore(id) : Promise.resolve());

// Onsets keep their fractions, so `notate` can reject anything off the grid.
export function sourceOf(id: SongId): Source {
  if (isEdition(id)) {
    const rows = rowsFor(id);
    const { meter, bars, tempo } = courses[id];
    return {
      meter,
      bars,
      tempo,
      at: (bar) => {
        const row = rows[bar]!;
        const sounds: Sound[] = [];
        for (let i = 0; i < row.length; i += 3) {
          const signed = row[i + 2]!;
          sounds.push({
            tick: row[i]! / TICKS,
            length: Math.max(1, Math.round(row[i + 1]! / TICKS)),
            pitch: Math.abs(signed),
            staff: signed < 0 ? 'bass' : 'treble',
          });
        }
        return sounds;
      },
    };
  }
  const { meter, bars, tempo } = piece(id);
  return {
    meter,
    bars: bars.length,
    tempo,
    at: (bar) => {
      const { left, right } = bars[bar]!;
      const bass = Array.isArray(left) ? left : [left];
      let tick = 0;
      return [
        ...bass.map((pitch, i): Sound => {
          const length = (meter * 4) / bass.length;
          return { tick: i * length, length, pitch, staff: 'bass' };
        }),
        ...right.map(([pitch, beats]): Sound => {
          const sound = { tick, length: beats * 4, pitch, staff: 'treble' as const };
          tick += beats * 4;
          return sound;
        }),
      ];
    },
  };
}

const tonics = ['C', 'G', 'F', 'D', 'Bb', 'A', 'Eb', 'E', 'Ab', 'B', 'Db', 'F#', 'Gb'];
/** The signature that leaves the fewest accidentals across the whole piece. */
export function signatureFor(source: Source) {
  const count = Array.from({ length: 12 }, () => 0);
  for (let bar = 0; bar < source.bars; bar++)
    for (const n of source.at(bar)) count[n.pitch % 12]!++;
  let best = tonics[0]!;
  let fewest = Infinity;
  for (const tonic of tonics) {
    const inside = new Set(Key.majorKey(tonic).scale.map((n) => Note.chroma(n)));
    const outside = count.reduce((sum, n, pc) => sum + (inside.has(pc) ? 0 : n), 0);
    if (outside < fewest) [best, fewest] = [tonic, outside];
  }
  return best;
}

export function speller(tonic: string) {
  const { scale } = Key.majorKey(tonic);
  const spelled = new Map(scale.map((n) => [Note.chroma(n), n]));
  // Raised steps cover the leading tones of the related minor keys. The
  // lowered seventh covers the move to the subdominant.
  const chromatic = [
    ...[0, 1, 3, 4].map((i) => Note.transpose(scale[i]!, '1A')),
    Note.transpose(scale[6]!, '-1A'),
  ];
  for (const name of chromatic) {
    const plain = Note.get(name).acc.length > 1 ? Note.simplify(name) : name;
    if (!spelled.has(Note.chroma(plain))) spelled.set(Note.chroma(plain), plain);
  }
  return (pitch: number) => {
    const name = spelled.get(pitch % 12) ?? Note.pitchClass(Note.fromMidi(pitch));
    const octave = [-2, -1, 0].find(
      (n) => Note.midi(name + (Math.floor(pitch / 12) + n)) === pitch
    )!;
    return name + (Math.floor(pitch / 12) + octave);
  };
}

const values = [16, 12, 8, 6, 4, 3, 2, 1];
function rests(staff: Staff, bar: number, from: number, to: number, span: number) {
  if (from === 0 && to === span) return [rest(staff, bar, 0, span)];
  const marks: Mark[] = [];
  let tick = from;
  while (tick < to) {
    const length = [8, 4, 2, 1].find((n) => tick % n === 0 && tick + n <= to)!;
    marks.push(rest(staff, bar, tick, length));
    tick += length;
  }
  return marks;
}
const rest = (staff: Staff, bar: number, tick: number, length: number): Mark => ({
  staff,
  bar,
  tick,
  length,
  names: [],
  tie: false,
});

export interface Excerpt {
  page: Page;
  tempo: number;
  /** Smallest gap between two attacks, in beats. */
  fastest: number;
}

/** Write a few bars as a reading page, or nothing if they don't fit the staff. */
export function notate(
  id: SongId,
  from: number,
  bars: number,
  source = sourceOf(id),
  tonic = signatureFor(source)
): Excerpt | undefined {
  const { meter, tempo } = source;
  if (![2, 3, 4].includes(meter) || from < 0 || from + bars > source.bars) return;
  const span = meter * 4;
  const name = speller(tonic);
  const marks: Mark[] = [];
  const attacks = new Set<number>();
  let sustained = 0;
  let total = 0;
  let joined = 0;
  for (let bar = 0; bar < bars; bar++) {
    const sounds = source.at(from + bar);
    if (
      sounds.some(
        (n) =>
          !Number.isInteger(n.tick) ||
          n.tick < 0 ||
          n.tick >= span ||
          n.pitch < (n.staff === 'treble' ? 55 : LOW) ||
          n.pitch > (n.staff === 'treble' ? HIGH - 8 : 67)
      )
    )
      return;
    if (new Set(sounds.map((n) => n.staff)).size === 2) joined++;
    for (const staff of ['treble', 'bass'] as const) {
      const voice = sounds.filter((n) => n.staff === staff);
      const ticks = [...new Set(voice.map((n) => n.tick))].sort((a, b) => a - b);
      let at = 0;
      for (const [i, tick] of ticks.entries()) {
        marks.push(...rests(staff, bar, at, tick, span));
        const chord = voice.filter((n) => n.tick === tick);
        const gap = (ticks[i + 1] ?? span) - tick;
        const longest = Math.max(...chord.map((n) => n.length));
        total += chord.length;
        sustained += chord.filter(
          (n) => n.length > gap + 1 && i + 1 < ticks.length
        ).length;
        const fits = values.includes(gap) && longest >= gap * 0.6;
        const length = fits
          ? gap
          : values.find((n) => n <= Math.min(gap, Math.max(1, longest)))!;
        const pitches = [...new Set(chord.map((n) => n.pitch))].sort((a, b) => a - b);
        marks.push({ staff, bar, tick, length, names: pitches.map(name), tie: false });
        attacks.add(bar * span + tick);
        at = tick + length;
      }
      marks.push(...rests(staff, bar, at, span, span));
    }
  }
  // A held inner voice would be written shorter than it sounds. A stray one is
  // fine for a first read. A texture built on them needs the printed score.
  if (sustained > total * 0.08 || joined < Math.min(bars, 3) || attacks.size < bars * 2)
    return;
  const times = [...attacks].sort((a, b) => a - b);
  const fastest = Math.min(...times.slice(1).map((t, i) => t - times[i]!)) / 4;
  const alteration = Key.majorKey(tonic).alteration;
  const sign = alteration > 0 ? 'sharp' : 'flat';
  return {
    tempo,
    fastest,
    page: {
      seed: from,
      level: {
        ...levels.find((l) => l.id === 'concert')!,
        title: 'Unseen passage',
        bars,
        bpm: tempo,
      },
      key: alteration
        ? Math.abs(alteration) + ' ' + sign + (Math.abs(alteration) > 1 ? 's' : '')
        : 'No sharps or flats',
      signature: alteration,
      staves: ['treble', 'bass'],
      meter,
      unit: 4,
      marks,
      phrase: id + '/' + (from + 1) + '-' + (from + bars),
    },
  };
}

/** Every place in a piece where a passage of this length can be written out. */
export function passagesIn(id: SongId, bars: number) {
  const source = sourceOf(id);
  const tonic = signatureFor(source);
  return Array.from({ length: Math.max(0, source.bars - bars + 1) }, (_, i) => i).filter(
    (from) => notate(id, from, bars, source, tonic)
  );
}
