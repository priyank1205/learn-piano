import { Note, Scale, Chord } from 'tonal';
import { line, names, pitch, demonstration, type Study } from '../curriculum/patterns.ts';

export type Hand = 'Right' | 'Left' | 'Both';
export type Guide = { left?: string; right?: string };
export interface Exercise extends Study {
  fingers: Guide[];
  subdivision?: number | Record<keyof Guide, number>;
  hand: Hand;
  touch?: 'joined' | 'short';
}
export const hands: Hand[] = ['Right', 'Left', 'Both'];
export const handLabel = (h: Hand) => (h === 'Both' ? 'Both hands' : h + ' hand');
export const fingerName = ['', 'thumb', 'index', 'middle', 'ring', 'little finger'];
export function fingerCue(g: Guide) {
  const label = (value: string) =>
    value.length === 1
      ? fingerName[Number(value)] + ' · ' + value
      : value.split('').join(' + ');
  if (g.left && g.right)
    return (
      'Left ' + g.left.split('').join('+') + ' · Right ' + g.right.split('').join('+')
    );
  return g.left ? 'Left ' + label(g.left) : 'Right ' + label(g.right!);
}
export function sample(s: Exercise, bpm: number) {
  const rate = s.subdivision;
  if (rate) {
    // Keep written rests silent. In a cross rhythm a strike by the other
    // hand must not cut the note short or distort the sound of the pulse.
    const seconds = 60 / bpm;
    return s.steps.flatMap(({ at, keys }, i) =>
      keys.map((pitch, j) => {
        const side = j < (s.fingers[i]?.left?.length ?? 0) ? 'left' : 'right';
        const slot = 1 / (typeof rate === 'number' ? rate : rate[side]);
        const next =
          typeof rate === 'number'
            ? i + 1
            : s.fingers.findIndex((g, k) => k > i && !!g[side]);
        const gap = (s.steps[next]?.at ?? s.beats) - at;
        const length = gap > slot * 1.5 + 1e-6 ? slot : gap;
        return { pitch, at: at * seconds, duration: length * seconds * 0.9 };
      })
    );
  }
  const notes = demonstration(s, bpm, s.touch === 'joined');
  return s.touch === 'short'
    ? notes.map((n) => ({ ...n, duration: (n.duration * 4) / 9 }))
    : notes;
}
// One token per attack. A slash separates left and right in a duet.
// Several digits on one side mean a chord in ascending pitch order.
export function pattern(
  hand: Hand,
  notes: string,
  fingers: string,
  bpm?: number,
  division = 1,
  touch?: Exercise['touch']
): Exercise {
  const study = line(handLabel(hand), notes, bpm, division);
  const tokens = fingers.includes(' ') ? fingers.split(' ') : fingers.split('');
  const cues = tokens.map((v): Guide => {
    if (hand === 'Both') {
      const [left, right] = v.split('/');
      return { left: left || undefined, right: right || undefined };
    }
    return hand === 'Left' ? { left: v } : { right: v };
  });
  return { ...study, hand, touch, fingers: cues };
}
export const families = [
  'Major scale',
  'Natural minor',
  'Harmonic minor',
  'Melodic minor',
  'Major arpeggio',
  'Minor arpeggio',
] as const;
export type Family = (typeof families)[number];
export type Options = {
  family: Family;
  root: string;
  hand: Hand;
  octaves: 1 | 2;
  division: 1 | 2 | 4;
};
export const defaults: Options = {
  family: 'Major scale',
  root: 'C',
  hand: 'Right',
  octaves: 1,
  division: 2,
};
export const rootsFor = (family: Family) =>
  family === 'Major scale' || family === 'Major arpeggio'
    ? 'C G D A E B Gb Db Ab Eb Bb F'.split(' ')
    : 'A E B F# C# G# Eb Bb F C G D'.split(' ');
export const pretty = (text: string) => text.replaceAll('#', '♯').replaceAll('b', '♭');
export const patternId = (o: Options) =>
  ['keys', families.indexOf(o.family), o.root, o.hand, o.octaves, o.division].join('.');
export function readOptions(id: string): Options | undefined {
  const [prefix, f, key, h, o, d] = id.split('.');
  const family = families[Number(f)],
    hand = hands.find((v) => v === h);
  if (
    prefix !== 'keys' ||
    !family ||
    !key ||
    !rootsFor(family).includes(key) ||
    !hand ||
    (o !== '1' && o !== '2') ||
    (d !== '1' && d !== '2' && d !== '4')
  )
    return;
  const options: Options = {
    family,
    hand,
    root: key,
    octaves: o === '1' ? 1 : 2,
    division: d === '1' ? 1 : d === '2' ? 2 : 4,
  };
  return patternId(options) === id ? options : undefined;
}
// Each group describes a repeatable octave, followed by its final finger.
// These are suggestions. Several schools use a different starting finger.
function scaleFingers(root: string, family: Family, ascending: boolean) {
  const minor = family !== 'Major scale';
  let right = '1231234',
    top = '5',
    left = '1432132',
    bottom = '5',
    end = '1';
  if (root === 'B') {
    left = '1321432';
    bottom = '4';
  }
  if (root === 'F') {
    right = '1234123';
    top = '4';
  }
  if (['Db', 'Ab', 'Eb', 'Bb', 'C#', 'G#'].includes(root)) {
    left = '3214321';
    bottom = '3';
    end = '2';
  }
  if (root === 'Gb' || root === 'F#') {
    left = '4321321';
    bottom = '4';
    end = '2';
  }
  if (root === 'Gb') {
    right = '2341231';
    top = '2';
  }
  if (root === 'Db') {
    right = '2312341';
    top = '2';
  }
  if (root === 'Ab' || root === 'C#' || root === 'G#' || root === 'F#') {
    right = '3412312';
    top = '3';
  }
  if (root === 'Eb') {
    right = '3123412';
    top = '3';
  }
  if (root === 'Bb') {
    right = '4123123';
    top = '4';
  }
  if (minor) {
    if (root === 'Bb') {
      left = '2132143';
      bottom = '2';
    }
    if (root === 'Eb') {
      left = '2143213';
      bottom = '2';
    }
    if (
      root === 'G#' &&
      (family === 'Natural minor' || (family === 'Melodic minor' && !ascending))
    ) {
      left = '3213214';
      bottom = '3';
      end = '3';
    }
  }
  return { left, bottom, end, right, top };
}
function arpeggioFingers(root: string, major: boolean) {
  if (['Ab', 'Db', 'Eb', 'C#', 'F#', 'G#'].includes(root) && (major || root !== 'Eb'))
    return { right: '412', first: '2', top: '4', left: '214', bottom: '2', end: '2' };
  if (root === 'Bb')
    return {
      right: '231',
      first: '2',
      top: '2',
      left: '321',
      bottom: '3',
      end: major ? '3' : '2',
    };
  return {
    right: '123',
    first: '1',
    top: '5',
    left: major && ['D', 'A', 'E', 'B', 'Gb'].includes(root) ? '132' : '142',
    bottom: '5',
    end: '1',
  };
}
function digits(o: Options, ascending: boolean) {
  const arp = o.family.endsWith('arpeggio');
  const pattern = arp
    ? arpeggioFingers(o.root, o.family === 'Major arpeggio')
    : scaleFingers(o.root, o.family, ascending);
  const { right, left, top, bottom, end } = pattern;
  const first = 'first' in pattern ? String(pattern.first) : right[0]!;
  return {
    r: first + right.repeat(o.octaves).slice(1) + top,
    l: bottom + left.repeat(o.octaves).slice(1) + end,
  };
}
function up(o: Options, ascending: boolean) {
  let tonic = o.root + '4';
  const notes: string[] = [];
  const arp = o.family.endsWith('arpeggio');
  const kind =
    o.family === 'Major scale'
      ? 'major'
      : o.family === 'Harmonic minor'
        ? 'harmonic minor'
        : o.family === 'Melodic minor' && ascending
          ? 'melodic minor'
          : 'minor';
  for (let i = 0; i < o.octaves; i++) {
    notes.push(
      ...(arp
        ? Chord.getChord(o.family === 'Major arpeggio' ? 'M' : 'm', o.root).intervals.map(
            (interval) => Note.transpose(tonic, interval)
          )
        : Scale.get(tonic + ' ' + kind).notes)
    );
    tonic = Note.transpose(tonic, '8P');
  }
  const { l, r } = digits(o, ascending);
  return [...notes, tonic].map((n, i) => {
    const keys: string[] = [];
    const g: Guide = {};
    if (o.hand !== 'Right') {
      keys.push(Note.transpose(n, '-8P'));
      g.left = l[i]!;
    }
    if (o.hand !== 'Left') {
      keys.push(n);
      g.right = r[i]!;
    }
    return { keys, g };
  });
}
export function build(
  o: Options,
  bpm = o.division === 1 ? 56 : o.division === 2 ? 72 : 88
): Exercise {
  const notes = [...up(o, true), ...up(o, false).slice(0, -1).reverse()];
  const title = pretty(o.root) + ' ' + o.family.toLowerCase();
  return {
    title,
    hand: o.hand,
    bpm,
    beats: Math.ceil(notes.length / o.division),
    meter: 4,
    flat:
      o.root.includes('b') ||
      (['C', 'F', 'G', 'D'].includes(o.root) && o.family.includes('minor')),
    spelling: Object.fromEntries(notes.flatMap((n) => n.keys.map((k) => [pitch(k), k]))),
    steps: notes.map((n, i) => ({ at: i / o.division, keys: n.keys.map(pitch) })),
    fingers: notes.map((n) => n.g),
  };
}
// End a compact keyboard row on E or B, so no black key straddles a break.
export function compactColumns(low: number, whites: number) {
  let count = 0;
  for (let n = low; count < whites; n++) {
    const pc = n % 12;
    if ([1, 3, 6, 8, 10].includes(pc)) continue;
    count++;
    if (count * 2 >= whites && (pc === 4 || pc === 11)) return count;
  }
  return whites;
}
export function turnCue(s: Exercise, index: number) {
  const before = s.fingers[index - 1],
    now = s.fingers[index];
  if (!before || !now || !s.steps[index]) return;
  for (const side of ['right', 'left'] as const) {
    const first = before[side],
      second = now[side];
    if (first?.length !== 1 || second?.length !== 1) continue;
    const current =
      s.steps[index]!.keys[side === 'right' ? s.steps[index]!.keys.length - 1 : 0]!;
    const last =
      s.steps[index - 1]!.keys[
        side === 'right' ? s.steps[index - 1]!.keys.length - 1 : 0
      ]!;
    // Wide shifts are jumps. Moving the whole hand is different from crossing a thumb.
    if (Math.abs(current - last) > 5) continue;
    const rising = side === 'right' ? current > last : current < last;
    const key = names([current], s);
    if (rising && second === '1' && first !== '1')
      return 'Move your ' + side + ' thumb to ' + key + '.';
    if (!rising && current !== last && first === '1' && second !== '1')
      return 'Bring ' + side + ' finger ' + second + ' over to ' + key + '.';
  }
}
