import { Key, Note } from 'tonal';
import { near, type KeyChange } from '../auto/raw.ts';
import { MOST_NOTES, type Line, type Source } from './source.ts';
import { all, get, number, parseXml, text, type Node } from './xml.ts';

// Read a MusicXML score: what notation programs export. It names every note,
// so nothing has to be guessed but which staff belongs to which hand.

interface Read {
  /** In sixteenths, from the start of the bar. */
  at: number;
  length: number;
  pitch: number;
  name: string;
  staff: number;
  finger?: number;
  signs?: string[];
  small?: boolean;
  /** Carries on from the same note before it. */
  tied: boolean;
}
interface Bar {
  notes: Read[][];
  length: number;
  time: [number, number];
  key?: { fifths: number; mode: string };
  tempo?: number;
  forward: boolean;
  /** How many times to play the repeat that ends here. */
  back: number;
  endings: number[];
  jumps: Set<string>;
}
const ornaments: Record<string, string> = {
  'trill-mark': 'tr',
  mordent: 'mord',
  'inverted-mordent': 'prall',
  turn: 'turn',
};

function readPart(part: Node, bars: Bar[], index: number) {
  let divisions = 1;
  let time: [number, number] = [4, 4];
  let shift = 0;
  let endings: number[] = [];
  for (const [i, measure] of all(part, 'measure').entries()) {
    const bar = (bars[i] ??= {
      notes: [],
      length: 0,
      time,
      forward: false,
      back: 0,
      endings: [],
      jumps: new Set(),
    });
    const notes: Read[] = (bar.notes[index] = []);
    let at = 0;
    let end = 0;
    let last = 0;
    let small: Read[] = [];
    const jump = (sound: Node | undefined) => {
      for (const key of ['dacapo', 'dalsegno', 'segno', 'coda', 'tocoda', 'fine'])
        if (sound?.attrs[key]) bar.jumps.add(key);
      const tempo = Number(sound?.attrs.tempo);
      if (tempo > 0) bar.tempo ??= tempo;
    };
    for (const item of measure.children) {
      const length = ((number(item, 'duration') ?? 0) * 4) / divisions;
      if (item.name === 'attributes') {
        divisions = number(item, 'divisions') || divisions;
        const beats = text(item, 'time/beats').split('+').map(Number);
        const type = number(item, 'time/beat-type');
        if (type && beats.every((b) => b > 0))
          time = [beats.reduce((a, b) => a + b), type];
        const fifths = number(item, 'key/fifths');
        if (fifths !== undefined && Math.abs(fifths) < 8)
          bar.key ??= { fifths, mode: text(item, 'key/mode') };
        if (get(item, 'transpose'))
          shift =
            (number(item, 'transpose/chromatic') ?? 0) +
            12 * (number(item, 'transpose/octave-change') ?? 0);
      } else if (item.name === 'backup') at -= length;
      else if (item.name === 'forward') at += length;
      else if (item.name === 'sound') jump(item);
      else if (item.name === 'direction') {
        jump(get(item, 'sound'));
        const kinds = all(item, 'direction-type');
        if (kinds.some((k) => get(k, 'segno'))) bar.jumps.add('segno');
        if (kinds.some((k) => get(k, 'coda')) && !bar.jumps.has('tocoda'))
          bar.jumps.add('coda');
        const mark = kinds.map((k) => get(k, 'metronome')).find(Boolean);
        const each = { whole: 4, half: 2, quarter: 1, eighth: 0.5, '16th': 0.25 }[
          text(mark, 'beat-unit')
        ];
        const rate = number(mark, 'per-minute');
        if (rate && each)
          bar.tempo ??= rate * each * (get(mark, 'beat-unit-dot') ? 1.5 : 1);
      } else if (item.name === 'barline') {
        const repeat = get(item, 'repeat');
        if (repeat?.attrs.direction === 'forward') bar.forward = true;
        if (repeat?.attrs.direction === 'backward')
          bar.back = Math.max(2, Number(repeat.attrs.times) || 2);
        const ending = get(item, 'ending');
        if (ending?.attrs.type === 'start')
          endings = (ending.attrs.number ?? '')
            .split(/[,\s]+/)
            .map(Number)
            .filter(Boolean);
        if (endings.length) bar.endings = endings;
        if (ending && ending.attrs.type !== 'start') endings = [];
      } else if (item.name === 'note') {
        const chord = !!get(item, 'chord');
        const grace = !!get(item, 'grace');
        const start = chord ? last : at;
        if (!chord && !grace) {
          last = at;
          at += length;
        }
        const step = text(item, 'pitch/step');
        if (!step || get(item, 'cue')) continue;
        const alter = Math.round(number(item, 'pitch/alter') ?? 0);
        const written =
          step +
          (alter < 0 ? 'b'.repeat(-alter) : '#'.repeat(alter)) +
          text(item, 'pitch/octave');
        const midi = Note.midi(written);
        if (midi == null) continue;
        const marks = all(item, 'notations');
        const finger = marks
          .flatMap((n) => all(n, 'technical'))
          .map((n) => number(n, 'fingering'))
          .find((n) => n && n >= 1 && n <= 5);
        const signs = [
          ...marks
            .flatMap((n) => all(n, 'ornaments'))
            .flatMap((n) => n.children.flatMap((c) => ornaments[c.name] ?? [])),
          ...(marks.some((n) => get(n, 'articulations/staccato')) ? ['dot'] : []),
          ...(marks.some((n) => get(n, 'fermata')) ? ['ferm'] : []),
        ];
        const read: Read = {
          at: start,
          length: grace ? 0.25 : length,
          pitch: midi + shift,
          name: shift ? '' : written,
          staff: number(item, 'staff') ?? 1,
          tied: all(item, 'tie').some((t) => t.attrs.type === 'stop'),
          ...(finger ? { finger } : {}),
          ...(signs.length ? { signs } : {}),
        };
        if (grace) {
          read.small = true;
          // A chord of small notes shares its time with the one before it.
          const with_ = small.at(-1);
          read.at = chord && with_ ? with_.at : small.length;
          small.push(read);
        } else {
          if (small.length && !chord) {
            const steps = Math.max(...small.map((s) => s.at)) + 1;
            for (const s of small) s.at = start - (steps - s.at) * 0.25;
            notes.push(...small);
            small = [];
          }
          if (length > 0) notes.push(read);
        }
      }
      end = Math.max(end, at);
    }
    bar.time = time;
    bar.length = Math.max(bar.length, end);
  }
}

/** The order the bars are played in, with every repeat written out. */
export function playOrder(bars: Pick<Bar, 'forward' | 'back' | 'endings' | 'jumps'>[]) {
  const order: number[] = [];
  const find = (key: string) => bars.findIndex((b) => b.jumps.has(key));
  let start = 0;
  let pass = 1;
  let jumped = false;
  let i = 0;
  while (i < bars.length && order.length < 3000) {
    const bar = bars[i]!;
    if (bar.forward && start !== i) {
      start = i;
      pass = 1;
    } else if (!bar.endings.length && bars[i - 1]?.endings.length && start < i) {
      start = i;
      pass = 1;
    }
    if (bar.endings.length) {
      // After a jump back, only the last ending is played.
      let to = i;
      while (bars[to + 1]?.endings.join() === bar.endings.join()) to++;
      const more = (bars[to + 1]?.endings.length ?? 0) > 0;
      if (jumped ? more : !bar.endings.includes(pass) && more) {
        i = to + 1;
        continue;
      }
    }
    order.push(i);
    if (jumped && bar.jumps.has('fine')) break;
    if (jumped && bar.jumps.has('tocoda') && find('coda') > i) {
      i = find('coda');
      continue;
    }
    if (bar.back && !jumped) {
      if (pass < bar.back) {
        pass++;
        i = start;
        continue;
      }
      if (!bars[i + 1]?.endings.length) {
        pass = 1;
        start = i + 1;
      }
    }
    const again = bar.jumps.has('dacapo')
      ? 0
      : bar.jumps.has('dalsegno')
        ? find('segno')
        : -1;
    if (again >= 0 && !jumped) {
      jumped = true;
      pass = 1;
      start = i = again;
      continue;
    }
    i++;
  }
  return order;
}

const full = ([top, bottom]: [number, number]) => (top * 16) / bottom;
/** The time signature most of the piece is in. */
export function mainTime(times: { time: [number, number]; length: number }[]) {
  const all = new Map<string, number>();
  for (const { time, length } of times)
    all.set(time.join('/'), (all.get(time.join('/')) ?? 0) + length);
  const sorted = [...all].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  return {
    time: (sorted[0] ?? '4/4').split('/').map(Number) as [number, number],
    others: sorted.slice(1),
  };
}
export const timeNote = (time: [number, number], others: string[]) =>
  'The time signature changes in this piece (' +
  others.join(', ') +
  '). The app keeps counting in ' +
  time.join('/') +
  ', so some bar lines fall in other places than in print.';

export function readMusicXml(source: string): Source {
  const root = parseXml(source);
  if (root.name === 'score-timewise')
    throw new Error(
      'That MusicXML file is saved in the “timewise” form. Export it again as “partwise”.'
    );
  if (root.name !== 'score-partwise')
    throw new Error('That isn’t a MusicXML score. Export it again as MusicXML.');
  const parts = all(root, 'part');
  const bars: Bar[] = [];
  for (const [i, part] of parts.entries()) readPart(part, bars, i);
  const order = playOrder(bars);
  const { time, others } = mainTime(bars);
  const size = full(time);
  const said = all(get(root, 'part-list'), 'score-part');
  const lines = new Map<string, Line>();
  const down = new Map<string, Line['notes'][number]>();
  const keys: { bar: number; fifths: number; mode: string }[] = [];
  let at = 0;
  let count = 0;
  for (const [n, i] of order.entries()) {
    const bar = bars[i]!;
    // A short first bar is a pickup. A bar split by a repeat adds up by itself.
    const short = bar.length > 0 && bar.length < full(bar.time) - 0.01;
    const length = short || bar.length > full(bar.time) ? bar.length : full(bar.time);
    if (!n && short && order.length > 1) at = -length;
    if (bar.key) {
      const start = Math.max(1, Math.floor(at / size + 0.01) + 1);
      const last = keys.at(-1);
      if (last?.bar === start) keys.pop();
      if (keys.at(-1)?.fifths !== bar.key.fifths) keys.push({ bar: start, ...bar.key });
    }
    for (const [p, notes] of bar.notes.entries()) {
      const id = said.findIndex((s) => s.attrs.id === parts[p]!.attrs.id);
      const label = text(said[id], 'part-name') || 'Part ' + (p + 1);
      const program = number(said[id], 'midi-instrument/midi-program');
      const staves = new Set(bars.flatMap((b) => (b.notes[p] ?? []).map((x) => x.staff)))
        .size;
      for (const { staff, tied, name, ...note } of notes.toSorted(
        (a, b) => a.at - b.at
      )) {
        const key = p + '.' + staff;
        let line = lines.get(key);
        if (!line) {
          line = {
            id: key,
            name:
              staves > 1
                ? label + (staff === 1 ? ', upper staff' : ', lower staff')
                : label,
            piano:
              staves > 1 ||
              (program !== undefined && program <= 8) ||
              /pian|klav/i.test(label),
            notes: [],
          };
          lines.set(key, line);
        }
        const start = at + note.at;
        const before = down.get(key + '/' + note.pitch);
        if (tied && before && near(before.at + before.length, start)) {
          before.length += note.length;
          continue;
        }
        const next = { ...note, at: start, ...(name ? { name } : {}) };
        if (!note.small) down.set(key + '/' + note.pitch, next);
        line.notes.push(next);
        if (++count > MOST_NOTES)
          throw new Error('That piece is too long for the app to take in.');
      }
    }
    at += length;
  }
  if (!count) throw new Error('There are no notes in that file.');
  const names = (node: Node) =>
    text(node, 'work/work-title') || text(node, 'movement-title');
  const composer = all(get(root, 'identification'), 'creator').find(
    (c) => c.attrs.type === 'composer'
  );
  return {
    title: names(root),
    composer: text(composer).split('\n')[0]!.trim(),
    time,
    tempo: bars.find((b) => b.tempo)?.tempo,
    keys: keys.map((k): KeyChange => {
      const tonic = Key.majorTonicFromKeySignature(
        k.fifths < 0 ? 'b'.repeat(-k.fifths) : '#'.repeat(k.fifths)
      )!;
      return [
        k.bar,
        k.mode === 'minor' ? Key.majorKey(tonic).minorRelative : tonic,
        k.mode === 'minor' ? 'minor' : 'major',
      ];
    }),
    bars: Math.max(1, Math.ceil(at / size - 0.02)),
    lines: [...lines.values()],
    ...(order.length > bars.length ? { unfolded: true } : {}),
    notes: others.length ? [timeNote(time, others)] : [],
  };
}
