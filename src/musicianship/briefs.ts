import { Note } from 'tonal';
import { pitch } from '../curriculum/patterns.ts';
import { pretty, up } from '../theory/music.ts';
import { studies, type Part } from './course.ts';
import { keys, outline, passage, type Passage, type Take } from './music.ts';
import { pulseCheck, usable } from './performanceCheck.ts';

export type Brief = {
  id: string;
  title: string;
  client: string;
  chapter: number;
  studies: [string, string];
};

export const briefs: Brief[] = [
  {
    id: 'singer',
    title: 'Fit a singer’s range',
    client: 'Vocal coach',
    chapter: 0,
    studies: ['arrival', 'detour'],
  },
  {
    id: 'cue',
    title: 'Hand off a cue',
    client: 'Choir director',
    chapter: 0,
    studies: ['delay', 'minor'],
  },
  {
    id: 'colour',
    title: 'Change the colour',
    client: 'Record producer',
    chapter: 1,
    studies: ['borrow', 'applied'],
  },
  {
    id: 'reduction',
    title: 'Make a rehearsal cut',
    client: 'Opera conductor',
    chapter: 1,
    studies: ['sixth', 'pivot'],
  },
  {
    id: 'ground',
    title: 'Bring out a hidden tune',
    client: 'String trio',
    chapter: 2,
    studies: ['ground', 'pedal'],
  },
  {
    id: 'bass',
    title: 'Swap the dominant',
    client: 'Jazz bassist',
    chapter: 2,
    studies: ['shells', 'substitute'],
  },
  {
    id: 'mirror',
    title: 'Turn a scene around',
    client: 'Film director',
    chapter: 3,
    studies: ['echo', 'lament'],
  },
  {
    id: 'return',
    title: 'Build a signature hook',
    client: 'Dance company',
    chapter: 3,
    studies: ['displace', 'return'],
  },
];

function part(p: Passage, voice: Part): Passage {
  return { ...p, voice, target: p.voices[voice]!, names: p.lines[voice]!.map(pretty) };
}

// Edit a copy of each vertical slice. Score, missing-part playback and exact
// note checks all derive from the same lines, including after cuts and swaps.
type Slice = { bass: string; middle: string; top: string; chord: string };
function arrange(
  p: Passage,
  voice: Part,
  edit: (slice: Slice, index: number) => void,
  order = p.starts.map((_, i) => i)
): Passage {
  const slices = order.map((i) => {
    const slice = {
      bass: p.lines[0]![i]!,
      middle: p.lines[1]![i]!,
      top: p.lines[2]![i]!,
      chord: p.chords[i]!,
    };
    edit(slice, i);
    return slice;
  });
  const lines = [
    slices.map((s) => s.bass),
    slices.map((s) => s.middle),
    slices.map((s) => s.top),
  ];
  const beats = order.map((i) => p.beats[i]!);
  let length = 0;
  const starts = beats.map((beat) => {
    const at = length;
    length += beat;
    return at;
  });
  return part(
    {
      ...p,
      lines,
      voices: lines.map((line) => line.map(pitch)),
      chords: slices.map((s) => s.chord),
      beats,
      length,
      starts,
    },
    voice
  );
}

function singerKey(p: Passage) {
  const tonic = p.tonic + (p.transfer ? 2 : -2);
  const key = keys.findIndex(
    (k) => Note.chroma(k.replace('♭', 'b').replace('♯', '#')) === tonic % 12
  );
  const next = passage(p.study, key, p.transfer);
  // The twelve preset keys straddle middle C. Keep the requested direction
  // even when the nearest preset would jump to the opposite octave.
  if (next.tonic === tonic) return part(next, 2);
  const by = next.tonic < tonic ? '8P' : '-8P';
  return arrange({ ...next, tonic }, 2, (s) => {
    s.bass = up(s.bass, by);
    s.middle = up(s.middle, by);
    s.top = up(s.top, by);
  });
}

function task(id: string, p: Passage) {
  const t = p.transfer;
  const melody = part(p, 2);
  const close = melody.names.at(-1)!;
  switch (id) {
    case 'singer': {
      const adapted = singerKey(p);
      return {
        reading: melody,
        adapted,
        writing: adapted,
        intent:
          'The singer needs every syllable to carry. Which touch gives the words room?',
        adapt: t
          ? 'The low notes disappear. Raise the whole tune by one whole tone.'
          : 'The last note strains the singer. Lower the whole tune by one whole tone.',
        hint:
          'Start on ' +
          adapted.names[0] +
          '. Move each note by two piano keys, counting black keys too.',
        create:
          'Give the singer a piano echo in the new key. Step ' +
          (t ? 'up' : 'down') +
          ' into ' +
          adapted.names.at(-1) +
          ' to finish.',
        tip:
          'Sing the final pitch first. Start your last step one or two semitones ' +
          (t ? 'below' : 'above') +
          ' it.',
      };
    }
    case 'cue':
      return {
        reading: melody,
        adapted: arrange(p, 2, (s, i) => {
          if (i >= 2) [s.middle, s.top] = [s.top, s.middle];
        }),
        writing: melody,
        intent:
          'The choir is waiting to resolve. Does a little extra time make the entry clearer?',
        adapt:
          'Cue the sopranos with the first two top notes. Switch to the inner voice for the last two.',
        hint:
          'Sing the handoff slowly. Jump from ' +
          melody.names[1] +
          ' to ' +
          pretty(p.lines[1]![2]!) +
          ' as the parts swap.',
        create:
          'Play two matching cues. Switch to a new note and rise a semitone into ' +
          close +
          '.',
        tip: 'Work backwards. Play the key immediately below the ending. Try a repeated pitch before that pair.',
      };
    case 'colour':
      return {
        reading: part(p, 1),
        adapted: arrange(p, 1, (s, i) => {
          if (i !== (t ? 1 : 2)) return;
          s.middle = up(s.middle, t ? '-1A' : '1A');
          s.chord = t ? 'ii7' : 'IV';
        }),
        writing: melody,
        intent: t
          ? 'The next verse enters on the last chord. Which ending leaves a clear pulse?'
          : 'The producer wants that shift into minor to stand out. What does a change of touch reveal?',
        adapt: t
          ? 'Soften the pull to V. Turn V7/V into ii7 by changing one inner note. Play the inner line.'
          : 'Keep both middle chords major. Play the inner voice with the borrowed colour removed.',
        hint: t
          ? 'Lower the raised fourth on change 2 by one semitone. Leave the other notes alone.'
          : 'The third makes the chord minor. Repeat your second note on change 3 to undo that change.',
        create:
          'Restore the original harmony. Repeat one top note over changes 2 and 3, then step down.',
        tip: 'Start with the upper note at change 2. Try coming down one or two semitones on change 4.',
      };
    case 'reduction':
      return {
        reading: part(p, 0),
        adapted: arrange(p, 0, () => {}, t ? [1, 2, 3] : [1, 2, 4]),
        writing: melody,
        intent: t
          ? 'The chorus enters in the new key. How much space do they need at the end?'
          : 'The cast needs to feel the altered bass reach its goal. Which timing does that best?',
        adapt: t
          ? 'Play just three bass cues, from the shared chord through the first arrival in the new key.'
          : 'Reduce to three bass cues. Keep the augmented sixth, its immediate goal and the final tonic.',
        hint: t
          ? 'Skip the opening tonic. Stop before the second approach to the new key.'
          : 'Drop the opening tonic and the extra dominant seventh. Sing the low notes of the remaining chords.',
        create:
          'Over the full scene, move against the bass at least twice. End on ' +
          close +
          '.',
        tip: 'Mark two places where the bass drops or rises. Make your line go the other way at each.',
      };
    case 'ground':
      return {
        reading: melody,
        adapted: arrange(p, 2, (s) => {
          [s.middle, s.top] = [s.top, up(s.middle, '8P')];
        }),
        writing: melody,
        intent: t
          ? 'Listen for the release of the repeated bass. Does delaying the top line help?'
          : 'Should the repeated bass feel like a fresh start or a continuation?',
        adapt:
          'The violin takes the inner part. Bring it out as the new lead, exactly one octave higher.',
        hint:
          'Find ' +
          pretty(p.lines[1]![0]!) +
          ' in the middle. Move up 12 keys and keep every interval.',
        create:
          'Write a winding tune above the original bass. Use only steps and turn around at least twice.',
        tip: 'Move one or two semitones at a time. Try rising, falling, then rising again.',
      };
    case 'bass': {
      const bass = part(p, 0);
      const adapted = arrange(p, 0, (s, i) => {
        if (i !== p.chords.length - 2) return;
        s.bass = t ? p.lines[0]![1]! : up(p.lines[0]![2]!, '2m');
        s.top = t ? p.lines[2]![1]! : up(s.middle, '5d');
        s.chord = t ? 'V7' : '♭II7';
      });
      return {
        reading: bass,
        adapted,
        writing: bass,
        intent: t
          ? 'Help the band hear two routes to the same chord. Is there room for a breath between them?'
          : 'Listen for the guide tones above you. Which bass touch lets them speak?',
        adapt: t
          ? 'Undo the substitution. Play the full bass line with the original V7 under both cadences.'
          : 'Play the bass line. Replace the last V7 with its tritone substitute. Keep the guide tones sounding the same.',
        hint: t
          ? 'Use the same three bass notes and register in both halves.'
          : 'Change only the next-to-last note. Find the key a semitone above the final bass.',
        create:
          'Land on ' +
          bass.names[2] +
          ' on change 3 and at the end. Approach by semitone from above once and below once.',
        tip: 'Find the two keys either side of home. Try each as a lead-in before playing the whole bass line.',
      };
    }
    case 'mirror': {
      const voice = t ? 0 : 1;
      return {
        reading: part(p, voice),
        adapted: arrange(
          p,
          voice,
          () => {},
          p.starts.map((_, i) => p.starts.length - 1 - i)
        ),
        writing: melody,
        intent: t
          ? 'The scene fades to black. Which pace gives the last frame more weight?'
          : 'The second character enters quietly. Which touch makes the imitation easiest to hear?',
        adapt:
          'The scene rewinds. Play the ' +
          (t ? 'bass' : 'inner voice') +
          ' backwards with the reversed score.',
        hint:
          'Begin on ' +
          pretty(p.lines[voice]!.at(-1)!) +
          '. Sing the last three sounds in reverse order first.',
        create:
          'Back in forward time, open with a rise. Mirror its exact distance down to ' +
          close +
          ' at the end.',
        tip: 'Count your opening rise in semitones. Find that same distance above your last note for the lead-in.',
      };
    }
    case 'return':
      return {
        reading: melody,
        adapted: arrange(p, 2, (s, i) => {
          if (i >= 3 && i <= 5) s.top = up(s.top, '8P');
        }),
        writing: melody,
        intent: t
          ? 'Dancers change direction after the opening group. Which version gives the clearest cue?'
          : 'Keep the uneven groups clear. Should the final two movements stretch out?',
        adapt:
          'Lift only the second group of three top notes by an octave. Keep the rhythm and return to the original register.',
        hint: 'Count three, three, then the ending. Shift changes 4–6 up twelve keys.',
        create:
          'Invent a two-note hook. Transpose it at changes 4–5, then bring back the exact opening pair to close.',
        tip: 'Choose two different keys. Move both the same distance for the middle. Return to their original octave at the end.',
      };
    default:
      throw new RangeError('Unknown brief ' + id);
  }
}

export function assignment(brief: Brief, key: number, transfer: boolean) {
  const study = studies.find((s) => s.id === brief.studies[transfer ? 1 : 0])!;
  const source = passage(study, key, transfer);
  return {
    source,
    analyse: source.question,
    options: source.options,
    answer: source.answer,
    explanation: source.explanation,
    ...task(brief.id, source),
  };
}

const retry = (text: string) => ({ ok: false, text });
const met = (text: string) => ({ ok: true, text });

// Assess the pitches the player chose on the changes. Fills are free, but
// they cannot turn a copied line into a new one or hide a missing arrival.
export function evaluateCreation(
  brief: Brief,
  key: number,
  transfer: boolean,
  take: Take
) {
  const { writing: p } = assignment(brief, key, transfer);
  if (take?.timed) {
    const timing = pulseCheck(p, take);
    if (!timing.ok) return timing;
  } else if (!usable(take) || take.notes.length !== p.target.length) {
    return retry(
      'Sketch one note per change. Aim for ' + p.target.length + ' notes in all.'
    );
  }
  const played = outline(p, take);
  if (played.some((n) => n === undefined))
    return retry('Play once on every chord. Try the sketch slowly first.');
  const a = played as number[];
  if (new Set(a.map((n) => n % 12)).size < 2)
    return retry(
      'Try a different note name on one of the changes. Sing it against the backing.'
    );
  if (a.every((n, i) => (n - p.target[i]!) % 12 === 0))
    return retry(
      'That follows the written part. Change at least one note name on a chord, even if you added notes in between.'
    );

  const first = a[0]!;
  const last = a.at(-1)!;
  const opening = a[1]! - first;
  const closing = last - a.at(-2)!;
  const goal = p.target.at(-1)!;
  const arrival =
    'Aim for ' + p.names.at(-1) + ' in the written octave on the last chord.';
  switch (brief.id) {
    case 'singer':
      if (last !== goal) return retry(arrival);
      if (!(transfer ? [1, 2] : [-1, -2]).includes(closing))
        return retry(
          'Move ' +
            (transfer ? 'up' : 'down') +
            ' just one or two semitones on your final change.'
        );
      return met(
        'Your echo lands on the singer’s note. Can you hear how the approach changes the ending?'
      );
    case 'cue':
      if (opening !== 0 || a[2] === first)
        return retry(
          'Play the same key on changes 1 and 2. Move to a different key on 3.'
        );
      if (last !== goal) return retry(arrival);
      if (closing !== 1)
        return retry(
          'Your last two notes should rise by exactly one semitone. Check the black keys too.'
        );
      return met(
        'The repeated cue leads up by semitone. Could the choir find its entry from that?'
      );
    case 'colour':
      if (a[1] !== a[2])
        return retry(
          'Keep the same pitch and octave on changes 2 and 3. Listen to the harmony move underneath.'
        );
      if (![-1, -2].includes(a[3]! - a[2]!))
        return retry('Now step down one or two semitones on change 4.');
      return met(
        'One pitch spans the colour change before stepping down. Listen for the chord where it feels least settled.'
      );
    case 'reduction': {
      if (last !== goal) return retry(arrival);
      const bass = p.voices[0]!;
      const opposite = a.filter(
        (n, i) => i > 0 && (n - a[i - 1]!) * (bass[i]! - bass[i - 1]!) < 0
      );
      if (opposite.length < 2)
        return retry(
          opposite.length
            ? 'One contrary move. Find a second change where the bass moves and travel the other way.'
            : 'Find the first move in the bass and answer it in the opposite direction.'
        );
      return met(
        'You moved against the bass at least twice. Can you still follow both voices?'
      );
    }
    case 'ground': {
      const moves = a.slice(1).map((n, i) => n - a[i]!);
      const miss = moves.findIndex((n) => Math.abs(n) !== 1 && Math.abs(n) !== 2);
      if (miss >= 0)
        return retry(
          'On change ' + (miss + 2) + ', move one or two semitones from the previous key.'
        );
      if (moves.filter((m, i) => i && m * moves[i - 1]! < 0).length < 2)
        return retry('The steps connect. Now change direction at least twice.');
      return met(
        'The steps and turns are there. Can you hear the bass underneath each turn?'
      );
    }
    case 'bass': {
      if (a[2] !== goal || last !== goal)
        return retry(
          'Land on ' + p.names.at(-1) + ' at change 3 and again on the last chord.'
        );
      const approach = a[2] - a[1]!;
      if (Math.abs(approach) !== 1)
        return retry(
          'Put the second bass note right beside your first home note, one semitone away.'
        );
      if (closing !== -approach)
        return retry(
          'Approach the last chord by semitone from ' +
            (approach > 0 ? 'above.' : 'below.')
        );
      return met(
        'Both bass approaches land. Which one makes the guide tones sound more tense?'
      );
    }
    case 'mirror':
      if (opening <= 0) return retry('Make your second note higher than your first.');
      if (last !== goal) return retry(arrival);
      if (closing !== -opening)
        return retry(
          'Your rise spans ' +
            opening +
            (opening === 1 ? ' semitone.' : ' semitones.') +
            ' Fall that far into the ending.'
        );
      return met(
        'The closing fall mirrors the opening rise. Is the connection easy to hear?'
      );
    case 'return':
      if (opening === 0) return retry('Use two different pitches for the opening hook.');
      if (a[3] === first || a[4]! - a[3]! !== opening)
        return retry(
          'At change 4, start on another key. Repeat the exact distance and direction of your opening.'
        );
      if (a.at(-2) !== first || last !== a[1])
        return retry(
          'Bring back your first two pitches in order, in their original octave, right at the end.'
        );
      return met(
        'The hook moves, then comes back intact. Could a dancer anticipate the return?'
      );
    default:
      throw new RangeError('Unknown brief ' + brief.id);
  }
}
