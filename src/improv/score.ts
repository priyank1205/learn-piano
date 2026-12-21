import { Key, Chord } from 'tonal';
import { pitch } from '../curriculum/patterns.ts';
import { pitchClassOf } from '../theory.ts';
import { scale, chord } from '../theory/music.ts';
import { arrangement, opening, type Draft } from '../theory/studio.ts';
import { byId, type Lesson, type Palette, type Id, type Groove } from './lessons.ts';

export type Setup = {
  id: Id;
  key: string;
  tempo: number;
  bars: number;
  groove: Groove;
  backing: boolean;
  lights: boolean;
  variant: number;
  draft?: Draft;
};
export type Hit = { pitch: number; beat: number; length: number; gain?: number };
export const setupFor = (l: Lesson, variant = 0): Setup => ({
  id: l.id,
  key: l.key ?? 'C',
  tempo: l.tempo,
  bars: l.bars,
  groove: l.groove,
  backing: !l.solo,
  lights: !l.unlit,
  variant,
});
export function cycle(groove: Groove) {
  return groove === 'blues' ? 12 : groove === 'bridge' ? 16 : 4;
}
const at = (n: number, low: number) => low + pitchClassOf(n - low);

function changes(s: Setup) {
  const home = Key.majorKey(s.key);
  const [one, , , four, five] = home.scale;
  const [i, ii, , , v] = home.chords;
  const blues = [one, one, one, one, four, four, one, one, five, four, one, five].map(
    (n) => n + '7'
  );
  const patterns = {
    glow: [one],
    pop: [one, five, home.triads[5], four],
    home: [one, four, five + '7', one],
    waltz: [one, home.triads[5], four, five + '7'],
    swing: [one + '7', four + '7', one + '7', five + '7'],
    blues,
    mode: [one + 'm7', one + 'm7', four + '7', one + 'm7'],
    jazz: [ii, v, i, i],
    bridge: [
      one,
      home.triads[5],
      four,
      five + '7',
      one,
      home.triads[5],
      four,
      one,
      home.triads[5],
      home.triads[1],
      home.scale[2] + '7',
      home.triads[5],
      one,
      four,
      five + '7',
      one,
    ],
  };
  // Use the same chord parser and register as the theory writer, even for
  // borrowed chords. A recording keeps its own copy when the draft changes.
  if (s.groove === 'draft')
    return arrangement({ ...(s.draft ?? opening), key: s.key }).bars.map((b) => ({
      symbol: b.symbol,
      tones: b.tones.map(pitch),
    }));
  return patterns[s.groove].map((symbol) => {
    const c = Chord.get(symbol!);
    const tones = chord(c.tonic! + '3', c.aliases[0]!).map(pitch);
    return { symbol: symbol!, tones };
  });
}

function keysFor(palette: Palette, key: string) {
  const root = key + '4';
  const mode =
    palette === 'five'
      ? 'major pentatonic'
      : palette === 'blues'
        ? 'minor blues'
        : palette === 'dorian'
          ? 'dorian'
          : 'major';
  const keys = scale(root, mode).map(pitch);
  if (palette === 'one') return keys.slice(0, 1);
  if (palette === 'two') return [keys[0]!, keys[2]!];
  if (palette === 'three') return keys.slice(0, 3);
  return keys;
}

export function score(s: Setup) {
  const l = byId(s.id)!;
  const g = s.groove;
  const palette =
    l.id !== 'jam'
      ? l.palette
      : g === 'mode'
        ? 'dorian'
        : g === 'blues' || g === 'swing'
          ? 'blues'
          : g === 'jazz' || g === 'draft'
            ? 'chord'
            : 'five';
  const keys = keysFor(palette, s.key);
  const meter = g === 'waltz' ? 3 : 4;
  const beats = s.bars * meter;
  const chords = changes(s);
  const backing: Hit[] = [],
    example: Hit[] = [],
    calls: Hit[] = [];
  const bars = Array.from({ length: s.bars }, (_, b) => {
    const part = g === 'bridge' ? Math.floor((b * 4) / s.bars) : 0;
    const index = g === 'bridge' ? part * 4 + (b % 4) : b % chords.length;
    const { symbol, tones } = chords[index]!;
    const bass = at(tones[0]!, 36);
    const shell = [tones[1]!, tones.at(-1)!].map((n) => at(n, 48)).sort((x, y) => x - y);
    const upper = tones.map((n) => at(n, 48)).sort((x, y) => x - y);
    const selected = palette === 'guide' ? shell : tones;
    const melody = ['chord', 'guide', 'approach'].includes(palette)
      ? selected.map((n) => at(n, keys[0]!)).sort((x, y) => x - y)
      : keys;
    const low = l.lower ? (l.id === 'shell' ? shell : [bass]) : [];
    const listen = !!l.turn && Math.floor(b / l.turn) % 2 === 0;
    const section = listen
      ? 'Listen'
      : l.turn
        ? 'Answer'
        : g === 'bridge'
          ? ['A · Theme', 'A · Vary', 'B · Contrast', 'A · Return'][part]!
          : g === 'blues'
            ? ['Statement', 'Repeat', 'Reply'][Math.floor((b % 12) / 4)]!
            : l.id === 'breath' && b % 2
              ? 'Rest'
              : 'Play';
    const beat = b * meter;
    const add = (n: number, t: number, d: number, gain = 0.42) =>
      backing.push({ pitch: n, beat: beat + t, length: d, gain });
    const block = (t: number, d: number, notes = upper) =>
      notes.forEach((n) => add(n, t, d, 0.32));
    const swing = ['swing', 'blues', 'jazz'].includes(g);
    if (s.backing) {
      if (l.id !== 'bass') add(bass, 0, swing ? 0.86 : 1.75, 0.52);
      if (g === 'waltz') {
        block(1, 0.65);
        block(2, 0.65);
      } else if (swing) {
        add(at(tones[2]!, 36), 2, 0.87, 0.48);
        if (l.id !== 'shell') {
          block(1, 0.54, shell);
          block(2 + 2 / 3, 0.83, shell);
        }
      } else if (g === 'glow') {
        block(0, 1.65);
        add(at(tones[2]!, 48), 2, 1.5);
      } else if (g === 'pop' || g === 'mode') {
        for (const [i, n] of [upper[0], upper[1], upper[2], upper[1]].entries())
          add(n!, i, 0.86);
      } else {
        block(0, 1.68);
        block(2, 1.56);
      }
    }
    // Original examples and trading partners are separate tracks. Only
    // calls (never a suggested reply) accompany a live performance.
    const track = listen ? calls : example;
    const play = (n: number, t: number, d = 0.46) =>
      track.push({ pitch: n, beat: beat + t, length: d, gain: 0.83 });
    const playKey = (i: number, t: number, d?: number) =>
      play(melody[i % melody.length]!, t, d);
    const riff = (a: number[], t = [0, 1, 1.5, 2, 3]) =>
      a.forEach((n, i) => playKey(n, t[i]!));
    if (l.turn) {
      const exchange = Math.floor(b / (2 * l.turn));
      const variant = s.variant + exchange;
      const base = variant % 2;
      const pattern = [
        [0, 1.5, 2],
        [0, 0.5, 2],
        [0.5, 1, 2.5],
        [0, 2, 2.5],
      ][variant % 4]!;
      const start = (base + (b % l.turn)) % 2;
      if (l.id === 'trade') {
        // End each call with a two-note tag. Begin the answer with
        // that tag over the returning D minor (or its transposition).
        const tag = base ? [4, 2] : [2, 0];
        switch (b % 4) {
          case 0:
            riff(listen ? [1, 3, 5] : [...tag, 3], pattern);
            break;
          case 1:
            riff(listen ? [4, 3, 1, 6] : [6, 5, 4, 3], [0, 2 / 3, 1, 2 + 2 / 3]);
            break;
          case 2:
            playKey(listen ? 2 : 0, 0, 1.8);
            break;
          case 3:
            if (listen) riff(tag, [2, 2 + 2 / 3]);
            else playKey(0, 1, 1.5);
            break;
        }
      } else riff([start, start + 1, listen ? 2 : 0], pattern);
    } else
      switch (l.id) {
        case 'spark':
          if (!b) riff([0, 0, 0], [0, 1, 3]);
          break;
        case 'breath':
          if (b % 2 === 0) riff([0, 0, 0]);
          break;
        case 'pair':
          riff([0, 1, 0], [0, 1.5, 3]);
          break;
        case 'steps':
          riff(b % 2 ? [2, 1, 0] : [0, 1, 2]);
          break;
        case 'motive':
          riff([0, 2, 1]);
          break;
        case 'pentatonic':
          riff(b % 2 ? [3, 4, 1] : [0, 2, 3]);
          break;
        case 'mirror':
          riff(b % 2 ? [3, 2, 1] : [1, 2, 3]);
          break;
        case 'ending':
          if (b === 0 || b === 3 || b === 7) riff([0, 2, b === 0 ? 4 : b === 3 ? 3 : 0]);
          break;
        case 'land':
          playKey(b % 3, 0, 2);
          break;
        case 'thread':
        case 'guide': {
          const last = example.at(-1)?.pitch ?? keys[0]! + 4;
          const near = melody.reduce((x, y) =>
            Math.abs(x - last) <= Math.abs(y - last) ? x : y
          );
          play(near, 0, 2.5);
          if (l.id === 'guide' && b >= 4) play(near + 1, 3, 0.36);
          break;
        }
        case 'tension':
          playKey(1, 0);
          play(keys[3]!, 1);
          playKey(1, 1.5, 2);
          break;
        case 'cadence':
          if (b % 4 === 3) playKey(0, 0, 3);
          else riff([0, 1], [0, 1]);
          break;
        case 'move':
          riff([0, 1, 3, 2]);
          break;
        case 'offbeat':
          riff([0, 1, 3], [0.5, 1.5, 2.5]);
          break;
        case 'three':
          riff([b % 3, 2], [1, 2]);
          break;
        case 'swing':
          riff([0, 1, 2, 1, 0], [0, 2 / 3, 1, 1 + 2 / 3, 2]);
          break;
        case 'blue':
          playKey(3, 0, 0.28);
          playKey(4, 1 / 3, 1.8);
          break;
        case 'chorus':
        case 'develop':
          if (b % 12 === 10) playKey(0, 0, 2.8);
          else if (b % 12 === 8) riff([5, 4, 2, 1], [0, 2 / 3, 1, 2]);
          else if (b % 4 === 0)
            riff(
              [0, 1, 3, 4],
              b >= 12 ? [1, 1 + 2 / 3, 2, 2 + 2 / 3] : [0, 2 / 3, 1, 1 + 2 / 3]
            );
          else if (b % 4 === 2) riff([4, 2, 1], [0, 2 / 3, 1]);
          break;
        case 'bass':
          play(bass, 0, 1.3);
          riff([1, 2], [2, 3]);
          break;
        case 'shell':
          shell.forEach((n) => play(n, 1));
          riff([1, 2], [2, 3]);
          break;
        case 'dorian':
          riff([0, 2, 5, 4, 0]);
          break;
        case 'approach':
          play(melody[1]! - 1, 2 / 3, 0.29);
          playKey(1, 1, 1.33);
          break;
        case 'arc':
          riff(
            [
              [0],
              [0, 1],
              [1, 2, 3],
              [2, 3, 4],
              [3, 4, 5, 4],
              [4, 5, 6, 5, 4],
              [4, 3, 2],
              [0],
            ][b]!
          );
          break;
        case 'solo':
        case 'bridge':
          if (l.id === 'solo') {
            play(bass, 0, 1.75);
            if (b === s.bars - 1) upper.forEach((n) => play(n, 0, 3.5));
            else play(at(tones[2]!, 48), 2, 1.4);
          }
          if (b === s.bars - 1) playKey(0, 0, 3.5);
          else if (b % 4 === 3) playKey(part === 2 ? 5 : part === 1 ? 0 : 4, 0, 2.5);
          else if (part === 2)
            riff(
              [
                [5, 6, 5],
                [3, 5, 4, 3],
                [6, 5, 4, 2],
              ][b % 4]!,
              [0, 0.5, 1, 2]
            );
          else if (b % 4 === 0)
            riff(part === 1 ? [0, 2, 4, 3] : [0, 2, 1], [0.5, 1, 2, 3]);
          else if (b % 4 === 1) playKey(part === 1 ? 4 : 2, 0, 1.75);
          else riff(part === 1 ? [3, 5, 4, 1] : [3, 2, 1], [0.5, 1, 2, 3]);
          break;
        default:
          riff([0, 2, 1]);
      }
    return { symbol, tones, melody, low, section, listen };
  });
  const all = bars.flatMap((b) => [...b.low, ...b.melody]);
  const range: [number, number] = [Math.min(55, ...all), Math.max(72, ...all)];
  return { bars, meter, beats, range, backing, example, calls };
}
export type Score = ReturnType<typeof score>;
export function clip(hits: Hit[], tempo: number, from: number, to: number) {
  const unit = 60 / tempo;
  return hits
    .filter((n) => n.beat + n.length > from && n.beat < to)
    .map((n) => ({
      pitch: n.pitch,
      at: Math.max(0, n.beat - from) * unit,
      duration: (Math.min(to, n.beat + n.length) - Math.max(n.beat, from)) * unit,
      gain: n.gain,
    }));
}
