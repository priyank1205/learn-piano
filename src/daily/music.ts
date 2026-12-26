import {
  triadPitches,
  noteNameOf,
  type Inversion,
  type TriadQuality,
} from '../theory.ts';
import type { Block } from '../first/profile.ts';
import type { ClipNote } from '../audio/index.ts';
import type { KeyInput } from '../first/Instrument.tsx';
import { diffNotes, isClean } from '../grade/match.ts';

export const stages = [
  'Warm-up',
  'Review',
  'Learn the phrase',
  'Play along',
  'Play again',
  'Recap',
] as const;
export type Minutes = 3 | 10;
export const seconds: Record<Minutes, number[]> = {
  10: [60, 120, 180, 120, 90, 30],
  3: [20, 30, 50, 35, 30, 15],
};

export type Focus = Block['skill'];
export interface Cue {
  label: string;
  keys: number[];
  bass: number[];
}
export interface Phrase {
  title: string;
  cues: Cue[];
  tip: string;
  next: string;
}

function shape(
  root: string,
  quality: TriadQuality = 'maj',
  inversion: Inversion = 0
): Cue {
  const keys = triadPitches(root, quality, inversion, 60);
  const label =
    root +
    (quality === 'min' ? 'm' : '') +
    (inversion ? '/' + noteNameOf(keys[0]!).slice(0, -1) : '');
  const bass = triadPitches(root, quality, 0, 36);
  return { label, keys, bass };
}
const C = shape('C'),
  Am = shape('A', 'min', 1),
  F = shape('F', 'maj', 2),
  G = shape('G');
const E = shape('C', 'maj', 1);
export function melody(keys: number[], bass: Cue[] = [C, G, Am, F]): Cue[] {
  return keys.map((pitch, i) => ({
    keys: [pitch],
    label: noteNameOf(pitch),
    bass: bass[i % bass.length]!.bass,
  }));
}
export const warm: Phrase = {
  title: 'Settle into the keys',
  cues: melody([60, 62, 64, 60]),
  tip: 'Start on middle C. Play the marked notes at your own pace.',
  next: 'Play the same notes with a steady pulse.',
};
export const music: Record<Focus, Phrase> = {
  keys: {
    title: 'Find your way around C',
    cues: melody([60, 64, 65, 67], [C, Am, F, G]),
    tip: 'Find C just left of two black keys. Skip a white key to reach E.',
    next: 'Try the same four notes going down from G.',
  },
  chords: {
    title: 'Change just one finger',
    cues: [C, Am, F, C],
    tip: 'Hold C and E as you move from G to A.',
    next: 'Start on F and keep C down as you move to A minor.',
  },
  inversions: {
    title: 'Keep the chords close',
    cues: [E, shape('A', 'min', 2), shape('F'), E],
    tip: 'Start on E, G and C. Keep the top C still as the other notes move.',
    next: 'Try the same chords with C on the bottom.',
  },
  rhythm: {
    title: 'Keep a steady pulse',
    cues: melody([60, 60, 60, 60], [C, Am, F, C]),
    tip: 'Tap your foot first. Play middle C once on each beat.',
    next: 'Keep the pulse and alternate C with E.',
  },
  touch: {
    title: 'Connect the notes',
    cues: melody([60, 62, 64, 62], [C, G, Am, G]),
    tip: 'Let go of each key just as the next finger lands.',
    next: 'Keep the notes connected as you add F.',
  },
  ear: {
    title: 'Echo a little melody',
    cues: melody([60, 67, 64, 60], [C, G, Am, C]),
    tip: 'Hum the phrase first. Then echo it from middle C.',
    next: 'Try singing the melody in reverse before you play.',
  },
};

// The change introduced during a good run becomes the next session's main
// phrase. Keep the same keys in reach for typing and the physical keyboard.
export const variations: Record<Focus, Phrase> = {
  keys: {
    title: 'Find your way back to C',
    cues: [...music.keys.cues].reverse(),
    tip: music.keys.next,
    next: 'Start on C and try the climb back to G without guides.',
  },
  chords: {
    title: 'Keep middle C still',
    cues: [F, Am, C, F],
    tip: music.chords.next,
    next: 'Repeat C to A minor without lifting C or E.',
  },
  inversions: {
    title: 'Change the bottom note',
    cues: [C, Am, F, C],
    tip: 'Keep your thumb on C as the other two notes change.',
    next: 'Start with E on the bottom and hold the higher C.',
  },
  rhythm: {
    title: 'Two notes, one pulse',
    cues: melody([60, 64, 60, 64], [C, Am, F, C]),
    tip: music.rhythm.next,
    next: 'Tap four even beats on C before adding the piano.',
  },
  touch: {
    title: 'Reach up to F',
    cues: melody([64, 65, 67, 65], [C, F, G, F]),
    tip: 'As you play F, listen for the end of E.',
    next: 'Keep the same smooth sound starting on C.',
  },
  ear: {
    title: 'Echo a new ending',
    cues: [...music.ear.cues].reverse(),
    tip: 'Sing the highest note before you play the melody.',
    next: 'Listen for the leap from C to G before you play.',
  },
};

export function demonstration(cues: Cue[], bpm: number): ClipNote[] {
  const beat = 60 / bpm;
  return cues.flatMap((cue, i) =>
    cue.keys.map((pitch) => ({ pitch, at: i * beat, duration: beat * 0.91 }))
  );
}

/** Double a study quietly once per click. The introductory phrases have
 * broken chords. Both follow the same audio clock as the cue lights. */
export function accompaniment(cues: Cue[], bpm: number, beatsPerCue: number): ClipNote[] {
  const beat = 60 / bpm;
  const pattern = beatsPerCue === 1 ? [0, 2] : [0, 2, 1, 2];
  return cues.flatMap(({ bass }, i) =>
    bass.length === 1
      ? [
          {
            pitch: bass[0]!,
            at: i * beatsPerCue * beat,
            duration: 0.85 * beat,
            gain: 0.39,
          },
        ]
      : pattern.map((degree, j) => ({
          pitch: bass[degree]!,
          at: (i * beatsPerCue + j / 2) * beat,
          duration: (j === 0 ? 1.4 : 0.72) * beat,
          gain: [0.61, 0.27, 0.39, 0.24][j]!,
        }))
  );
}

export interface Take {
  notes: ClipNote[];
  corrections: number;
  spanMs: number;
  assisted: boolean;
}

/** Local rehearsal only. This tracks the current cue and records what was heard.
 * The practice runner alone grades scheduled MIDI answers. */
export class Rehearsal {
  cursor = 0;
  corrections = 0;
  held = new Set<number>();
  selected: number[] = [];
  private notes: ClipNote[] = [];
  get attacks(): readonly ClipNote[] {
    return this.notes;
  }
  /** Cue index at each attack, including retries. Used to locate bars on replay. */
  readonly targets: number[] = [];
  private frozen?: number;

  suspend(ts: number) {
    this.releaseAll(ts);
    this.frozen ??= ts;
  }

  resume(ts: number) {
    if (this.frozen === undefined) return;
    if (this.origin !== null) {
      this.origin += ts - this.frozen;
      this.last += ts - this.frozen;
    }
    this.frozen = undefined;
  }
  private open = new Map<number, ClipNote>();
  private origin: number | null = null;
  private last = 0;
  private newAttack = false;
  private usedHints = false;
  lastMiss = 0;

  release(pitch: number, ts: number) {
    this.held.delete(pitch);
    const note = this.open.get(pitch);
    if (note && this.origin !== null)
      note.duration = Math.max(0.045, (ts - this.origin) / 1000 - note.at);
    this.open.delete(pitch);
  }

  /** Discard a partial chord on pause, keeping completed steps. */
  releaseAll(ts: number) {
    for (const key of this.held) this.release(key, ts);
    this.selected = [];
    this.newAttack = false;
  }

  record({ pitch, ts, down }: KeyInput, hints: boolean) {
    if (!down) return this.release(pitch, ts);
    this.origin ??= ts;
    this.last = ts;
    this.usedHints ||= hints;
    const note = { pitch, at: (ts - this.origin) / 1000, duration: 0.42 };
    this.targets.push(this.cursor);
    this.notes.push(note);
    this.open.set(pitch, note);
    this.held.add(pitch);
  }

  play(
    input: KeyInput,
    target: Pick<Cue, 'keys'>,
    preview: boolean,
    hints = false,
    freshAttacks = false,
    continuing: readonly number[] = []
  ): boolean {
    const { pitch, down } = input;
    this.record(input, hints);
    if (!down) {
      // A connected chord change can resolve on release of the old note.
      if (preview || target.keys.length === 1 || !this.newAttack) return false;
    } else {
      if (!target.keys.includes(pitch)) {
        this.corrections++;
        this.lastMiss = this.cursor;
        return false;
      }
      this.newAttack = true;
      if ((preview || freshAttacks) && target.keys.length > 1) {
        // Taps build a preview chord. A written re-attack also needs a fresh
        // press of each pitch, even when held over from the previous cue.
        this.selected = [...new Set([...this.selected, pitch])];
      }
    }
    const sounding =
      preview && target.keys.length > 1
        ? this.selected
        : target.keys.length === 1
          ? [pitch]
          : [...this.held].filter((p) => !continuing.includes(p));
    if (!isClean(diffNotes(target.keys, sounding))) return false;
    if (
      freshAttacks &&
      target.keys.length > 1 &&
      !isClean(diffNotes(target.keys, this.selected))
    )
      return false;
    this.newAttack = false;
    this.selected = [];
    this.cursor++;
    return true;
  }

  take(): Take {
    const spanMs = this.origin === null ? 0 : this.last - this.origin;
    // Notes still held span the phrase. A subsequent note-off updates the
    // precise end while the learner is reading the feedback.
    for (const note of this.open.values()) note.duration = spanMs / 1000 - note.at + 0.42;
    return {
      notes: this.notes,
      spanMs,
      corrections: this.corrections,
      assisted: this.usedHints,
    };
  }
}

export const clipLength = (notes: ClipNote[]) =>
  notes.reduce((end, n) => Math.max(end, n.at + n.duration), 0);
export function sideBySide(before: Take, after: Take): ClipNote[] {
  const offset = clipLength(before.notes) + 0.85;
  return [...before.notes, ...after.notes.map((n) => ({ ...n, at: n.at + offset }))];
}

/** Compare like-for-like, pitch-correct single-note phrases. The SRS grader
 * owns timed drills. These are descriptive observations about two recordings. */
function spacing(take: Take) {
  const intervals = take.notes.slice(1).map((n, i) => n.at - take.notes[i]!.at);
  if (take.spanMs <= 0) return 0;
  return (Math.max(...intervals) - Math.min(...intervals)) / (take.spanMs / 3000);
}

function gaps(take: Take) {
  return take.notes.slice(1).filter((n, i) => {
    const previous = take.notes[i]!;
    return n.at - previous.at - previous.duration > 0.02;
  }).length;
}

export function takeaway(
  before: Take | null,
  after: Take | null,
  played: boolean,
  focus: Focus,
  study?: readonly Cue[]
) {
  if (!before || !after)
    return before || after
      ? 'You played the full phrase. Listen back to your take.'
      : played
        ? 'You played a complete phrase today.'
        : 'Next time, finish a whole phrase twice to compare your takes.';
  if (after.assisted && !before.assisted)
    return 'You used key guides on the latest take. Try it without them next time.';
  if (after.corrections < before.corrections)
    return after.corrections === 0
      ? 'You played the whole phrase without an extra note this time.'
      : 'You needed fewer corrections on the last take.';
  if (after.corrections > before.corrections)
    return 'Try the same phrase a little slower next time. Listen for where you paused.';
  if (!after.corrections) {
    if (study) {
      if (!after.assisted && before.assisted)
        return 'You played the whole group without key lights this time.';
      if (
        study.every((c) => c.keys.length === 1) &&
        spacing(after) < spacing(before) - 0.05
      )
        return 'The space between notes was more even on the last take.';
      return 'Both takes were free of corrections. Listen for where the line feels most settled.';
    }
    if (focus === 'rhythm') {
      if (spacing(after) < spacing(before) - 0.05)
        return 'Your four taps were more evenly spaced on the latest take.';
      return 'You played all four beats twice. Listen to the space between taps.';
    }
    if (focus === 'touch') {
      if (gaps(after) < gaps(before))
        return 'You left fewer gaps between notes on the latest take.';
      if (gaps(after) === 0) return 'You connected all four notes on the latest take.';
    }
    if (!after.assisted && before.assisted)
      return 'You played the same phrase without key guides this time.';
  }
  const difference = (before.spanMs - after.spanMs) / 1000;
  if (difference >= 0.2)
    return 'You reached the last note ' + difference.toFixed(1) + ' seconds sooner.';
  return after.corrections === 0
    ? 'Both takes followed the phrase without extra notes.'
    : 'Listen to the two takes. Pick one change to slow down tomorrow.';
}
