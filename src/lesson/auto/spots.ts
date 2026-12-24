import { Note } from 'tonal';
import { spot, type Hard, type Spot } from '../plan.ts';
import type { Hit, Written } from './notate.ts';
import { hands, type BarFacts, type Hand, type HandBar } from './measure.ts';

// Where people will get stuck, worked out from the notes: what makes a bar
// hard, said in terms of what is actually on the page, and the exercises for it.

type Kind =
  | 'run'
  | 'leap'
  | 'chords'
  | 'cross'
  | 'hold'
  | 'again'
  | 'weave'
  | 'altered'
  | 'small'
  | 'wide';
interface Found {
  kind: Kind;
  hand?: Hand;
  value: number;
  /** Every bar that has it, and the ones to practise. */
  bars: number[];
  from: number;
  to: number;
  peak: BarFacts;
}

const capital = (text: string) => text[0]!.toUpperCase() + text.slice(1);
const pretty = (name: string) =>
  Note.pitchClass(name).replaceAll('b', '♭').replaceAll('##', 'x').replaceAll('#', '♯');
const article = (word: string) => (/^[AEF]/.test(word) ? 'an ' : 'a ') + word;

/** How much of each problem a bar has. One is worth stopping for. */
const measures: Record<Kind, (hand: HandBar, bar: BarFacts) => number> = {
  run: (h) =>
    h.hits.length >= 4 && h.rate > 2.5 && h.chords <= h.hits.length / 3
      ? h.rate / 7.5 + Math.min(3, h.turns.length) * 0.12
      : 0,
  leap: (h) => (h.leap?.weight ?? 0) / 1.8,
  chords: (h) => (h.chords >= 2 ? h.chordRate / 1.3 : 0),
  cross: (_, b) => (b.cross ? 1.5 : 0),
  hold: (h) => (h.under >= 3 ? 0.55 + (h.under / h.hits.length) * 0.5 : 0),
  again: (h) => (h.again >= 3 ? 0.4 + h.again / 10 : 0),
  weave: (_, b) => (b.weave > 1 ? b.weave / 3.5 : 0),
  altered: (_, b) => new Set(b.altered.map(Note.pitchClass)).size / 4.5,
  small: (_, b) => (b.small ? 0.45 + b.small / 8 : 0),
  wide: (h) => (h.reach > 12 ? 0.6 + (h.reach - 12) / 5 : 0),
};
const shared: Kind[] = ['cross', 'weave', 'altered', 'small'];

function find(facts: BarFacts[]): Found[] {
  const out: Found[] = [];
  for (const kind of Object.keys(measures) as Kind[])
    for (const hand of shared.includes(kind) ? [undefined] : hands) {
      const values = facts.map((f) => measures[kind](f[hand ?? 'right'], f));
      const top = Math.max(...values);
      if (top < 0.3) continue;
      const has = values.map((v) => v >= Math.max(0.3, top * 0.72));
      const at = values.indexOf(top);
      let a = at;
      let b = at;
      const limit = kind === 'run' || kind === 'small' ? 2 : 4;
      while (b - a + 1 < limit && (has[b + 1] || has[a - 1])) {
        if (has[b + 1]) b++;
        else a--;
      }
      // One bar is too short to practise on its own.
      if (a === b && kind !== 'run') {
        if (b + 1 < facts.length) b++;
        else if (a) a--;
      }
      const bars = facts.filter((_, i) => has[i]).map((f) => f.bar);
      out.push({
        kind,
        ...(hand ? { hand } : {}),
        // Something that fills a section matters more than one odd bar.
        value: top * (0.85 + 0.3 * Math.min(1, bars.length / Math.min(8, facts.length))),
        bars,
        from: facts[a]!.bar,
        to: facts[b]!.bar,
        peak: facts[at]!,
      });
    }
  return out.sort((a, b) => b.value - a.value);
}

/** Bars 3, 4, 5, 9 as '3-5, 9'. */
const barList = (bars: number[]) => {
  const runs: [number, number][] = [];
  for (const b of bars) {
    const last = runs.at(-1);
    if (last && last[1] === b - 1) last[1] = b;
    else runs.push([b, b]);
  }
  return runs.map(([a, b]) => (a === b ? '' + a : a + '-' + b)).join(', ');
};
const distance = (keys: number) =>
  keys < 9
    ? keys + ' keys'
    : keys < 12
      ? 'almost an octave'
      : keys === 12
        ? 'an octave'
        : keys < 18
          ? 'more than an octave'
          : keys < 27
            ? 'about two octaves'
            : 'more than two octaves';
const within = (beats: number) =>
  beats < 0.3
    ? 'a quarter of a beat'
    : beats < 0.4
      ? 'a third of a beat'
      : beats < 0.6
        ? 'half a beat'
        : beats < 1.3
          ? 'one beat'
          : 'about ' + Math.round(beats) + ' beats';

/** The words and exercises for each kind of trouble. */
function write(f: Found, score: Written): Spot {
  const { from, to, peak, hand = 'right' } = f;
  const { unit, meter } = score;
  const h = peak[hand];
  const start = (peak.bar - 1) * meter * unit;
  const nameOf = (hit: Hit, i = 0) => {
    const bar = Math.floor(hit.at / (meter * unit) + 0.001) + 1;
    const key = hit.keys.at(i)!;
    const names = (score.marks[bar - score.first] ?? []).flatMap((m) => m.names);
    return pretty(names.find((n) => Note.midi(n) === key) ?? Note.fromMidi(key));
  };
  const range = (a: number, b: number) => (a === b ? '' + a : a + '-' + b);
  const here = range(from, to);
  const bars = barList(f.bars);
  const near = range(peak.bar, Math.min(peak.bar + 1, Math.max(to, peak.bar)));
  const inBar = 'In bar ' + peak.bar + ' ';
  /** Beats with enough notes in them to practise as a burst. */
  const bursts = (hits: Hit[]) =>
    Array.from({ length: meter }, (_, b) =>
      hits.filter((x) => Math.floor((x.at - start) / unit + 0.001) === b)
    ).some((g) => g.length >= 3);

  switch (f.kind) {
    case 'run': {
      const perBeat = Math.max(
        ...Array.from(
          { length: meter },
          (_, b) =>
            h.hits.filter((x) => Math.floor((x.at - start) / unit + 0.001) === b).length
        )
      );
      const turn = h.turns[0];
      const thumb = turn?.fingers[0] === 1;
      const how = perBeat >= 3 ? perBeat + ' notes to a beat' : 'one note after another';
      return spot(
        capital(hand) + ' hand runs',
        bars,
        inBar +
          'the ' +
          hand +
          ' hand plays ' +
          how +
          '. ' +
          (turn
            ? 'It is most likely to bump at ' +
              nameOf(turn) +
              ', where ' +
              (thumb ? 'the thumb passes under' : 'a finger crosses over the thumb') +
              '. The odd rhythms below move the weak spot around until it is gone.'
            : 'No single note is hard. Keeping them all the same length is. Listen for the ones that hurry.'),
        ...(bursts(h.hits)
          ? ['bursts ' + hand + ' ' + here]
          : ['slow ' + hand + ' ' + here]),
        'long-short ' + hand + ' ' + here,
        'loop ' + hand + ' ' + here
      );
    }
    case 'leap': {
      const { from: a, to: b, keys } = h.leap!;
      const up = b.seat > a.seat;
      const reach = hand === 'right' ? (up ? 0 : -1) : up ? 0 : -1;
      return spot(
        'The ' + hand + ' hand jump',
        bars,
        inBar +
          'the ' +
          hand +
          ' hand moves ' +
          distance(keys) +
          (up ? ' up, to ' : ' down, to ') +
          nameOf(b, reach) +
          ', in ' +
          within((b.at - a.at) / unit) +
          '. Look at the key you are going to, not the one you are leaving. Your hand follows your eyes.',
        'shapes ' +
          hand +
          ' ' +
          here +
          ' | Only the landings | Press each hand position as a chord, then move at once and wait above the next one.',
        'loop ' + hand + ' ' + here
      );
    }
    case 'chords': {
      const wide = Math.max(...h.hits.map((x) => x.keys.length));
      return spot(
        'Chord changes, ' + hand + ' hand',
        bars,
        inBar +
          'the ' +
          hand +
          ' hand changes between chords of ' +
          (wide > 3 ? 'up to ' + ['four', 'five', 'six'][wide - 4] : 'three') +
          ' notes. Move all the fingers together, in the air. Look for a finger that can stay on its key.',
        'shapes ' + hand + ' ' + here,
        'loop ' + hand + ' ' + here
      );
    }
    case 'cross': {
      const [r, l] = peak.cross!;
      const words = [
        '',
        'one',
        'two',
        'three',
        'four',
        'five',
        'six',
        'seven',
        'eight',
        'nine',
      ];
      const common = [r, l].sort().join('') === '23';
      return spot(
        capital(words[r]!) + ' against ' + words[l]!,
        bars,
        'The right hand fits ' +
          words[r] +
          ' notes into a beat while the left plays ' +
          words[l] +
          '. ' +
          (common
            ? 'Say “not dif-fi-cult” as you play: both hands on “not”, then they take turns.'
            : 'Don’t work out every note. Make both hands meet exactly on the beat and let the rest flow between.'),
        'beats both ' + near,
        'loop right ' + near,
        'loop left ' + near,
        'loop both ' + near
      );
    }
    case 'hold': {
      const held = h.hits.find((x) => x.held.length)!;
      const before = h.hits.findLast(
        (x) => x.at < held.at && x.keys.includes(held.held[0]!)
      );
      return spot(
        'Hold one, play another',
        bars,
        inBar +
          (before
            ? 'the ' +
              hand +
              ' hand holds ' +
              nameOf(before, before.keys.indexOf(held.held[0]!)) +
              ' down'
            : 'the ' + hand + ' hand holds one key down') +
          ' while its other fingers keep moving. Most people let go without noticing. Learn each line alone first.',
        'top ' +
          hand +
          ' ' +
          here +
          ' | The upper line | Only the higher notes, with the same fingers you will use later.',
        'low ' + hand + ' ' + here,
        'slow ' +
          hand +
          ' ' +
          here +
          ' | Both lines | Listen for the held note. It should still be there when the next one starts.'
      );
    }
    case 'again':
      return spot(
        'The same key, quickly',
        bars,
        inBar +
          'the ' +
          hand +
          ' hand strikes the same key again and again. Let the key come only halfway up, and stay close to it. A stiff wrist makes it stumble.',
        'slow ' + hand + ' ' + here,
        'loop ' + hand + ' ' + here
      );
    case 'weave':
      return spot(
        'Fitting the hands together',
        bars,
        inBar +
          'the hands fill each other’s gaps instead of playing together. Find the places where they do meet and use them as anchors.',
        'beats both ' +
          here +
          ' | Where they meet | Play only what lands on a beat, with both hands.',
        'loop both ' + here
      );
    case 'altered': {
      const all = [...new Set(peak.altered.map(pretty))];
      return spot(
        'Notes from outside the key',
        bars,
        'Bar ' +
          peak.bar +
          ' has ' +
          (all.length > 1
            ? all.slice(0, -1).join(', ') + ' and ' + all.at(-1)
            : article(all[0]!)) +
          ', which the key signature doesn’t warn you about. Say them out loud before you play.',
        'slow both ' + here,
        'loop both ' + here
      );
    }
    case 'small':
      return spot(
        'The small notes',
        bars,
        'Learn it without the small notes first, until the beat is steady. Then add them lightly, and let them borrow their time from the note beside them.',
        'slow both ' + here,
        'loop both ' + here
      );
    case 'wide': {
      const chord = h.hits.reduce((a, b) =>
        b.keys.at(-1)! - b.keys[0]! > a.keys.at(-1)! - a.keys[0]! ? b : a
      );
      return spot(
        'A chord too wide to grab',
        bars,
        inBar +
          'the ' +
          hand +
          ' hand has a chord from ' +
          nameOf(chord) +
          ' up to ' +
          nameOf(chord, -1) +
          '. If you can’t reach it, roll it quickly from the bottom. The top note lands on the beat.',
        'slow ' + hand + ' ' + here,
        'loop ' + hand + ' ' + here
      );
    }
  }
}

/** Whether an exercise has enough in it to be worth playing. */
const enough = (facts: BarFacts[]) => (recipe: Spot['drills'][number]) => {
  if (typeof recipe !== 'string') return true;
  const [kind, hand, bars] = recipe.split(' ');
  const [from, to = from] = bars!.split('-').map(Number);
  const here = facts.filter((f) => f.bar >= from! && f.bar <= to!);
  const count = (h: Hand) => here.reduce((n, f) => n + f[h].hits.length, 0);
  const hits =
    hand === 'both' ? Math.max(count('right'), count('left')) : count(hand as Hand);
  if (kind === 'shapes') {
    const seats = here.flatMap((f) => f[hand as Hand].hits.map((h) => h.seat));
    return hits >= 3 && Math.max(...seats) - Math.min(...seats) > 4;
  }
  return hits >= 3;
};

/** The worst one to three problems in a section, no two of them alike. */
export function spotsIn(facts: BarFacts[], score: Written, hard: Hard): Spot[] {
  const found = find(facts);
  const best = found[0]?.value ?? 0;
  const chosen: Found[] = [];
  const spots: Spot[] = [];
  for (const f of found) {
    if (spots.length >= Math.max(2, hard)) break;
    if (spots.length && f.value < Math.max(0.5, best * 0.5)) break;
    // Two names for one difficulty help no one.
    const twin = chosen.some(
      (c) => (c.hand ?? f.hand) === f.hand && c.from === f.from && c.to === f.to
    );
    if (twin && f.value < best * 0.85) continue;
    const made = write(f, score);
    const drills = made.drills.filter(enough(facts));
    if (!drills.length || spots.some((s) => s.id === made.id)) continue;
    chosen.push(f);
    spots.push({ ...made, drills });
  }
  if (spots.length || !facts.length) return spots;
  // Nothing stands out, so start with the fullest bars.
  const busy = facts.reduce((a, b) => (b.hard > a.hard ? b : a));
  const at = facts.indexOf(busy);
  const from = facts[Math.max(0, Math.min(at, facts.length - 2))]!.bar;
  const to = facts[Math.min(facts.length - 1, Math.max(at, 1))]!.bar;
  const bars = from === to ? '' + from : from + '-' + to;
  return [
    spot(
      'The fullest bars',
      bars,
      'Nothing here is hard by itself. These bars have the most going on, so settle them first and the rest will feel easy.',
      'slow both ' + bars,
      'loop both ' + bars
    ),
  ];
}
