import { describe, expect, it } from 'vitest';
import type { OwnId } from '../plan.ts';
import { draft, idFor, nameFrom, readSong } from './file.ts';
import { guessRoles, splitHands, toRaw } from './hands.ts';
import { onGrid } from './midi.ts';
import { playOrder, readMusicXml } from './musicxml.ts';

const bytes = (text: string) => new TextEncoder().encode(text);
const id: OwnId = 'own-test';

interface Mark {
  /** Name and octave, as in F#4. */
  n?: string;
  d?: number;
  chord?: boolean;
  grace?: boolean;
  staff?: number;
  extra?: string;
}
const note = ({ n, d = 4, chord, grace, staff = 1, extra = '' }: Mark) => {
  const [, step, sign, octave] = /^([A-G])([#b]?)(\d)$/.exec(n ?? '') ?? [];
  const what = step
    ? `<pitch><step>${step}</step>${sign ? `<alter>${sign === '#' ? 1 : -1}</alter>` : ''}<octave>${octave}</octave></pitch>`
    : '<rest/>';
  return `<note>${grace ? '<grace/>' : ''}${chord ? '<chord/>' : ''}${what}${grace ? '' : `<duration>${d}</duration>`}<staff>${staff}</staff>${extra}</note>`;
};
const back = (d: number) => `<backup><duration>${d}</duration></backup>`;
const head = (time = '4/4', fifths = 0, mode = 'major') =>
  `<attributes><divisions>4</divisions><key><fifths>${fifths}</fifths><mode>${mode}</mode></key><time><beats>${time.split('/')[0]}</beats><beat-type>${time.split('/')[1]}</beat-type></time><staves>2</staves></attributes><sound tempo="96"/>`;
const song = (bars: string[], title = 'Tom &amp; Jerry') =>
  `<?xml version="1.0"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<!-- made for a test -->
<score-partwise version="4.0"><work><work-title>${title}</work-title></work>
<identification><creator type="composer">A. Person</creator></identification>
<part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
<part id="P1">${bars.map((b, i) => `<measure number="${i + 1}">${b}</measure>`).join('')}</part></score-partwise>`;
const four = (names: string, staff = 1) =>
  names
    .split(' ')
    .map((n) => note({ n, staff }))
    .join('');
const both = (right: string, left: string) => four(right) + back(16) + four(left, 2);

describe('MusicXML', () => {
  it('reads hands, key, speed and names', () => {
    const source = readMusicXml(
      song([head('4/4', -3) + both('Eb4 F4 G4 Ab4', 'Eb3 Bb2 Eb3 Bb2')])
    );
    expect(source).toMatchObject({
      title: 'Tom & Jerry',
      composer: 'A. Person',
      time: [4, 4],
      tempo: 96,
      keys: [[1, 'Eb', 'major']],
      bars: 1,
      notes: [],
    });
    expect(guessRoles(source.lines)).toEqual({ '0.1': 'right', '0.2': 'left' });
    const raw = toRaw(source, guessRoles(source.lines));
    expect(raw.notes.filter((n) => n.hand === 'treble').map((n) => n.name)).toEqual([
      'Eb4',
      'F4',
      'G4',
      'Ab4',
    ]);
  });
  it('joins tied notes, keeps chords together and puts small notes before the beat', () => {
    const tie = (type: string) => `<tie type="${type}"/>`;
    const { lines } = readMusicXml(
      song([
        head() +
          note({ n: 'C4', d: 8 }) +
          note({ n: 'E4', d: 8, chord: true }) +
          note({ n: 'G4', d: 8, extra: tie('start') }),
        note({ n: 'G4', d: 4, extra: tie('stop') }) +
          note({ n: 'A4', grace: true }) +
          note({ n: 'B4', grace: true }) +
          note({ n: 'C5', d: 12 }),
      ])
    );
    expect(lines[0]!.notes.map((n) => [n.name, n.at, n.length, !!n.small])).toEqual([
      ['C4', 0, 8, false],
      ['E4', 0, 8, false],
      ['G4', 8, 12, false],
      ['A4', 19.5, 0.25, true],
      ['B4', 19.75, 0.25, true],
      ['C5', 20, 12, false],
    ]);
  });
  it('counts a short first bar as a pickup', () => {
    const source = readMusicXml(
      song([head('3/4') + note({ n: 'G4' }), four('C5 D5 E5'), four('F5 E5 D5')])
    );
    expect(source.lines[0]!.notes[0]!.at).toBe(-4);
    expect(source.bars).toBe(2);
  });
  it('keeps the fingers and signs a score prints', () => {
    const extra =
      '<notations><technical><fingering>3</fingering></technical><ornaments><trill-mark/></ornaments><articulations><staccato/></articulations></notations>';
    const { lines } = readMusicXml(song([head() + note({ n: 'C4', d: 16, extra })]));
    expect(lines[0]!.notes[0]).toMatchObject({ finger: 3, signs: ['tr', 'dot'] });
  });
  it('says when it counts on through a change of time', () => {
    const three =
      '<attributes><time><beats>3</beats><beat-type>4</beat-type></time></attributes>';
    const source = readMusicXml(
      song([head() + four('C4 D4 E4 F4'), four('G4 A4 B4 C5'), three + four('C5 B4 A4')])
    );
    expect(source.time).toEqual([4, 4]);
    expect(source.notes[0]).toContain('3/4');
  });
  it('explains what is wrong with a file it can’t use', () => {
    expect(() => readMusicXml('<score-partwise><part>')).toThrow('damaged');
    expect(() => readMusicXml('<score-timewise></score-timewise>')).toThrow('partwise');
    expect(() => readMusicXml('<html></html>')).toThrow('isn’t a MusicXML score');
    expect(() => readMusicXml(song([head() + note({ d: 16 })]))).toThrow('no notes');
  });
});

describe('repeats', () => {
  const bar = (more: object = {}) => ({
    forward: false,
    back: 0,
    endings: [] as number[],
    jumps: new Set<string>(),
    ...more,
  });
  it('plays first and second endings', () => {
    const order = playOrder([
      bar(),
      bar({ endings: [1], back: 2 }),
      bar({ endings: [2] }),
      bar(),
    ]);
    expect(order).toEqual([0, 1, 0, 2, 3]);
  });
  it('repeats from the last forward sign', () => {
    expect(
      playOrder([bar(), bar({ back: 2 }), bar({ forward: true }), bar({ back: 2 })])
    ).toEqual([0, 1, 0, 1, 2, 3, 2, 3]);
  });
  it('goes back to the start and stops at the end sign, without repeating again', () => {
    const order = playOrder([
      bar({ back: 2 }),
      bar({ jumps: new Set(['fine']) }),
      bar({ jumps: new Set(['dacapo']) }),
    ]);
    expect(order).toEqual([0, 0, 1, 2, 0, 1]);
  });
  it('follows the sign and jumps to the coda', () => {
    const order = playOrder([
      bar(),
      bar({ jumps: new Set(['segno']) }),
      bar({ jumps: new Set(['tocoda']) }),
      bar({ jumps: new Set(['dalsegno']) }),
      bar({ jumps: new Set(['coda']) }),
    ]);
    expect(order).toEqual([0, 1, 2, 3, 1, 2, 4]);
  });
});

// A MIDI file with one track for each list of notes: start, length, key, in beats.
const vlq = (n: number) => {
  const out = [n & 127];
  while ((n >>= 7)) out.unshift((n & 127) | 128);
  return out;
};
const chunk = (name: string, data: number[]) => [
  ...bytes(name),
  0,
  (data.length >> 16) & 255,
  (data.length >> 8) & 255,
  data.length & 255,
  ...data,
];
function midi(tracks: [number, number, number][][], channel = 0) {
  const body = tracks.map((notes, t) => {
    const events = notes
      .flatMap(([at, length, key]) => [
        { at, on: 1, key },
        { at: at + length * 0.9, on: 0, key },
      ])
      .sort((a, b) => a.at - b.at || a.on - b.on);
    // 3/4 at 120, in the first track.
    const data = t ? [] : [0, 0xff, 0x58, 4, 3, 2, 24, 8, 0, 0xff, 0x51, 3, 7, 161, 32];
    let now = 0;
    for (const e of events) {
      const tick = Math.round(e.at * 480);
      data.push(...vlq(tick - now), 0x90 + channel, e.key, e.on ? 100 : 0);
      now = tick;
    }
    return chunk('MTrk', [...data, 0, 0xff, 0x2f, 0]);
  });
  return new Uint8Array([
    ...chunk('MThd', [0, 1, 0, tracks.length, 1, 224]),
    ...body.flat(),
  ]);
}

describe('MIDI', () => {
  it('reads time, speed, pickup and two tracks', async () => {
    const source = await readSong(
      midi([
        [
          [2, 1, 67],
          [3, 1, 72],
          [4, 0.5, 74],
          [4.5, 0.5, 76],
          [5, 1, 77],
        ],
        [[3, 3, 48]],
      ])
    );
    expect(source.time).toEqual([3, 4]);
    expect(Math.round(source.tempo!)).toBe(120);
    expect(source.lines[0]!.notes.map((n) => n.at)).toEqual([-4, 0, 4, 6, 8]);
    expect(source.lines[1]!.notes[0]).toMatchObject({ at: 0, length: 12, pitch: 48 });
  });
  it('puts played notes back on the beat, triplets too', () => {
    const played = [0.02, 0.35, 0.65, 1.01, 1.48, 2.98].map((at) => ({
      at,
      end: at + 0.3,
      pitch: 60 + Math.round(at * 10),
    }));
    const { notes } = onGrid(played);
    expect(notes.map((n) => Number(n.at.toFixed(2)))).toEqual([0, 0.33, 0.67, 1, 1.5, 3]);
  });
  it('ignores drums', async () => {
    await expect(readSong(midi([[[0, 1, 38]]], 9))).rejects.toThrow('no notes');
  });
  it('refuses a file that stops halfway', async () => {
    const whole = midi([[[0, 1, 60]]]);
    await expect(readSong(whole.slice(0, 40))).rejects.toThrow();
  });
});

it('shares one line between two hands', () => {
  const waltz = [0, 1, 2, 3].flatMap((bar) => [
    { at: bar * 12, length: 4, pitch: 41 },
    ...[53, 57, 60].map((pitch) => ({ at: bar * 12 + 4, length: 4, pitch })),
    { at: bar * 12, length: 12, pitch: 72 + bar },
  ]);
  for (const n of splitHands(waltz, 60))
    expect(n.hand, String(n.pitch)).toBe(n.pitch > 70 ? 'treble' : 'bass');
});

describe('choosing a file', () => {
  it('knows what it was given by looking inside', async () => {
    await expect(readSong(bytes('%PDF-1.7'))).rejects.toThrow('picture of the music');
    await expect(readSong(bytes('ID3 something'))).rejects.toThrow('sound recording');
    await expect(readSong(bytes('hello'))).rejects.toThrow('MusicXML, MXL or MIDI');
    await expect(readSong(new Uint8Array())).rejects.toThrow('empty');
    expect(nameFrom('moon_river-easy.mid')).toBe('moon river easy');
  });
  it('gives the same file the same name every time', async () => {
    expect(await idFor(bytes('a'))).toBe(await idFor(bytes('a')));
    expect(await idFor(bytes('a'))).not.toBe(await idFor(bytes('b')));
    expect(await idFor(bytes('a'))).toMatch(/^own-[\da-f]{12}$/);
  });
  it('opens a compressed score', async () => {
    const text = bytes(song([head() + both('C4 D4 E4 F4', 'C3 G3 C3 G3')]));
    const stream = new Blob([text])
      .stream()
      .pipeThrough(new CompressionStream('deflate-raw'));
    const data = new Uint8Array(await new Response(stream).arrayBuffer());
    const name = bytes('song.musicxml');
    const word = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, n >>> 24];
    const shared = [
      ...[8, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      ...word(data.length),
      ...word(text.length),
      ...[name.length, 0, 0, 0],
    ];
    const local = [...word(0x04034b50), 20, 0, 0, 0, ...shared, ...name, ...data];
    const central = [
      ...[...word(0x02014b50), 20, 0, 20, 0, 0, 0, ...shared],
      ...[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...word(0), ...name],
    ];
    const end = [
      ...[...word(0x06054b50), 0, 0, 0, 0, 1, 0, 1, 0],
      ...[...word(central.length), ...word(local.length), 0, 0],
    ];
    const source = await readSong(new Uint8Array([...local, ...central, ...end]));
    expect(source.title).toBe('Tom & Jerry');
    expect(source.lines).toHaveLength(2);
  });
});

it('makes a whole lesson from a file', () => {
  const tune = ['C5 D5 E5 F5', 'G5 A5 G5 E5', 'F5 D5 B4 G4', 'C5 E5 C5 C5'];
  const low = ['C3 G3 E3 G3', 'C3 G3 E3 G3', 'B2 G3 D3 G3', 'C3 G3 C3 C3'];
  const bars = [...tune, ...tune].map((t, i) => (i ? '' : head()) + both(t, low[i % 4]!));
  const source = readMusicXml(song(bars));
  const { lesson, bars: count, notes } = draft(id, source, guessRoles(source.lines), 60);
  expect(count).toBe(8);
  expect(notes).toEqual([]);
  expect(lesson.id).toBe(id);
  expect(lesson.sections.at(-1)!.to).toBe(8);
  expect(() => draft(id, source, { '0.1': 'none', '0.2': 'none' }, 60)).toThrow(
    'at least one line'
  );
});

it('previews the written bass of imported music with the same saved sections', () => {
  const bars = Array.from(
    { length: 4 },
    (_, i) => (i ? '' : head()) + both('C5 D5 E5 F5', 'A1 G3 E3 G3')
  );
  const source = readMusicXml(song(bars));
  const parts = guessRoles(source.lines);
  const small = draft(id, source, parts, 60);
  const large = draft(id, source, parts, 60, false);
  expect(small.score.moved).toEqual([1, 2, 3, 4]);
  expect(large.score.moved).toEqual([]);
  expect(large.score.marks.flat(2).some((m) => m.names.includes('A1'))).toBe(true);
  expect(large.lesson.sections).toEqual(small.lesson.sections);
  expect(large.raw).toEqual(small.raw);
});
