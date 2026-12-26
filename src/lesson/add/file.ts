import { notate } from '../auto/notate.ts';
import { make } from '../auto/index.ts';
import { barsIn } from '../music.ts';
import type { OwnId } from '../plan.ts';
import { toRaw, type Roles } from './hands.ts';
import { readMidi } from './midi.ts';
import { readMusicXml } from './musicxml.ts';
import type { Source } from './source.ts';
import { get, parseXml } from './xml.ts';
import { unzip } from './zip.ts';

const BIGGEST = 12_000_000;
const decode = (bytes: Uint8Array) =>
  new TextDecoder(
    bytes[0] === 0xff && bytes[1] === 0xfe
      ? 'utf-16le'
      : bytes[0] === 0xfe && bytes[1] === 0xff
        ? 'utf-16be'
        : 'utf-8'
  ).decode(bytes);

async function compressed(bytes: Uint8Array<ArrayBuffer>) {
  const files = unzip(bytes);
  if ([...files.keys()].some((name) => name.endsWith('.mscx')))
    throw new Error(
      'That is a MuseScore file. Open it in MuseScore and export it as MusicXML.'
    );
  const index = await files.get('META-INF/container.xml')?.();
  const named =
    index && get(parseXml(decode(index)), 'rootfiles/rootfile')?.attrs['full-path'];
  const main =
    named && files.has(named)
      ? named
      : [...files.keys()].find(
          (n) => /\.(musicxml|xml)$/i.test(n) && !n.startsWith('META-INF')
        );
  if (!main) throw new Error('There is no score inside that compressed file.');
  return readMusicXml(decode(await files.get(main)!()));
}

/** Read a song file by looking inside it, whatever it is called. */
export async function readSong(bytes: Uint8Array<ArrayBuffer>): Promise<Source> {
  if (!bytes.length) throw new Error('That file is empty.');
  if (bytes.length > BIGGEST) throw new Error('That file is too big to open.');
  const start = new TextDecoder('latin1').decode(bytes.subarray(0, 512));
  if (start.startsWith('MThd')) return readMidi(bytes);
  if (start.startsWith('RIFF') && start.slice(8, 12) === 'RMID')
    return readMidi(bytes.slice(20));
  if (start.startsWith('PK')) return compressed(bytes);
  if (start.startsWith('%PDF') || /^(\x89PNG|\xff\xd8|GIF8)/.test(start))
    throw new Error(
      'That is a picture of the music, and the app needs the notes themselves. Look for a MusicXML or MIDI version.'
    );
  if (/^(ID3|OggS|fLaC|RIFF)/.test(start))
    throw new Error('That is a sound recording. The app needs a MusicXML or MIDI file.');
  const text = decode(bytes);
  if (/^\s*(\ufeff)?\s*</.test(text)) return readMusicXml(text);
  throw new Error(
    'The app can’t read that kind of file. It needs MusicXML, MXL or MIDI.'
  );
}

/** The same file always gets the same name, so adding it twice changes nothing. */
export async function idFor(bytes: Uint8Array<ArrayBuffer>): Promise<OwnId> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return `own-${[...hash.slice(0, 6)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}
export const nameFrom = (file: string) =>
  file
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim();

/** Everything about a song that can be shown before it is saved. */
export function draft(
  id: OwnId,
  source: Source,
  roles: Roles,
  point: number,
  compact = true
) {
  const raw = toRaw(source, roles, point);
  if (raw.notes.length < 8)
    throw new Error('Choose at least one line with some notes in it.');
  // Keep the existing section map stable for a later switch in either direction.
  const { score: copy, lesson } = make(id, raw);
  const score = compact || !copy.moved.length ? copy : notate(raw, false);
  const bars = score.bars - (score.first ? 0 : 1);
  const notes = [
    ...source.notes,
    ...(source.unfolded
      ? ['Repeats are written out, so bar numbers run ahead of the printed copy.']
      : []),
    ...(source.tempo
      ? []
      : ['The file doesn’t say how fast to play, so the app guessed.']),
    ...(!compact
      ? score.moved.length
        ? ['Some notes go beyond 88 keys and have moved into the piano’s range.']
        : []
      : score.moved.length > score.bars / 3
        ? [
            'It was written for a bigger keyboard. Notes were moved an octave in ' +
              score.moved.length +
              ' bars.',
          ]
        : score.moved.length
          ? [barsIn(score.moved) + ' had notes moved an octave to fit 61 keys.']
          : []),
  ];
  return {
    raw,
    score,
    bars,
    notes,
    lesson: { ...lesson, ...(source.unfolded ? { unfolded: true } : {}) },
  };
}
export type Draft = ReturnType<typeof draft>;
