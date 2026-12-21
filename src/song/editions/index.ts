import { Note } from 'tonal';
import type { Piece } from '../catalog.ts';
import type { Course } from '../course/plan.ts';
import manifest from './editions.json';

const records = Object.values(manifest);
export type EditionId = keyof typeof manifest;
type RecordData = (typeof records)[number];
export const editionId = (id: number): EditionId => ('mutopia-' + id) as EditionId;
export const isEdition = (id: string): id is EditionId => Object.hasOwn(manifest, id);
// Cache the promise as well as the data so React can suspend on a stable
// resource while opening a score, even under StrictMode.
const files = import.meta.glob<string>('./notes-*.txt', {
  query: '?raw',
  import: 'default',
});
const lines = new Map<EditionId, string>();
const pending = new Map<number, Promise<void>>();
function loadStage(stage: number) {
  const loading = pending.get(stage);
  if (loading) return loading;
  const load = files['./notes-' + stage + '.txt']!;
  const task = load().then((text) => {
    for (const line of text.trim().split('\n')) {
      const at = line.indexOf(':');
      lines.set(editionId(Number(line.slice(0, at))), line.slice(at + 1));
    }
  });
  pending.set(stage, task);
  return task;
}
export const loadScore = (id: EditionId) => loadStage(manifest[id].stage);
// The headless score and grading suite exercises every edition synchronously.
if (import.meta.env.SSR) await Promise.all(records.map((r) => loadStage(r.stage)));

export function voiceLengths(id: EditionId, bar: number) {
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
  const row = manifest[id].density;
  const i = (bar - 1) * 2;
  return [alphabet.indexOf(row[i]!), alphabet.indexOf(row[i + 1]!)] as const;
}
const decoded = new Map<EditionId, number[][]>();
export function rowsFor(id: EditionId) {
  const prior = decoded.get(id);
  if (prior) return prior;

  const bytes = atob(lines.get(id)!);
  let cursor = 0;
  const byte = () => bytes.charCodeAt(cursor++);
  const read = () => {
    let n = 0,
      m = 1,
      b;
    do {
      b = byte();
      n += (b & 127) * m;
      m *= 128;
    } while (b >= 128);
    return n;
  };
  const bars = Array.from({ length: manifest[id].bars }, () => {
    const count = read(),
      row: number[] = [];
    let at = 0;
    for (let j = 0; j < count; j++) {
      at += read();
      const duration = read(),
        p = byte();
      row.push(at, duration, p >= 128 ? 128 - p : p);
    }
    return row;
  });
  if (bytes.length !== cursor) throw new Error('Invalid score ' + id);
  decoded.set(id, bars);
  return bars;
}

export const levelFor = (stage: number): Piece['level'] =>
  stage <= 1
    ? 'Starter'
    : stage === 2
      ? 'Beginner'
      : stage === 3
        ? 'Improver'
        : stage <= 5
          ? 'Intermediate'
          : stage === 6
            ? 'Upper intermediate'
            : stage <= 8
              ? 'Advanced'
              : 'Concert';
const names = [
  'Find the opening',
  'Follow the line',
  'Listen for changes',
  'Join the phrase',
];
function describe(r: RecordData) {
  const { title, composer, meter } = r;
  if (/Fugue|Invention|Sinfonia|Fuga/.test(title))
    return [
      'Independent voices',
      'Hum one line. Keep it moving when the other hand enters.',
      'ear',
      'Focused',
    ] as const;
  if (composer.includes('Joplin'))
    return [
      'Syncopation',
      'Count the half beats aloud. Play the left hand alone before adding the tune.',
      'rhythm',
      'Bright',
    ] as const;
  if (/Étude|study|Toccata/i.test(title))
    return [
      'Even attacks',
      'Stop after a small group. Prepare the next position before restarting.',
      'touch',
      'Energetic',
    ] as const;
  if (/Minuet|Menuet|Waltz|Polonaise/.test(title) || meter === 3)
    return [
      'Dance pulse',
      'Tap the first beat of each bar while singing the melody.',
      'rhythm',
      'Flowing',
    ] as const;
  if (/Sonat/i.test(title))
    return [
      'Chord changes',
      'Play just the first change of each bar. Notice where the bass moves.',
      'chords',
      'Bright',
    ] as const;
  if (r.tempo <= 78)
    return [
      'Singing line',
      'Sing the upper notes as one phrase, then play the bass quietly underneath.',
      'ear',
      'Calm',
    ] as const;
  return [
    'Connected playing',
    'Listen for the next note as you release each key. Keep the spaces even.',
    'touch',
    'Flowing',
  ] as const;
}
// The short study is deliberately separate from the source score. Keep
// the same pitch classes in two adjacent registers for hands-apart practice.
const registers = new Map<number, number>();
function register(pitch: number) {
  if (!registers.has(pitch))
    registers.set(
      pitch,
      Note.midi(
        Note.pitchClass(Note.fromMidi(Math.abs(pitch))) + (pitch < 0 ? '3' : '4')
      )!
    );
  return registers.get(pitch)!;
}
function theme(r: RecordData): Piece {
  const [skill, tip, focus, mood] = describe(r);
  const bars = r.theme.map(([low, ...line]) => {
    const right: Piece['bars'][number]['right'] = [];
    for (const p of line) {
      if (p) right.push([register(p), 1]);
      else right.at(-1)![1]++;
    }
    return { left: register(-low!), right };
  });
  return {
    title: r.title,
    composer: r.composer,
    reference: r.ref,
    stage: r.stage,
    level: levelFor(r.stage),
    genre: r.composer.includes('Joplin') ? 'Ragtime' : 'Classical',
    meter: r.meter as Piece['meter'],
    tempo: Math.max(60, Math.min(84, r.tempo)),
    titles: names,
    skill,
    skills: ['keys', focus],
    mood,
    focus,
    tip,
    bars,
    range: [48, 72],
    edition: 'Theme study · Simplified rhythm and octaves',
  };
}
function course(r: RecordData): Course {
  const [, tip] = describe(r);
  const size = r.stage >= 7 ? 1 : 2;
  const count = Math.ceil(r.bars / 8);
  const chapters = Array.from({ length: count }, (_, i) => {
    const start = 1 + Math.floor((i * r.bars) / count);
    const title =
      i === 0 ? 'Opening' : i === count - 1 ? 'Closing phrase' : 'Section ' + (i + 1);
    const cues = [
      tip,
      'Learn the lower line first. Add the upper line one beat at a time.',
      'Sing the high notes. Then play them with a steady beat.',
      'Play across the bar line. Practise the last beat into the next downbeat.',
    ];
    return { start, title, cue: cues[i % cues.length]!, size };
  });
  return { meter: r.meter, bars: r.bars, tempo: r.tempo, source: r.source, chapters };
}
function table<T>(build: (r: RecordData) => T) {
  return Object.fromEntries(records.map((r) => [editionId(r.id), build(r)])) as Record<
    EditionId,
    T
  >;
}
export const editions = table(theme);
export const volumes = table(course);
