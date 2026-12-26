import { Note } from 'tonal';
import { pitch } from '../curriculum/patterns.ts';
import { pretty, up } from '../theory/music.ts';
import type { ClipNote } from '../audio/index.ts';
import { keyName } from '../theory.ts';
import { followUps, type Study, type Task } from './course.ts';

// Transpose the whole texture together to preserve voice leading and spelling.
const intervals = [
  '1P',
  '-4P',
  '4P',
  '2M',
  '-2M',
  '-3m',
  '3m',
  '3M',
  '-3M',
  '-2m',
  '2m',
  '-5d',
];
export const keys = intervals.map((i) => pretty(Note.get(up('C4', i)).pc));
export const tempo = 76;
export function passage(study: Study, key: number, transfer = false) {
  const by = intervals[key]!;
  const lines = [study.bass, study.middle, study.top].map((line) =>
    line.split(' ').map((n) => up(n, by))
  );
  const voices = lines.map((line) => line.map(pitch));
  const chords = study.chords.split(' ');
  const beats = study.beats ?? chords.map(() => 1);
  const starts = beats.map((_, i) => beats.slice(0, i).reduce((a, b) => a + b, 0));
  const length = beats.reduce((a, b) => a + b, 0);
  const voice = transfer ? study.other : study.strand;
  const tonic = up('C4', by);
  const home = Note.get(tonic).chroma!;
  const fifth = Note.get(up(tonic, '5P')).chroma!;
  const answer = (study.id.length + key + Number(transfer)) % 3;
  const follow = followUps[study.id]!;
  const question = transfer ? follow[0] : study.question;
  const explanation = transfer ? follow[4] : study.explanation;
  const answers = transfer ? follow.slice(1, 4) : study.answers;
  const options = answers.map((_, i) => answers[(i + 3 - answer) % 3]!);
  return {
    study,
    question,
    explanation,
    key,
    transfer,
    lines,
    voices,
    chords,
    beats,
    starts,
    length,
    voice,
    home,
    fifth,
    answer,
    options,
    target: voices[voice]!,
    names: lines[voice]!.map(pretty),
    tonic: pitch(tonic),
  };
}
export type Passage = ReturnType<typeof passage>;
// Two interpretations share the written notes. Interpret only observable
// timing differences. An intention is always chosen by the player.
export function readings(study: Study) {
  const turn = Math.floor(study.top.split(' ').length / 2);
  if (['ground', 'substitute', 'echo', 'return'].includes(study.id)) {
    const split = study.id === 'return' ? 3 : study.id === 'echo' ? 2 : turn;
    return {
      kind: 'breath',
      split,
      a: 'Joined',
      b: 'Breath',
      first: 'Connect each note to the next. Let the whole line feel like one thought.',
      second:
        'Leave a clear breath after note ' +
        split +
        '. Keep the next attack on time. Does a new thought begin there?',
      metric: 'Space before note ' + (split + 1) + ' as a share of the beat',
    };
  }
  if (['delay', 'sixth', 'minor', 'pedal'].includes(study.id)) {
    const split =
      study.id === 'delay' || study.id === 'sixth' ? 2 : study.top.split(' ').length - 1;
    return {
      kind: 'lean',
      split,
      a: 'Steady',
      b: 'Linger',
      first:
        'Play with an even pulse. Keep the waiting note the same length as its neighbours.',
      second:
        'Stay a little longer on note ' +
        split +
        ' before you resolve it. Keep the other beats steady.',
      metric: 'Time on note ' + split + ' relative to the other beats',
    };
  }
  if (['applied', 'pivot', 'lament', 'displace'].includes(study.id)) {
    return {
      kind: 'broaden',
      split: turn,
      a: 'In time',
      b: 'Broaden',
      first: 'Keep the written pulse moving right to the end.',
      second:
        'Gradually make the last two beats wider. Let the ending settle without adding a sudden pause.',
      metric: 'Length of the last beat relative to the first',
    };
  }
  return {
    kind: 'touch',
    split: turn,
    a: 'Detached',
    b: 'Connected',
    first: 'Leave a little air after each note. Keep the pulse moving.',
    second: 'Connect the line. Let each key rise as the next sound begins.',
    metric: 'Keys held between attacks',
  };
}

export type Sound = 'all' | 'solo' | 'bed' | 'short' | 'sing' | 'pair';
export function model(p: Passage, sound: Sound = 'all', bpm = tempo): ClipNote[] {
  const unit = 60 / bpm;
  const style = readings(p.study);
  const spans = p.beats.map((beat, i) => {
    if (sound !== 'sing') return beat;
    if (style.kind === 'lean' && i === style.split - 1) return beat * 1.44;
    if (style.kind === 'broaden')
      return beat * (1 + 0.38 * Math.max(0, (i - p.beats.length + 4) / 2));
    return beat;
  });
  const positions = spans.map((_, i) => spans.slice(0, i).reduce((a, b) => a + b, 0));
  return p.voices
    .flatMap((line, j) => {
      const lead = j === p.voice;
      if ((sound === 'solo' && !lead) || (sound === 'bed' && lead)) return [];
      return line.flatMap((pitch, i) => {
        if (sound === 'pair' && i < p.target.length - 2) return [];
        const at = (positions[i]! - (sound === 'pair' ? p.starts.at(-2)! : 0)) * unit;
        const length = spans[i]! * unit;
        let duration = 0.88;
        if (lead && (sound === 'short' || sound === 'sing')) {
          duration = 0.99;
          if (
            (style.kind === 'touch' && sound === 'short') ||
            (style.kind === 'breath' && sound === 'sing' && i === style.split - 1)
          )
            duration = 0.35;
        }
        return [{ at, pitch, duration: duration * length, gain: lead ? 0.89 : 0.56 }];
      });
    })
    .sort((a, b) => a.at - b.at);
}

export type Take = {
  notes: ClipNote[];
  timed?: boolean;
  screen: boolean;
  matched?: boolean;
  unreliable?: boolean;
  rhythm?: number;
  change?: number;
};
// Replay at the player's pace. Each accompaniment attack follows a performed
// note, without quantising away their articulation. Timed takes keep the grid.
export function together(p: Passage, take: Take) {
  const backing = model(p, 'bed');
  if (take.timed) return [...backing, ...take.notes];
  return [
    ...take.notes,
    ...backing.map((n, i) => {
      const j = Math.floor(i / 2);
      const note = take.notes[j]!;
      const span =
        (take.notes[j + 1]?.at ?? note.at + Math.max(0.5, note.duration)) - note.at;
      return { ...n, at: note.at, duration: Math.max(0.05, span * 0.85) };
    }),
  ];
}

// This is a practice tolerance for relative spacing, not a grade against
// the metronome. The player's overall pace is free.
export function rhythmFeedback(take: Take) {
  if (take.screen) return;
  if (take.unreliable || take.rhythm === undefined)
    return 'No reliable timing for this take. Try another day with MIDI for a rhythm check.';
  if (take.rhythm > 35)
    return (
      'The pitches match. Listen to the spacing before change ' +
      take.change +
      '. Tap the rhythm first, then bring back the notes.'
    );
}
export function articulation(take: Take) {
  const { notes } = take;
  const ratios = notes
    .slice(1)
    .map((n, i) => notes[i]!.duration / Math.max(0.01, n.at - notes[i]!.at));
  return Math.round(
    (100 * ratios.reduce((a, b) => a + Math.min(1, b), 0)) / ratios.length
  );
}
export function contrast(p: Passage, short: Take, sing: Take) {
  const style = readings(p.study);
  function percent(take: Take) {
    const { notes } = take;
    const spans = notes.slice(1).map((n, i) => Math.max(0.01, n.at - notes[i]!.at));
    const beats = spans.map((n, i) => n / p.beats[i]!);
    const at = style.split - 1;
    if (style.kind === 'touch') return articulation(take);
    if (style.kind === 'breath')
      return Math.round(100 * Math.max(0, 1 - notes[at]!.duration / spans[at]!));
    if (style.kind === 'lean') {
      const others = beats.filter((_, i) => i !== at);
      return Math.round(
        (100 * beats[at]! * others.length) / others.reduce((a, b) => a + b, 0)
      );
    }
    return Math.round((100 * beats.at(-1)!) / beats[0]!);
  }
  const a = percent(short),
    b = percent(sing);
  const distinct = !short.unreliable && !sing.unreliable && b - a >= 15;
  return {
    a,
    b,
    distinct,
    message:
      short.unreliable || sing.unreliable
        ? 'Timing was unavailable. Try both readings on a stable connection.'
        : distinct
          ? 'The timing changed in the intended direction. Did that help the line?'
          : style.second,
  };
}

export function mismatch(p: Passage, notes: ClipNote[]) {
  const i = notes.findIndex((n, j) => j < p.target.length && n.pitch !== p.target[j]);
  if (i < 0) return;
  const got = notes[i]!.pitch,
    want = p.target[i]!;
  const sameName =
    Note.get(Note.fromMidi(got)).chroma === Note.get(Note.fromMidi(want)).chroma;
  return {
    index: i,
    message:
      'Change ' +
      (i + 1) +
      ' · You played ' +
      keyName(got) +
      '. ' +
      (sameName ? 'Right note name, different octave. ' : '') +
      'Listen for a ' +
      (got > want ? 'lower' : 'higher') +
      ' note.',
  };
}

export function outline(p: Passage, take: Take) {
  // Group performed notes by the written changes, allowing small anticipations.
  if (!take.timed) return take.notes.map((n) => n.pitch);
  const played = take.notes.map((n) => ({ pitch: n.pitch, beat: (n.at * tempo) / 60 }));
  return p.starts.map(
    (at, i) =>
      played.find(
        (n) => n.beat >= at - 0.18 && n.beat < (p.starts[i + 1] ?? p.length + 0.18) - 0.18
      )?.pitch
  );
}
export function response(p: Passage, take: Take) {
  const outlinePitches = outline(p, take);
  const gap = outlinePitches.findIndex((n) => n === undefined);
  if (gap >= 0)
    return {
      ok: false,
      text:
        'Try one clear attack near change ' +
        (gap + 1) +
        '. Use the step version to plan it slowly.',
    };
  const a = outlinePitches as number[];
  const first = a[0]!,
    last = a.at(-1)!;
  if (new Set(a).size < 2)
    return {
      ok: false,
      text: 'Move away from the first pitch at least once. Try its neighbour.',
    };
  if (a.every((n, i) => n === p.target[i]))
    return {
      ok: false,
      text: 'That matches the given line. Change one note and listen to the new interval.',
    };
  const motion = a.slice(1).map((n, i) => n - a[i]!);
  const bass = p.voices[0]!;
  const end = motion.at(-1)!;
  const initial = motion[0]!;
  const middle = Math.floor(a.length / 2);
  const pc = Note.get(Note.fromMidi(last)).chroma;
  const peak = Math.max(...a);
  const results: Record<Task, [boolean, string]> = {
    home: [
      pc === p.home,
      'Sing the tonic once more. Aim for ' + keys[p.key] + ' in any octave.',
    ],
    open: [
      pc === p.fifth,
      'Listen to the fifth above the opening tonic. Use it as your last note.',
    ],
    step: [
      Math.abs(end) === 1,
      'Try the key immediately beside your last note as a lead-in.',
    ],
    hold: [
      motion.some((m, i) => m === 0 && [-2, -1].includes(motion[i + 1]!)),
      'Repeat one note, then fall by a semitone or a whole tone.',
    ],
    contrary: [
      motion.filter((m, i) => m * (bass[i + 1]! - bass[i]!) < 0).length >= 2,
      'Follow the bass with your ear. Move the other way on two changes.',
    ],
    pivot: [
      a[middle - 1] === a[middle],
      'Repeat the same note at changes ' + middle + ' and ' + (middle + 1) + '.',
    ],
    answer: [
      initial !== 0 && motion.some((m, i) => i >= 2 && m === initial && a[i] !== first),
      'Move your opening two notes together. Keep the same distance and direction.',
    ],
    arc: [
      peak > first && peak > last && a.filter((n) => n === peak).length === 1,
      'Choose one highest note between your start and finish.',
    ],
    line: [
      motion.every((m) => Math.abs(m) === 1 || Math.abs(m) === 2),
      'Replace each repeated note or leap with a nearby step.',
    ],
    return: [last === first, 'Come back to the pitch and octave you started on.'],
    invert: [
      end === -initial && initial !== 0,
      'Turn your opening interval upside down at the end. Keep the distance.',
    ],
  };
  const [ok, hint] = results[p.study.task];
  return {
    ok,
    text: ok
      ? 'Your line meets the brief. Listen for one place where it rubs against the other voices. Is that the colour you wanted?'
      : hint,
  };
}

// The writing task always replaces the top part so that bass motion and
// harmonic context stay audible, even after a bass transcription.
export function writing(p: Passage): Passage {
  return { ...p, voice: 2, target: p.voices[2]!, names: p.lines[2]!.map(pretty) };
}
