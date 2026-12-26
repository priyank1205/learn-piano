import type { KeyInput } from '../first/Instrument.tsx';
import type { NormalizedEvent } from '../midi.ts';
import { pitchClassOf } from '../theory.ts';
import type { Take } from './path.ts';
import type { Hit, Score } from './score.ts';

// Keep timestamps on the performance clock for the raw log. Musical time
// excludes count-ins and the part of a bar discarded by pause.
export class Capture {
  private inputs: (KeyInput & { beat: number })[] = [];
  started = 0;
  push(input: KeyInput, beat: number, end: number) {
    if (beat < 0 || beat >= end || input.pitch < 21 || input.pitch > 108) return;
    this.inputs.push({ ...input, beat });
  }
  rewind(beat: number) {
    this.inputs = this.inputs.filter((i) => i.beat < beat);
    // Do not let keys held at pause ring through the next count-in.
    const held = new Set<number>();
    for (const i of this.inputs)
      if (i.down) held.add(i.pitch);
      else held.delete(i.pitch);
    for (const pitch of held) this.inputs.push({ down: false, pitch, beat, ts: 0 });
  }
  finish(beats: number) {
    const notes: Hit[] = [];
    const active = new Map<number, Hit>();
    const events: NormalizedEvent[] = [];
    for (const { pitch, down, beat, event } of this.inputs) {
      if (event) events.push(event);
      const last = active.get(pitch);
      if (last) last.length = Math.min(last.length, Math.max(0.06, beat - last.beat));
      active.delete(pitch);
      if (down) {
        const n = { pitch, beat, length: beats - beat };
        notes.push(n);
        active.set(pitch, n);
      }
    }
    return { notes, events, started: this.started };
  }
}
export type Recording = ReturnType<Capture['finish']>;
export function observe(take: Take, score: Score, previous: Take[], split: number) {
  const { bars, meter } = score;
  const {
    setup: { id, key },
    notes,
  } = take;
  const players = notes.filter((n) => !bars[Math.floor(n.beat / meter)]!.listen);
  const phrases = new Set(players.map((n) => Math.floor(n.beat / meter)));
  const pitches = new Set(players.map((n) => n.pitch));
  const attack = players.filter((n, i) => !i || n.beat - players[i - 1]!.beat > 0.1);
  const first = players[0];
  let end = 0,
    space = 0;
  for (const n of players) {
    if (end) space = Math.max(space, n.beat - end);
    end = Math.max(end, n.beat + n.length);
  }
  const previousKey = previous.find(
    (t) => t.ts < take.ts && t.setup.key !== key && t.notes.length >= 2
  );
  const sameKey = (x: number, y: number) => pitchClassOf(x) === pitchClassOf(y);
  const inChord = (n: Hit) =>
    bars[Math.floor(n.beat / meter)]!.tones.some((t) => sameKey(t, n.pitch));
  const between = attack.filter((n) => n.beat % 1 > 0.31 && n.beat % 1 < 0.82);
  const span = (count: number) =>
    new Set(players.map((n) => Math.floor((n.beat * count) / score.beats))).size;
  const neighbours = players.filter(
    (n, i) => i > 0 && n.pitch - players[i - 1]!.pitch === 1 && inChord(n)
  );
  const low = players.filter((n) => n.pitch < split).length;
  let suggestion: string | undefined;
  if (!first)
    suggestion = 'I heard you in the call. Try playing when the label changes to Answer.';
  else if (id === 'spark' && attack.length < 3)
    suggestion = 'Try three taps. Leave a pause before the last one.';
  else if ((id === 'pair' || id === 'steps') && pitches.size < 2)
    suggestion = 'Try moving to another light before you come back.';
  else if (id === 'spark' && space < 0.25)
    suggestion = 'Let go for one whole beat before the last tap.';
  else if (id === 'breath' && span(2) < 2)
    suggestion = 'Come back in bar three after your silent bar.';
  else if (id === 'motive' && attack.length < 6)
    suggestion = 'Repeat your three taps once more.';
  else if (
    id === 'mirror' &&
    (!players.some((n, i) => i && n.pitch > players[i - 1]!.pitch) ||
      !players.some((n, i) => i && n.pitch < players[i - 1]!.pitch))
  )
    suggestion = 'Try a climb and a descent in the same take.';
  else if (id === 'move' && attack.length < 2)
    suggestion = 'Give your tune at least two notes before changing key.';
  else if (id === 'move' && !previousKey)
    suggestion = 'Now try the same hook in another key.';
  else if ((id === 'land' || id === 'guide' || id === 'thread') && phrases.size < 2)
    suggestion = 'Try a note on the next chord as well. Listen for the change.';
  else if ((id === 'offbeat' || id === 'swing') && !between.length)
    suggestion = 'Count one AND two. Try tapping on the AND.';
  else if (
    (id === 'bass' || id === 'shell') &&
    (!players.some((n) => n.pitch < 60) || !players.some((n) => n.pitch >= 60))
  )
    suggestion = 'Try one low sound below middle C and one high answer.';
  else if ((id === 'bridge' || id === 'solo') && span(4) < 4)
    suggestion = 'Try playing a fragment in each of the four sections.';
  else if (id === 'chorus' && span(3) < 3)
    suggestion = 'Try one phrase in each four-bar group.';
  else if ((id === 'trade' || id === 'develop' || id === 'arc') && span(2) < 2)
    suggestion = 'Give the second half a reply to the first.';
  else if (id !== 'jam' && id !== 'land' && attack.length < 2)
    suggestion = 'Give that first note a reply. Even one more tap can work.';
  let fact =
    players.length + ' notes across ' + phrases.size + ' of ' + bars.length + ' bars.';
  if (bars.some((b) => b.listen)) {
    const turns = bars.filter((b) => !b.listen).length;
    fact = 'You played in ' + phrases.size + ' of ' + turns + ' answer bars.';
  } else if (id === 'offbeat' || id === 'swing') {
    fact = between.length + ' of ' + attack.length + ' note starts fell between beats.';
  } else if (id === 'approach') {
    fact =
      'You stepped up a half step into a chord tone ' +
      neighbours.length +
      (neighbours.length === 1 ? ' time.' : ' times.');
  } else if (id === 'motive' || id === 'ending' || id === 'develop') {
    const start = attack.slice(0, 3);
    const echoes = attack
      .slice(3)
      .filter((_, i) => start.every((n, j) => attack[i + j + 3]?.pitch === n.pitch));
    fact = echoes.length
      ? 'Your opening three pitches returned ' +
        echoes.length +
        (echoes.length === 1 ? ' time.' : ' times.')
      : 'Try singing your opening notes. Can you hear them change?';
  } else if (id === 'three') {
    const responses = attack.filter((n) => Math.round(n.beat) % 3 !== 0).length;
    fact =
      responses + ' of ' + attack.length + ' notes started closest to beat two or three.';
  } else if (id === 'dorian' || id === 'blue') {
    const target = bars[0]!.melody[id === 'dorian' ? 5 : 3]!;
    const uses = players.filter((n) => sameKey(n.pitch, target)).length;
    fact =
      'You touched the ' +
      (id === 'dorian' ? 'bright sixth' : 'blue note') +
      ' ' +
      uses +
      (uses === 1 ? ' time.' : ' times.');
  } else if (['land', 'thread', 'cadence', 'guide'].includes(id)) {
    const landed = players.filter(inChord).length;
    fact = landed + ' of ' + players.length + ' notes belonged to the chord underneath.';
  } else if (id === 'bass' || id === 'shell' || id === 'solo') {
    fact =
      low +
      ' notes below your keyboard split and ' +
      (players.length - low) +
      ' above or on it.';
  } else if (id === 'arc' || id === 'bridge' || id === 'chorus') {
    const peak = players.reduce((a, b) => (a.pitch >= b.pitch ? a : b));
    fact =
      'Your melody first reached its highest note in bar ' +
      (Math.floor(peak.beat / meter) + 1) +
      '.';
  } else if (id === 'move' && previousKey)
    fact =
      'You’ve played in ' +
      previousKey.setup.key +
      ' and ' +
      key +
      '. Compare the two takes.';
  else if (id === 'spark' || id === 'breath')
    fact =
      space > 0
        ? 'Your longest pause between notes lasted ' +
          Math.round(space * 10) / 10 +
          ' beats.'
        : 'Your notes ran together. Try lifting your finger for a beat.';
  else if (
    attack.length > 2 &&
    ['motive', 'mirror', 'ending', 'pentatonic', 'pair', 'steps'].includes(id)
  ) {
    const dirs = attack.slice(1).map((n, i) => Math.sign(n.pitch - attack[i]!.pitch));
    fact =
      'Your line rose ' +
      dirs.filter((d) => d > 0).length +
      ' times, fell ' +
      dirs.filter((d) => d < 0).length +
      ' times and repeated ' +
      dirs.filter((d) => !d).length +
      ' notes.';
  }
  return { fact, suggestion, previousKey };
}
