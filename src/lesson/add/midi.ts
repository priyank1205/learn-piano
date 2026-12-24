import { Key } from 'tonal';
import type { KeyChange } from '../auto/raw.ts';
import { mainTime, timeNote } from './musicxml.ts';
import { MOST_NOTES, type Line, type Source } from './source.ts';

// Read a MIDI file. It holds key presses and little else, so the rhythm is
// moved onto the nearest written values and the note names are worked out later.

interface Press {
  at: number;
  end: number;
  pitch: number;
}
const damaged = () => new Error('That MIDI file is damaged, so it can’t be read.');

function events(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const word = (at: number) =>
    new TextDecoder('latin1').decode(bytes.subarray(at, at + 4));
  if (bytes.length < 14 || word(0) !== 'MThd') throw new Error('That isn’t a MIDI file.');
  const division = view.getUint16(12);
  if (division & 0x8000 || !division)
    throw new Error(
      'That MIDI file is timed for film, not in beats, so it can’t become a score.'
    );
  const tracks = new Map<string, { name: string; program: number; notes: Press[] }>();
  const tempos: [at: number, tempo: number][] = [];
  const times: [at: number, time: [number, number]][] = [];
  const keys: [at: number, sharps: number, minor: boolean][] = [];
  let title = '';
  let count = 0;
  let at = 8 + view.getUint32(4);
  for (let track = 0; at + 8 <= bytes.length; track++) {
    const size = view.getUint32(at + 4);
    const known = word(at) === 'MTrk';
    let i = at + 8;
    const stop = Math.min(bytes.length, i + size);
    at = i + size;
    if (!known) continue;
    const read = () => {
      let n = 0;
      for (let k = 0; k < 4; k++) {
        const b = bytes[i++];
        if (b === undefined) throw damaged();
        n = n * 128 + (b & 127);
        if (b < 128) break;
      }
      return n;
    };
    let now = 0;
    let status = 0;
    let name = '';
    const down = new Map<number, Press>();
    const programs = new Map<number, number>();
    while (i < stop) {
      now += read();
      if (bytes[i]! >= 0x80) status = bytes[i++]!;
      if (status < 0x80) throw damaged();
      const beats = now / division;
      if (status === 0xff) {
        const type = bytes[i++]!;
        const length = read();
        const data = bytes.subarray(i, i + length);
        i += length;
        if (type === 0x2f) break;
        if (type === 0x03 && !name) name = new TextDecoder().decode(data).trim();
        if (type === 0x51 && length === 3)
          tempos.push([beats, 60e6 / (data[0]! * 65536 + data[1]! * 256 + data[2]!)]);
        if (type === 0x58 && data[0])
          times.push([beats, [data[0], 2 ** Math.min(5, data[1]!)]]);
        if (type === 0x59 && length === 2) {
          const sharps = data[0]! > 127 ? data[0]! - 256 : data[0]!;
          if (Math.abs(sharps) < 8) keys.push([beats, sharps, data[1] === 1]);
        }
        continue;
      }
      if (status >= 0xf0) {
        i += read();
        continue;
      }
      const kind = status >> 4;
      const channel = status & 15;
      const a = bytes[i++]!;
      const b = kind === 0xc || kind === 0xd ? 0 : bytes[i++]!;
      if (kind === 0xc) programs.set(channel, a);
      // Channel 10 is drums.
      if ((kind !== 8 && kind !== 9) || channel === 9) continue;
      const key = channel * 128 + a;
      const open = down.get(key);
      if (open) {
        open.end = beats;
        down.delete(key);
      }
      if (kind === 9 && b > 0) {
        if (++count > MOST_NOTES)
          throw new Error('That piece is too long for the app to take in.');
        const id = track + '.' + channel;
        const line = tracks.get(id) ?? {
          name,
          program: programs.get(channel) ?? 0,
          notes: [],
        };
        line.name = name;
        tracks.set(id, line);
        const press = { at: beats, end: beats + 0.25, pitch: a };
        line.notes.push(press);
        down.set(key, press);
      }
    }
    if (!track) title = name;
  }
  if (!count) throw new Error('There are no notes in that file.');
  return { tracks, tempos, times, keys, title };
}

// How a beat may be divided, and how much better a rarer division has to fit.
const grids = [
  [1, 0],
  [2, 0.004],
  [4, 0.01],
  [3, 0.012],
  [6, 0.028],
  [8, 0.03],
] as const;
/** Move key presses onto written rhythm. Reports how far off they were. */
export function onGrid(notes: Press[]) {
  const beats = new Map<number, Press[]>();
  for (const n of notes) {
    const beat = Math.floor(n.at + 0.06);
    const group = beats.get(beat);
    if (group) group.push(n);
    else beats.set(beat, [n]);
  }
  let off = 0;
  const steps = new Map<number, number>();
  const out: Press[] = [];
  for (const [beat, group] of beats) {
    const miss = (n: number) =>
      group.reduce(
        (sum, p) => sum + Math.abs((p.at - beat) * n - Math.round((p.at - beat) * n)) / n,
        0
      ) / group.length;
    const [grid] = grids.reduce((a, b) =>
      miss(b[0]) + b[1] < miss(a[0]) + a[1] ? b : a
    );
    steps.set(beat, grid);
    off += miss(grid) * group.length;
    for (const p of group)
      out.push({ ...p, at: beat + Math.round((p.at - beat) * grid) / grid });
  }
  for (const p of out) {
    const beat = Math.floor(p.end + 0.06);
    const grid = steps.get(beat) ?? steps.get(Math.floor(p.at)) ?? 4;
    const own = steps.get(Math.floor(p.at + 0.001)) ?? 4;
    p.end = Math.max(
      p.at + 1 / Math.max(own, 2),
      beat + Math.round((p.end - beat) * grid) / grid
    );
  }
  const seen = new Set<string>();
  return {
    off: off / notes.length,
    notes: out.filter((p) => {
      const key = p.at.toFixed(3) + '/' + p.pitch;
      return !seen.has(key) && seen.add(key);
    }),
  };
}

export function readMidi(bytes: Uint8Array): Source {
  const { tracks, tempos, times, keys, title } = events(bytes);
  const total = Math.max(
    ...[...tracks.values()].flatMap((t) => t.notes.map((n) => n.end))
  );
  const spans = <T>(all: [number, T][]) =>
    all.map(([at, value], i) => ({ at, value, length: (all[i + 1]?.[0] ?? total) - at }));
  const { time, others } = mainTime(
    spans(times).map(({ value, length }) => ({ time: value, length }))
  );
  const bar = (time[0] * 4) / time[1];
  // The speed the music spends most time at.
  const rates = spans(tempos)
    .filter((t) => t.length > 0)
    .sort((a, b) => a.value - b.value);
  let left = rates.reduce((n, t) => n + t.length, 0) / 2;
  const tempo = rates.find((t) => (left -= t.length) <= 0)?.value ?? tempos[0]?.[1];
  const uneven = rates.length > 1 && rates.at(-1)!.value > rates[0]!.value * 1.15;

  let off = 0;
  let count = 0;
  const lines = [...tracks].map(([id, t], i): Line => {
    const fitted = onGrid(t.notes);
    off += fitted.off * t.notes.length;
    count += t.notes.length;
    return {
      id,
      name: t.name || 'Track ' + (i + 1),
      piano: t.program < 8,
      notes: fitted.notes.map((n) => ({
        at: n.at * 4,
        length: (n.end - n.at) * 4,
        pitch: n.pitch,
      })),
    };
  });
  // Empty bars at the front go. A first bar that is mostly rest is a pickup.
  const first = Math.min(...lines.flatMap((l) => l.notes.map((n) => n.at))) / 4;
  const skip = Math.floor(first / bar + 0.001);
  const pickup = first / bar - skip >= 0.5 && total > bar * (skip + 1);
  const shift = (skip + (pickup ? 1 : 0)) * bar;
  for (const l of lines) for (const n of l.notes) n.at -= shift * 4;
  return {
    title,
    composer: '',
    time,
    tempo,
    ...(keys.length
      ? {
          keys: keys.map(([at, sharps, minor]): KeyChange => {
            const tonic = Key.majorTonicFromKeySignature(
              sharps < 0 ? 'b'.repeat(-sharps) : '#'.repeat(sharps)
            )!;
            return [
              Math.max(1, Math.round((at - shift) / bar) + 1),
              minor ? Key.majorKey(tonic).minorRelative : tonic,
              minor ? 'minor' : 'major',
            ];
          }),
        }
      : {}),
    lines,
    notes: [
      ...(off / count > 0.04
        ? [
            'This sounds like someone playing freely, not to a steady beat. The app had to guess the rhythm, so expect some of it to look odd.',
          ]
        : []),
      ...(uneven
        ? ['The speed changes in this file. The app uses one speed all the way through.']
        : []),
      ...(others.length ? [timeNote(time, others)] : []),
    ],
  };
}
