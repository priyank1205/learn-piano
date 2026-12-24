import { Note } from 'tonal';
import type { Hard, LessonPiece, PieceId, Section, Spot } from '../plan.ts';
import { average, measure, middle, type BarFacts } from './measure.ts';
import type { Written } from './notate.ts';
import { weighKeys } from './raw.ts';
import { cut, type Cut } from './sections.ts';
import { spotsIn } from './spots.ts';

// A whole lesson made from nothing but the notes. It says only what it can
// see: where the music repeats, what the hands do and what is likely to go wrong.

type Texture =
  | 'runs'
  | 'runsRight'
  | 'runsLeft'
  | 'chords'
  | 'octavesLeft'
  | 'octavesRight'
  | 'rolling'
  | 'turns'
  | 'stride'
  | 'lines'
  | 'calm'
  | 'tune';
const titles: Record<Texture, [first: string, more: string]> = {
  runs: ['Both hands run', 'More for both hands'],
  runsRight: ['The right hand runs', 'More right hand runs'],
  runsLeft: ['The left hand runs', 'More left hand runs'],
  chords: ['In chords', 'More chords'],
  octavesLeft: ['Left hand octaves', 'More left hand octaves'],
  octavesRight: ['Right hand octaves', 'More right hand octaves'],
  rolling: ['Over a rolling left hand', 'The left hand rolls on'],
  turns: ['The hands take turns', 'More taking turns'],
  stride: ['Bass note, then chords', 'More bass and chords'],
  lines: ['Two lines at once', 'The two lines go on'],
  calm: ['Room to breathe', 'More room to breathe'],
  tune: ['', ''],
};

/** What the hands are doing, in one word for the title and a line for the map. */
function describe(facts: BarFacts[], usual: number): { kind: Texture; about: string } {
  const side = (hand: 'right' | 'left') => {
    const all = facts.map((f) => f[hand]);
    const hits = all.flatMap((h) => h.hits);
    const single =
      hits.filter((h) => h.keys.length === 1).length / Math.max(1, hits.length);
    const octaves =
      hits.filter((h) => h.keys.length > 1 && h.keys.at(-1)! - h.keys[0]! === 12).length /
      Math.max(1, hits.length);
    const pairs = hits.slice(1).map((h, i) => Math.abs(h.keys[0]! - hits[i]!.keys[0]!));
    return {
      hits,
      single,
      octaves,
      chords: hits.filter((h) => h.keys.length >= 3).length / Math.max(1, hits.length),
      rate: middle(all.map((h) => h.rate)),
      leaps: middle(all.map((h) => h.leap?.keys ?? 0)),
      steps: pairs.filter((d) => d <= 2).length / Math.max(1, pairs.length),
      empty: all.filter((h) => !h.hits.length).length / all.length,
      under: hits.filter((h) => h.held.length).length / Math.max(1, hits.length),
    };
  };
  const right = side('right');
  const left = side('left');
  const quick = (s: typeof right) => s.rate >= 4.5 && s.single > 0.7;
  const count = (s: typeof right) => {
    if (!s.hits.length) return 'rests';
    if (s.octaves > 0.4) return 'plays octaves';
    if (s.chords > 0.45) return 'plays chords';
    if (s.under > 0.4) return 'holds two lines';
    if (quick(s)) return s.steps > 0.6 ? 'runs in steps' : 'runs in broken chords';
    if (s.single > 0.8)
      return s.steps > 0.55 ? 'plays a stepwise line' : 'plays one note at a time';
    return 'mixes single notes and pairs';
  };
  const a = count(right);
  const b = count(left);
  const about =
    a === b
      ? 'Both hands ' +
        a.replace(/^(\w+?)s\b/, (_, w: string) => (w === 'mixe' ? 'mix' : w)) +
        '.'
      : 'The right hand ' + a + ', the left ' + b + '.';
  const kind: Texture =
    average(facts.map((f) => f.hard)) < usual * 0.55
      ? 'calm'
      : quick(right) && quick(left)
        ? 'runs'
        : right.empty > 0.25 && left.empty > 0.25
          ? 'turns'
          : left.octaves > 0.4
            ? 'octavesLeft'
            : right.octaves > 0.4
              ? 'octavesRight'
              : quick(right)
                ? 'runsRight'
                : quick(left)
                  ? left.steps > 0.5
                    ? 'runsLeft'
                    : 'rolling'
                  : left.leaps >= 10 && left.single > 0.25 && left.single < 0.75
                    ? 'stride'
                    : right.chords > 0.4 && left.chords > 0.25
                      ? 'chords'
                      : left.single > 0.85 && left.steps < 0.45 && left.rate > 2
                        ? 'rolling'
                        : right.single > 0.75 && left.single > 0.75
                          ? 'lines'
                          : 'tune';
  return { kind, about };
}

const pretty = (name: string) => name.replace(/b/g, '♭').replace(/#/g, '♯');
const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const many = (n: number, one: string, more = one + 's') =>
  (words[n] ?? n) + ' ' + (n === 1 ? one : more);
const barsText = (bars: number[]) => {
  const runs: [number, number][] = [];
  for (const b of bars) {
    const last = runs.at(-1);
    if (last && last[1] === b - 1) last[1] = b;
    else runs.push([b, b]);
  }
  const text = runs.map(([a, b]) => (a === b ? '' + a : a + ' to ' + b));
  return (
    (bars.length === 1 ? 'bar ' : 'bars ') +
    (text.length > 1 ? text.slice(0, -1).join(', ') + ' and ' + text.at(-1) : text[0])
  );
};
const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** The one thing worth seeing before you play. */
function look(facts: BarFacts[], score: Written): string {
  const n = facts.length;
  const at = facts[0]!.bar;
  // Phrases that start alike.
  for (const half of [8, 4, 2])
    if (n >= half * 2) {
      const same = Array.from({ length: half }, (_, i) => i).filter(
        (i) => facts[i]!.print === facts[i + half]!.print
      );
      let start = 0;
      while (same[start] === start) start++;
      if (start >= Math.max(1, half / 4) && start < half)
        return (
          'Bar ' +
          (at + half) +
          ' sets off just like bar ' +
          at +
          '. ' +
          capital(barsText([at + half + start])) +
          ' is where they part.'
        );
    }
  const left = facts.map((f) =>
    JSON.stringify(
      f.left.hits.map((h) => [
        Math.round((h.at % (score.meter * score.unit)) * 50),
        h.keys.length,
      ])
    )
  );
  const usual = left.toSorted(
    (a, b) => left.filter((x) => x === b).length - left.filter((x) => x === a).length
  )[0]!;
  const share = left.filter((x) => x === usual).length;
  const steady = facts.find((_, i) => left[i] === usual)!.left.hits.length;
  if (share >= n * 0.7 && n > 2 && steady >= 2)
    return (
      'The left hand keeps one rhythm in ' +
      share +
      ' of these ' +
      n +
      ' bars. Get it running on its own first, so the right hand has something to lean on.'
    );
  const tops = facts.flatMap((f) =>
    f.right.hits.map((h) => ({ bar: f.bar, key: h.keys.at(-1)! }))
  );
  const peak = tops.reduce(
    (a, b) => (b.key > a.key ? b : a),
    tops[0] ?? { bar: at, key: 0 }
  );
  if (peak.key) {
    const name = score.marks[peak.bar - score.first]!.flatMap((m) => m.names).find(
      (x) => Note.midi(x) === peak.key
    );
    return (
      'The highest note is ' +
      pretty(Note.pitchClass(name ?? Note.fromMidi(peak.key))) +
      ', in bar ' +
      peak.bar +
      '. Aim the phrase at it.'
    );
  }
  return 'The left hand has this to itself.';
}
const capital = (text: string) => text[0]!.toUpperCase() + text.slice(1);

/** Speed a careful learner can hope for: about eight notes a second at most. */
export function sensibleTempo(score: Written, tempo: number) {
  const rates = measure(score, tempo).flatMap((f) => [f.right.rate, f.left.rate]);
  const top = middle(
    rates.filter((r) => r > 0),
    0.93
  );
  return Math.round(top > 8 ? (tempo * 8) / top : tempo);
}

const sameKey = (a: readonly unknown[], b: readonly unknown[]) =>
  a[1] === b[1] && a[2] === b[2];
/** Where the music has moved to, when it is plain enough to say. */
function around(facts: BarFacts[], score: Written, bar: number) {
  const notes = facts.flatMap((f) =>
    [...f.right.hits, ...f.left.hits].flatMap((h) =>
      h.keys.map((pitch) => ({ at: h.at, length: h.end - h.at, pitch }))
    )
  );
  const [a, b] = weighKeys(notes);
  const home = score.keys.findLast((k) => k[0] <= bar) ?? score.keys[0]!;
  if (!a || a.score < 0.82 || a.score - b!.score < 0.07) return undefined;
  if (Note.chroma(a.tonic) === Note.chroma(home[1])) return undefined;
  return 'Around ' + pretty(a.tonic) + ' ' + a.mode;
}

export function teach(
  score: Written,
  about: { id: PieceId; tempo: number }
): LessonPiece {
  const tempo = sensibleTempo(score, about.tempo);
  const facts = measure(score, tempo).filter((f) => f.bar > 0);
  const usual = middle(facts.map((f) => f.hard));
  const cuts = cut(score, facts, tempo);
  const inside = (c: { from: number; to: number }) => facts.slice(c.from - 1, c.to);
  const weigh = (c: { from: number; to: number }) => {
    const all = inside(c).map((f) => f.hard);
    return average(all) * 0.5 + middle(all, 0.85) * 0.5;
  };
  const weights = cuts.filter((c) => !c.same).map(weigh);
  const centre = middle(weights);
  const used = new Set<string>();
  const kinds = cuts.map((c) => describe(inside(c), usual).kind);
  const common = kinds.reduce((a, b) =>
    kinds.filter((k) => k === b).length > kinds.filter((k) => k === a).length ? b : a
  );
  let before = '';
  const sections: Section[] = [];
  const made = new Map<Cut, Section>();
  const add = (c: Cut, s: Section) => {
    sections.push(s);
    made.set(c, s);
  };
  for (const [i, c] of cuts.entries()) {
    const here = inside(c);
    const w = weigh(c);
    const source = c.same && made.get(c.same);
    const { kind, about: line } = describe(here, usual);
    const key = score.keys.find((k) => k[0] >= c.from && k[0] <= c.to && k[0] > 1);
    const last = i === cuts.length - 1;
    let title: string;
    if (source)
      title = c.through
        ? 'Bars ' + c.same!.from + ' to ' + c.through.to + ' again'
        : source.title + (c.changed.length ? ', changed' : ' again');
    else if (!i) title = 'The opening';
    else if (last) title = 'The ending';
    else if (key) {
      const back = score.keys
        .slice(0, score.keys.indexOf(key))
        .some((k) => sameKey(k, key));
      title = (back ? 'Back in ' : 'Into ') + pretty(key[1]) + ' ' + key[2];
    } else {
      const local = around(here, score, c.from);
      const part = 'Part ' + (i + 1);
      if (kind !== 'tune' && kind !== common && !used.has(kind)) title = titles[kind][0];
      else if (local && !used.has(local)) title = local;
      else if (kind === 'tune' || used.has(kind + 2)) title = part;
      else title = titles[kind][used.has(kind) ? 1 : 0];
      if (title === titles[kind][1]) used.add(kind + 2);
      used.add(title === local ? local : title === part ? part : kind);
    }
    const times = sections.filter((s) => s.title.replace(/ · \d+$/, '') === title).length;
    if (times) title += ' · ' + (times + 1);
    const base = { id: slug(title), title, from: c.from, to: c.to };
    if (source && !c.changed.length) {
      add(c, {
        ...base,
        hard: 1,
        about: c.through
          ? 'Every note as before.'
          : 'Every note as in “' + source.title + '”.',
        same: source.id,
        spots: [],
      });
      continue;
    }
    if (source) {
      const odd = here.filter((f) => c.changed.includes(f.bar));
      add(c, {
        ...base,
        hard: 1,
        about:
          'You know this. Only ' +
          barsText(c.changed) +
          ' ' +
          (c.changed.length > 1 ? 'are' : 'is') +
          ' new.',
        look:
          'Play it from “' +
          source.title +
          '” and watch for ' +
          barsText(c.changed) +
          '. Endings that change are where memory slips.',
        spots: fresh(odd, score),
      });
      continue;
    }
    const hard: Hard = w > centre * 1.1 ? 3 : w < centre * 0.85 ? 1 : 2;
    const spots = spotsIn(here, score, hard);
    add(c, {
      ...base,
      hard,
      // The same sentence twice in a row says nothing the second time.
      about:
        line === before && spots[0]
          ? 'Written like the section before. The spot to watch is “' +
            spots[0].title +
            '”.'
          : line,
      look: look(here, score),
      spots,
    });
    before = line;
  }
  const own = sections.filter((s) => !s.same);
  const first = own.reduce((a, b) => (weigh(b) > weigh(a) ? b : a));
  const total = facts.length;
  const distinct = new Set(facts.map((f) => f.print)).size;
  const [, tonic, mode] = score.keys[0]!;
  return {
    auto: true,
    id: about.id,
    tempo,
    intro:
      capital(many(total, 'bar')) +
      ' in ' +
      pretty(tonic) +
      ' ' +
      mode +
      (distinct < total * 0.8
        ? ', and only ' + (words[distinct] ?? distinct) + ' of them are different'
        : '') +
      '. It falls into ' +
      many(own.length, 'section') +
      ' to learn' +
      (own.length < sections.length
        ? ' and ' +
          many(
            sections.length - own.length,
            'more you’ll know by then',
            'more you’ll know by then'
          )
        : '') +
      '.',
    order:
      own.length > 1
        ? '“' +
          first.title +
          '” is the hardest part, so start it early, even a little each day. The speed you can play it is the speed of the whole piece.'
        : 'It is short enough to learn whole. Do the hard spots first.',
    keyboard:
      'The app made this lesson from the notes alone. It can’t tell you where the music wants a pedal or a lighter touch, so listen to a recording too.',
    sections,
  };
}
/** The bars that changed, as a spot of their own. */
function fresh(odd: BarFacts[], score: Written): Spot[] {
  const from = odd[0]!.bar;
  const to = Math.min(odd.at(-1)!.bar, from + 3);
  const range = from === to ? '' + from : from + '-' + to;
  const found = spotsIn(odd, score, 1).slice(0, 1);
  return [
    {
      id: 'what-is-new',
      title: 'What’s new',
      bars: odd.map((f) => f.bar),
      why: 'Your hands will want to play what they played last time. Learn the new bars slowly, then run into them from the bar before.',
      drills: [
        'slow both ' + (from === to ? Math.max(1, from - 1) + '-' + to : range),
        'loop both ' +
          Math.max(1, from - 1) +
          '-' +
          to +
          ' | Run into it | Start in the music you know and keep going through the change.',
      ],
    },
    ...found,
  ];
}
