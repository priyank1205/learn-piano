import { pageOf as written } from '../book/notation.ts';
import { pitch } from '../curriculum/patterns.ts';
import type { Mark, Page, Part, Staff } from '../reading/music.ts';
import {
  barsIn,
  type LessonPiece,
  type Passage,
  type PieceId,
  type Recipe,
} from './plan.ts';
import { engraved, pageOf } from './score.ts';

export interface Drill {
  name: string;
  how: string;
  page: Page;
  part: Part;
  timed: boolean;
  bpm: number;
}

// The practice methods teachers reach for first. Each is a way of cutting up
// the score, so the notes and fingers are always the ones in the piece.
const kinds = {
  shapes: [
    'Find the shapes',
    'Press each hand position as one chord. Be there before you press.',
  ],
  'long-short': [
    'Long, short',
    'Lean on the long note and flick the short one. Keep the wrist loose.',
  ],
  'short-long': [
    'Short, long',
    'Now the other way round. The quick note falls straight into the long one.',
  ],
  bursts: [
    'Short bursts',
    'Play one beat quickly, then stop and breathe. Think ahead to the next one while you wait.',
  ],
  slow: ['Note by note', 'The music waits for you. Say the finger numbers as you go.'],
  loop: [
    'Slow loop',
    'A little over half speed, with the click. Stop while it still feels easy.',
  ],
  top: [
    'The tune alone',
    'Play only the top line, and sing it. This is what people will hear.',
  ],
  low: ['The lower line alone', 'Play only the bottom line. It is a tune of its own.'],
  outer: [
    'Tune and bass',
    'Leave out the middle notes. Hear the two outside lines move together.',
  ],
  beats: [
    'Only the beats',
    'Play just what lands on a beat. It shows where both hands need to be.',
  ],
} as const;
type Kind = keyof typeof kinds;
type Hand = 'right' | 'left' | 'both';
interface Event {
  at: number;
  bar: number;
  tick: number;
  notes: { name: string; finger?: string }[];
  mark: Mark;
}

const staffOf = { right: 'treble', left: 'bass' } as const;
const byPitch = (a: { name: string }, b: { name: string }) =>
  pitch(a.name) - pitch(b.name);

/** Everything one hand strikes in these bars, with a finger for each note. */
export function strikes(
  id: PieceId,
  staff: Staff,
  from: number,
  to: number,
  score = engraved(id)
) {
  const { marks, first, meter, unit } = score;
  const span = meter * unit;
  const events = new Map<number, Event>();
  for (let bar = from; bar <= to; bar++)
    for (const mark of marks[bar - first] ?? []) {
      if ((mark.hand ?? mark.staff) !== staff || mark.tie) continue;
      const struck = mark.names.filter((n) => !mark.tied?.includes(n));
      const fingers = mark.fingers ?? mark.hint ?? '';
      const at = bar * span + mark.tick;
      for (const [i, name] of struck.entries()) {
        const event = events.get(at) ?? { at, bar, tick: mark.tick, notes: [], mark };
        const known = event.notes.find((n) => n.name === name);
        const finger = fingers.length === struck.length ? fingers[i] : undefined;
        if (known) known.finger ??= finger;
        else event.notes.push({ name, finger });
        events.set(at, event);
      }
    }
  return [...events.values()]
    .sort((a, b) => a.at - b.at)
    .map((e) => ({ ...e, notes: e.notes.toSorted(byPitch) }));
}

/** Notes gathered into the hand positions that cover them. */
function shapes(events: Event[], staff: Staff) {
  const out: Event['notes'][] = [];
  let now: Event['notes'] = [];
  let bar = events[0]?.bar;
  const fits = (all: Event['notes']) => {
    const sorted = all.toSorted(byPitch);
    const order = sorted.map((n) => Number(n.finger));
    return (
      pitch(sorted.at(-1)!.name) - pitch(sorted[0]!.name) <= 12 &&
      order.every(
        (f, i) => !i || (staff === 'treble' ? f > order[i - 1]! : f < order[i - 1]!)
      )
    );
  };
  const flush = () => {
    const key = (notes: Event['notes']) => notes.map((n) => n.name).join();
    if (now.length && key(now) !== key(out.at(-1) ?? [])) out.push(now);
    now = [];
  };
  for (const e of events) {
    const fresh = e.notes.filter((n) => !now.some((o) => o.name === n.name));
    if (e.bar !== bar || !fits([...now, ...fresh])) {
      flush();
      now = [...e.notes];
    } else now = [...now, ...fresh].toSorted(byPitch);
    bar = e.bar;
  }
  flush();
  return out;
}

type Cell = { notes: Event['notes']; length: number; tuplet?: Mark };
/** Lay notes end to end into bars, with rests to fill the last one. */
function lay(
  id: PieceId,
  staff: Staff,
  from: number,
  meter: number,
  unit: number,
  cells: Cell[]
) {
  const base = pageOf(id, from, from, '');
  const span = meter * unit;
  const marks: Mark[] = [];
  let at = 0;
  for (const { notes, length, tuplet } of cells) {
    marks.push({
      staff,
      bar: Math.floor(at / span + 0.001),
      tick: Math.round((at % span) * 960) / 960,
      length,
      names: notes.map((n) => n.name),
      tie: false,
      ...(notes.length && notes.every((n) => n.finger)
        ? { fingers: notes.map((n) => n.finger).join('') }
        : {}),
      ...(tuplet?.tuplet ? { value: tuplet.value, tuplet: tuplet.tuplet } : {}),
    });
    at += length;
  }
  while (at % span > 0.01) {
    const length = Math.min(unit, span - (at % span));
    marks.push({
      staff,
      bar: Math.floor(at / span + 0.001),
      tick: at % span,
      length,
      names: [],
      tie: false,
    });
    at += length;
  }
  const bars = Math.round(at / span);
  // Print each hand in the clef that keeps it on the staff.
  const clefs = Array.from({ length: bars }, (_, bar): Staff => {
    const ps = marks.filter((m) => m.bar === bar).flatMap((m) => m.names.map(pitch));
    const mean = ps.reduce((a, b) => a + b, 0) / (ps.length || 1);
    return !ps.length ? staff : mean < (staff === 'treble' ? 57 : 63) ? 'bass' : 'treble';
  });
  return {
    ...base,
    level: { ...base.level, bars },
    staves: [staff],
    meter,
    unit,
    time: undefined,
    first: undefined,
    clefs: { [staff]: clefs },
    marks,
    phrase: id + staff + cells.length,
  } satisfies Page;
}

const only = (page: Page, keep: (m: Mark) => string[]): Page => {
  const marks = page.marks.flatMap((m): Mark[] => {
    if (!m.names.length) return [m];
    const names = keep(m);
    if (!names.length) return [];
    const all = m.fingers ?? m.hint;
    const struck = m.names.filter((n) => !m.tie && !m.tied?.includes(n));
    const fingers =
      all?.length === struck.length
        ? names.map((n) => all[struck.indexOf(n)] ?? '').join('')
        : '';
    const tied = m.tied?.filter((n) => names.includes(n));
    return [
      {
        ...m,
        names,
        tie: m.tie || (!!tied?.length && tied.length === names.length),
        tied: tied?.length && tied.length < names.length ? tied : undefined,
        fingers: fingers || undefined,
        hint: undefined,
        grace: undefined,
      },
    ];
  });
  // A voice that lost its partner is a voice alone.
  const paired = (m: Mark) =>
    marks.some(
      (o) => o.staff === m.staff && o.bar === m.bar && o.voice === -(m.voice ?? 0)
    );
  return {
    ...page,
    marks: marks.map((m) => (paired(m) ? m : { ...m, voice: undefined })),
  };
};

export function parse(recipe: Recipe) {
  const [what = '', name, how] = recipe.split('|').map((s) => s.trim());
  const [kind, hand, bars, speed] = what.split(/\s+/);
  if (!kind || !(kind in kinds) || !['right', 'left', 'both'].includes(hand!))
    throw new Error('Unknown exercise: ' + recipe);
  const all = barsIn(bars!);
  return {
    kind: kind as Kind,
    hand: hand as Hand,
    from: all[0]!,
    to: all.at(-1)!,
    bpm: speed ? Number(speed.slice(1)) : undefined,
    name: name || kinds[kind as Kind][0],
    how: how || kinds[kind as Kind][1],
  };
}

export function drillFor(
  piece: Pick<LessonPiece, 'id' | 'tempo'>,
  source: Recipe | Passage,
  score = engraved(piece.id)
): Drill {
  if (typeof source !== 'string') {
    const { name, how, timed = false, bpm, right, left } = source;
    const { key, signature } = pageOf(piece.id, 1, 1, '');
    const tonic = key.split(' ')[0]!.replace('♭', 'b').replace('♯', '#');
    const page = written({
      ...source,
      title: name,
      key: tonic + (key.endsWith('minor') ? 'm' : ''),
      chords: '',
    });
    return {
      name,
      how,
      timed,
      bpm,
      page: { ...page, key, signature },
      part: right && left ? 'both' : right ? 'treble' : 'bass',
    };
  }
  const { kind, hand, from, to, name, how, bpm } = parse(source);
  const { id, tempo } = piece;
  const part: Part = hand === 'both' ? 'both' : staffOf[hand];
  const staff = hand === 'left' ? 'bass' : 'treble';
  const { unit, first, meter, bars } = score;
  const page = () => pageOf(id, from, to, name, score);
  const done = (page: Page, timed: boolean, speed: number): Drill => ({
    name,
    how,
    page,
    part,
    timed,
    // Slower than this, no one can feel the next beat coming.
    bpm: bpm ?? Math.max(30, Math.round(speed)),
  });
  const last = Math.min(to + 1, first + bars - 1);
  const events = () => strikes(id, staff, from, to, score);
  /** What the last bar runs into, so no exercise stops short of its landing. */
  const landing = () =>
    last > to ? strikes(id, staff, last, last, score)[0] : undefined;

  if (kind === 'slow') return done(page(), false, tempo * 0.5);
  if (kind === 'loop') return done(page(), true, tempo * 0.55);
  if (kind === 'top' || kind === 'low' || kind === 'outer') {
    const pick = (m: Mark, high: boolean) => {
      const sorted = m.names.toSorted((a, b) => pitch(a) - pitch(b));
      if (m.voice) return m.voice === (high ? 1 : -1) ? [sorted.at(high ? -1 : 0)!] : [];
      return [sorted.at(high ? -1 : 0)!];
    };
    return done(
      only(page(), (m) =>
        pick(m, kind === 'outer' ? m.staff === 'treble' : kind === 'top')
      ),
      false,
      tempo * 0.6
    );
  }
  if (kind === 'beats') {
    const base = page();
    const kept = only(base, (m) =>
      m.tick % unit < 0.01 && !m.tie ? m.names.filter((n) => !m.tied?.includes(n)) : []
    );
    const marks = kept.staves.flatMap((s) =>
      Array.from({ length: base.level.bars * meter }, (_, i): Mark => {
        const bar = Math.floor(i / meter);
        const tick = (i % meter) * unit;
        const here = kept.marks.filter(
          (m) =>
            m.staff === s &&
            m.bar === bar &&
            Math.abs(m.tick - tick) < 0.01 &&
            m.names.length
        );
        const notes = [...new Set(here.flatMap((m) => m.names))].toSorted(
          (a, b) => pitch(a) - pitch(b)
        );
        const fingers = here.map((m) => m.fingers ?? '').join('');
        return {
          staff: s,
          bar,
          tick,
          length: unit,
          names: notes,
          tie: false,
          ...(here.length === 1 && fingers.length === notes.length ? { fingers } : {}),
        };
      })
    );
    return done({ ...base, marks }, true, tempo * 0.6);
  }
  if (kind === 'shapes') {
    const cells = shapes(events(), staff).map((notes) => ({ notes, length: 4 }));
    return done(lay(id, staff, from, 4, 4, cells), false, 60);
  }
  if (kind === 'bursts') {
    const all = [...events(), ...(landing() ? [landing()!] : [])];
    const cells: Cell[] = [];
    const beatOf = (e: Event) => Math.floor(e.at / unit + 0.001);
    for (const beat of new Set(events().map(beatOf))) {
      const group = all.filter((e) => beatOf(e) === beat && e.bar <= to);
      const next = all.find((e) => beatOf(e) > beat);
      if (group.length < 3 || !next) continue;
      const rest = group[0]!.at - beat * unit;
      if (rest > 0.01) cells.push({ notes: [], length: rest });
      for (const [i, e] of group.entries()) {
        const length = (group[i + 1]?.at ?? (beat + 1) * unit) - e.at;
        const odd = ![0.5, 1, 1.5, 2, 3, 4, 6].some((v) => Math.abs(v - length) < 0.01);
        cells.push({
          notes: e.notes,
          length,
          tuplet: odd
            ? { ...e.mark, value: Math.round(length * 1.5), tuplet: 3 }
            : undefined,
        });
      }
      cells.push({ notes: next.notes, length: unit * 2 });
    }
    return done(lay(id, staff, from, 3, unit, cells), true, Math.min(80, tempo * 0.75));
  }
  const pair = kind === 'long-short' ? [3, 1] : [1, 3];
  const all = [...events(), ...(landing() ? [landing()!] : [])];
  const cells = all.map((e, i) => ({
    notes: e.notes,
    length: i === all.length - 1 && i % 2 === 0 ? 4 : pair[i % 2]!,
  }));
  return done(lay(id, staff, from, 2, 4, cells), true, 60);
}
