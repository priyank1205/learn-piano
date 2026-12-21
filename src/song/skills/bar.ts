import type { ClipNote } from '../../audio/index.ts';
import { Interval } from 'tonal';
import {
  noteNameOf,
  pitchClassOf,
  pitchClassOfName,
  triadNoteNames,
  intervalSemitones,
} from '../../theory.ts';
import { piece } from '../catalog.ts';
import { isCourse } from '../course/plan.ts';
import { passage } from '../course/music.ts';
import { barOf, score, finale } from '../score.ts';
import type { Place, Side, Point } from './progress.ts';

export type Tone = { pitch: number; at: number; duration: number; side: Side };
export const name = (p: number, flats = false) =>
  noteNameOf(p, { sharps: !flats }).replace('#', '♯').replace('b', '♭');
export function notesInBar(place: Place): Tone[] {
  const { song, bar, full, compact } = place;
  if (full && isCourse(song)) {
    const music = passage(song, { from: bar, to: bar }, 'together', compact);
    return music.notes.map((n) => ({
      at: n.at - music.pickup,
      duration: n.duration,
      pitch: n.pitch,
      side: music.steps.find((s) => s.at === n.at)!.left.includes(n.pitch)
        ? 'left'
        : 'right',
    }));
  }
  return score(finale, song)
    .filter((s) => barOf(s) + 1 === bar)
    .flatMap((s) => {
      const at = s.at - (bar - 1) * piece(song).meter;
      const row: Tone[] = [{ at, pitch: s.right!, duration: s.duration, side: 'right' }];
      if (s.left !== undefined)
        row.push({ at, pitch: s.left, duration: s.leftDuration!, side: 'left' });
      return row;
    });
}

// Trace a single voice so a first attempt never requires deciphering
// several parts at once. Keep every attack and its original timing.
function voice(notes: Tone[], side: Side) {
  const events = new Map<number, Tone>();
  for (const note of notes) {
    if (note.side !== side) continue;
    const old = events.get(note.at);
    if (!old || (side === 'right' ? note.pitch > old.pitch : note.pitch < old.pitch))
      events.set(note.at, note);
  }
  return [...events.values()];
}
export function lineSide(place: Place, right: number, left: number): Side {
  return !right
    ? 'left'
    : !left
      ? 'right'
      : (place.side ?? (right < 2 && left > 2 ? 'left' : 'right'));
}
export function studyBar(place: Place) {
  const notes = notesInBar(place);
  const right = voice(notes, 'right'),
    left = voice(notes, 'left');
  const side = lineSide(place, right.length, left.length);
  const point: Point = { ...place, side };
  const line = side === 'left' ? left : right;
  const pitches = line.map((n) => n.pitch);
  const { song, bar } = point;
  const elise = song === 'fur-elise';
  const flats =
    (elise &&
      point.full &&
      ((bar >= 44 && bar <= 47) || (bar >= 82 && bar <= 95) || bar === 102)) ||
    (song === 'gymnopedie' && bar > 70);
  const opening = elise && pitches[0] === 76 && pitches[1] === 75 && pitches[2] === 76;
  const echo = line.slice(0, opening ? 3 : 4);
  const palette = [...new Set([...pitches, ...notes.map((n) => n.pitch)])]
    .filter((n) => Math.abs(n - pitches[0]!) <= 12)
    .slice(0, 5);
  if (palette.length < 2) palette.push(pitches[0]! + (pitches[0]! >= 94 ? -2 : 2));
  const theory = question(point, line, notes, flats);
  const cue = opening
    ? 'Rock between E and D♯. Change the note you land on.'
    : new Set(pitches).size === 1
      ? 'Use the repeated note. Leave a little silence, then answer it.'
      : elise && point.full && side === 'right' && bar >= 99 && bar <= 101
        ? 'Borrow the first three notes of the climb. Find a new way down.'
        : elise && point.full && point.side === 'right' && (bar === 102 || bar === 103)
          ? 'Take two tiny steps down. Turn around wherever you like.'
          : 'Borrow the first note. Change the rhythm or the ending.';
  return {
    point,
    notes,
    line,
    echo,
    pitches,
    palette,
    theory,
    opening,
    flats,
    cue,
    both: !!left.length && !!right.length,
    reduced: notes.filter((n) => n.side === side).length > line.length,
  };
}
export type StudyBar = ReturnType<typeof studyBar>;

export function playNotes(notes: Tone[], bpm: number): ClipNote[] {
  const beat = 60 / bpm;
  return notes.map((n) => ({
    pitch: n.pitch,
    at: (n.at - notes[0]!.at) * beat,
    duration: n.duration * beat * 0.95,
    gain: n.side === 'right' ? 0.9 : 0.72,
  }));
}

// A neighbouring ending separates actually reading a new shape from
// replaying the familiar one by memory. Never edit the original bar.
export function newEnding(line: Tone[], version: number) {
  if (!version) return line;
  const last = line.at(-1)!;
  const choices = [2, -2, 1, -1, 3, -3, 4, -4]
    .map((d) => last.pitch + d)
    .filter((p) => p >= (last.pitch < 36 ? 21 : 36) && p <= (last.pitch > 96 ? 108 : 96));
  const pitch =
    choices[(version - 1) % choices.length] ?? last.pitch + (last.pitch > 96 ? -2 : 2);
  return [...line.slice(0, -1), { ...last, pitch }];
}

function span(pitches: number[]) {
  return Math.max(...pitches) - Math.min(...pitches);
}

function question(point: Point, line: Tone[], notes: Tone[], flats: boolean) {
  const { song, bar } = point;
  const a = line[0]!.pitch;
  const b = line[1]?.pitch;
  const n = (pitch: number) => name(pitch, flats);
  const key = (pitch: number) => n(pitch).slice(0, -1);
  const elise = song === 'fur-elise';
  const find = (pc: number) => notes.find((t) => pitchClassOf(t.pitch) === pc)?.pitch;
  if (elise && a === 76 && b === 75 && line[2]?.pitch === 76)
    return {
      title: 'The pull back to E',
      prompt: 'Start on E5. Play its nearest lower neighbour, then come back to E5.',
      hint: 'The black key touching E on the left is D♯.',
      why: 'D♯ is one half step below E. Moving away and straight back makes E feel like a resting point.',
      pitches: [76, 75, 76],
    };
  if (
    elise &&
    point.full &&
    point.side === 'right' &&
    (bar === 102 || bar === 103) &&
    b === a - 1
  )
    return {
      title: 'A chromatic staircase',
      prompt:
        'Start on ' +
        n(a) +
        '. Play three keys in a row going down, counting black keys too.',
      hint: 'Move to the very next key on the left each time.',
      why: 'Each move is one half step. This is a chromatic descent. Listen for the familiar E when the run ends.',
      pitches: line.slice(0, 3).map((t) => t.pitch),
    };
  if (
    elise &&
    bar >= 81 &&
    bar <= 95 &&
    point.side === 'left' &&
    a === 45 &&
    b === 45 &&
    line[2]?.pitch === 45
  )
    return {
      title: 'A steady bass',
      prompt: 'Play the low note that keeps coming back three times in a row.',
      hint: 'Start on A2, between the second and third black keys in a group of three.',
      why: 'The low A stays put while the harmony above it changes. A sustained or repeated anchor like this is called a pedal point.',
      pitches: [45, 45, 45],
    };
  // Only name a triad when its three pitch classes are actually present.
  const classes = new Set(notes.map((t) => pitchClassOf(t.pitch)));
  if (classes.size === 3) {
    for (const root of classes) {
      for (const quality of ['maj', 'min'] as const) {
        const tones = triadNoteNames(
          noteNameOf(find(root)!).slice(0, -1),
          quality,
          0
        ).map(pitchClassOfName);
        if (!tones.every((pc) => classes.has(pc))) continue;
        // Prefer a close ascending voicing when it exists in the score.
        const chord = notes
          .filter((t) => pitchClassOf(t.pitch) === root)
          .map((t) => {
            const start = t.pitch;
            return tones.map(
              (pc) =>
                notes.find(
                  (note) =>
                    pitchClassOf(note.pitch) === pc &&
                    note.pitch >= start &&
                    note.pitch < start + 12
                )?.pitch ?? find(pc)!
            );
          })
          .sort((x, y) => span(x) - span(y))[0]!;
        const label = key(chord[0]!) + (quality === 'maj' ? ' major' : ' minor');
        const landing =
          elise && point.full && bar === 2
            ? 'The melody lands on A while the left hand rolls out the same chord.'
            : elise && point.full && bar === 3
              ? 'Listen to G♯. It’s just one half step below A, the home note of this piece.'
              : 'The third, ' +
                key(chord[1]!) +
                ', gives this chord its ' +
                (quality === 'maj' ? 'major' : 'minor') +
                ' sound.';
        return {
          title: 'A chord in the bar',
          prompt:
            'Find ' +
            label +
            ' in the bar. Play ' +
            chord.map(n).join(' → ') +
            ', one note at a time.',
          hint: 'Follow the octaves. C4 is middle C.',
          why: chord.map(key).join(' · ') + ' form ' + label + '. ' + landing,
          pitches: chord,
        };
      }
    }
  }
  if (
    elise &&
    !flats &&
    ['G#', 'E', 'B'].every((k) => classes.has(pitchClassOfName(k)))
  ) {
    const sharp = find(pitchClassOfName('G#'))!;
    return {
      title: 'A note that leans home',
      prompt: 'Find ' + n(sharp) + '. Move up one half step to the nearest A.',
      hint: 'The black key between G and A leads directly up to A.',
      why: 'G♯ is the leading note of A minor here. Hear how little distance it has to travel to A.',
      pitches: [sharp, sharp + intervalSemitones('2m')],
    };
  }
  if (b === undefined || b === a) {
    const other = notes.find((t) => t.side !== point.side && t.pitch !== a);
    if (other)
      return {
        title: 'Two layers',
        prompt:
          'Play ' + n(a) + ', then find ' + n(other.pitch) + ' from the other part.',
        hint:
          'The second pitch is ' +
          Math.abs(other.pitch - a) +
          ' half steps ' +
          (other.pitch > a ? 'higher.' : 'lower.'),
        why: 'Listen to the full bar again. Notice how the two parts share the same space in time.',
        pitches: [a, other.pitch],
      };
    return {
      title: 'One pitch, different lengths',
      prompt: 'Play ' + n(a) + ' twice. Make one sound longer.',
      hint: 'Use the same key both times.',
      why: 'Repeating a pitch keeps the tune still. Changing its length gives it rhythm.',
      pitches: [a, a],
    };
  }
  const move = Interval.get(
    Interval.distance(
      noteNameOf(a, { sharps: !flats }),
      noteNameOf(b, { sharps: !flats })
    )
  );
  const distance = Math.abs(move.semitones);
  const ordinal = [
    'unison',
    'second',
    'third',
    'fourth',
    'fifth',
    'sixth',
    'seventh',
    'octave',
  ][Math.abs(move.num) - 1];
  const quality: Record<string, string> = {
    m: 'minor',
    M: 'major',
    P: 'perfect',
    A: 'augmented',
    d: 'diminished',
  };
  const interval =
    ordinal && quality[move.q] ? quality[move.q] + ' ' + ordinal : undefined;
  return {
    title: 'The first move',
    prompt:
      'Play ' +
      n(a) +
      ', then move ' +
      (b > a ? 'up ' : 'down ') +
      distance +
      (distance === 1 ? ' half step.' : ' half steps.'),
    hint:
      'Count every key, including black ones, after ' + n(a) + '. Land on ' + n(b) + '.',
    why:
      n(a) +
      ' to ' +
      n(b) +
      (interval
        ? ' is ' + (move.q === 'A' ? 'an ' : 'a ') + interval + '.'
        : ' spans more than an octave.') +
      ' Sing that distance before you play it again.',
    pitches: [a, b],
  };
}
