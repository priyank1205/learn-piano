import { crossRhythm, pitch } from '../curriculum/patterns.ts';
import type { CourseId } from '../song/course/plan.ts';
import { pattern, type Exercise, type Guide, type Hand } from './music.ts';

export type Transfer = {
  song: CourseId;
  bar: number;
  side?: 'left' | 'right';
  goal: string;
};
type Study = {
  id: string;
  title: string;
  focus: string;
  check: string;
  exercise: Exercise;
  pulse: string;
  pivot: number;
};
type Unit = {
  title: string;
  why: string;
  move: string;
  reset: string;
  prepare: string;
  project: Transfer;
  studies: [Study, Study, Study];
};
export type Studio = { unit: Unit; stage: number; study: Study };
export const phases = ['Find the movement', 'Change the pattern', 'Put it together'];

function study(
  id: string,
  title: string,
  focus: string,
  check: string,
  hand: Hand,
  bpm: number,
  division: number,
  notes: string,
  fingers: string,
  pivot: number
): Study {
  return {
    id,
    title,
    focus,
    check,
    exercise: { ...pattern(hand, notes, fingers, bpm, division), subdivision: division },
    pulse: division + ' per beat',
    pivot,
  };
}

// Compose both streams on one grid. Finger assignments describe the written
// parts. Physical MIDI events are still graded as a single pitch sequence.
function weave(
  r: number,
  l: number,
  bpm: number,
  high: string,
  low: string,
  rh: string,
  lh: string
): Exercise {
  const music = crossRhythm(r, l, bpm);
  const upper = high.split(' ').map(pitch),
    lower = low.split(' ').map(pitch);
  const fingers: Guide[] = [];
  let i = 0,
    j = 0;
  const steps = music.steps.map((s) => {
    const keys: number[] = [],
      g: Guide = {};
    if (s.keys.includes(48)) {
      keys.push(lower[i % lower.length]!);
      g.left = lh[i % lh.length];
      i++;
    }
    if (s.keys.includes(60)) {
      keys.push(upper[j % upper.length]!);
      g.right = rh[j % rh.length];
      j++;
    }
    fingers.push(g);
    return { at: s.at, keys };
  });
  return { ...music, steps, fingers, hand: 'Both', subdivision: { right: r, left: l } };
}

export const advanced: Unit[] = [
  {
    title: 'Repetition & trills',
    why: 'A repeated key needs time to rise. That tiny release also gives the next finger a place to land.',
    move: 'Play one note and feel the key return. Change fingers on the same spot. Add the next note only when the return feels effortless.',
    reset:
      'Leave out every second attack. Restore it without changing the pace of the first finger.',
    prepare: 'change-finger',
    project: {
      song: 'fur-elise',
      bar: 81,
      goal: 'Keep all six low As clear beneath the arrival of the right hand. Listen for the last two releases.',
    },
    studies: [
      study(
        'relay',
        'Pass one key between fingers',
        'Let 4, 3, 2 and 1 take turns on E. Use the empty beat to let your hand settle.',
        'Did the fourth note speak as clearly as the first?',
        'Right',
        84,
        4,
        'E4 E4 E4 E4 _ _ _ _ F4 F4 F4 F4 _ _ _ _ E4 E4 E4 E4 _ _ _ _',
        '432143214321',
        3
      ),
      study(
        'trill-exit',
        'Give the trill an exit',
        'Learn the last four sounds first. Alternate D and E, then let the line fall to C.',
        'Could you choose exactly when to leave the trill?',
        'Right',
        96,
        4,
        'D4 E4 D4 E4 D4 E4 D4 C4 _ _ _ _ E4 F4 E4 F4 E4 F4 E4 D4',
        '2323232134343432',
        6
      ),
      study(
        'bass-motor',
        'Six repeated notes under a melody',
        'Group the low As in threes. Add the upper line only after you can hear both groups.',
        'Did the left hand keep moving when the melody changed?',
        'Both',
        86,
        3,
        'A2+A4 A2 A2 A2 A2 A2 A2+B4 A2 A2 A2+C5 A2 A2 A2+B4 A2 A2 A2+A4 A2 A2',
        '3/1 2/ 1/ 3/ 2/ 1/ 3/2 2/ 1/ 3/3 2/ 1/ 3/2 2/ 1/ 3/1 2/ 1/',
        6
      ),
    ],
  },
  {
    title: 'Leaps & stride',
    why: 'Looking at the landing while the previous note sounds gives the hand time to travel.',
    move: 'Locate the far key first. Return to the bass, release it and touch the far key silently. Add sound after two easy landings.',
    reset:
      'Drop the chord to its bottom note. Make that trip calmly, then replace the other fingers.',
    prepare: 'jump',
    project: {
      song: 'gymnopedie',
      bar: 5,
      side: 'left',
      goal: 'Travel from low G to the B, D and F♯ chord. Arrive together without delaying the second beat.',
    },
    studies: [
      study(
        'sight-land',
        'Find the far key',
        'Let the bass go before travelling. Look at the upper key before your hand leaves.',
        'Did you touch each landing before making a sound?',
        'Left',
        72,
        2,
        'G2 B3 _ _ D2 A3 _ _ G2 B3 D2 A3 G2 B3 _ _',
        '5151515151',
        3
      ),
      study(
        'stride-shell',
        'Land a chord after the leap',
        'Aim your little finger at the bottom of each chord. Let all three keys go together before the next bass.',
        'Could you move without keeping the chord shape in the air?',
        'Left',
        84,
        2,
        'G2 B3+D4+F#4 D2 A3+C#4+F#4 G2 B3+D4+F#4 D2 A3+C#4+F#4',
        '5 531 5 531 5 531 5 531',
        3
      ),
      study(
        'stride-song',
        'Keep singing over the stride',
        'Hum the upper line as you travel. Start each chord under the melody with one clear attack.',
        'Did the melody keep its own pulse over the jumps?',
        'Both',
        92,
        2,
        'G2+G4 B3+D4+F#4+A4 D2+B4 A3+C#4+F#4+A4 G2+G4 B3+D4+F#4+B4 D2+A4 A3+C#4+F#4+G4',
        '5/1 531/2 5/3 531/2 5/1 531/3 5/2 531/1',
        3
      ),
    ],
  },
  {
    title: 'Double notes',
    why: 'A pair of notes is two moving lines. Hearing either one alone gives both fingers a clear destination.',
    move: 'Trace the top line first. Play the lower line on its own. Rest both fingertips on each new pair, then play together.',
    reset:
      'Choose one pair and its neighbour. If the span feels too wide, play one line at a time.',
    prepare: 'thirds',
    project: {
      song: 'fur-elise',
      bar: 92,
      goal: 'Land D and F together over the repeated A. Hear both notes of the third when it returns.',
    },
    studies: [
      study(
        'third-shift',
        'Shift a chromatic third',
        'Keep the top line moving in half steps. Release both fingers for the position change.',
        'Did either note arrive early at the black keys?',
        'Right',
        70,
        2,
        'C4+E4 Db4+F4 D4+F#4 Eb4+G4 E4+G#4 Eb4+G4 D4+F#4 Db4+F4 C4+E4',
        '13 24 13 24 13 24 13 24 13',
        4
      ),
      study(
        'sixth-chain',
        'Carry a line in sixths',
        'Release each pair, then let the whole hand move sideways. Follow the upper line with your ear.',
        'Did the lower note stay with its partner without a stretch?',
        'Right',
        76,
        2,
        'C4+A4 D4+B4 E4+C5 F4+D5 G4+E5 F4+D5 E4+C5 D4+B4 C4+A4',
        '15 15 15 15 15 15 15 15 15',
        3
      ),
      study(
        'third-run',
        'Thread thirds over a bass',
        'Prepare the first two thirds as a pair of shapes. Play four upper changes to each bass note.',
        'Could you hear a continuous upper line and a separate bass?',
        'Both',
        72,
        4,
        'C3+C4+E4 D4+F4 E4+G4 F4+A4 G2+G4+B4 F4+A4 E4+G4 D4+F4 C3+C4+E4 _ _ _',
        '1/13 /24 /35 /13 5/24 /13 /35 /24 1/13',
        3
      ),
    ],
  },
  {
    title: 'Octaves & tremolo',
    why: 'The two edges of an octave can share one pulse. Practise the travel first and choose a span that feels easy.',
    move: 'Trace the lower line. Release before travelling to the top. Try the two hands together if a single hand cannot span the octave comfortably.',
    reset:
      'Play the outer notes in succession or divide them between hands. Never force a stretch.',
    prepare: 'alternating',
    project: {
      song: 'fur-elise',
      bar: 35,
      goal: 'Listen for the echo between the two Es an octave apart. Keep a pulse as the hands exchange notes.',
    },
    studies: [
      study(
        'tremolo',
        'Balance a tremolo',
        'Alternate the outer notes in short groups. Let the hand turn slightly with the movement, then release in the gap.',
        'Could you stop immediately without holding the hand rigid?',
        'Right',
        88,
        4,
        'C4 G4 C4 G4 _ _ _ _ D4 A4 D4 A4 _ _ _ _ E4 B4 E4 B4 E4 B4 E4 B4',
        '1515151515151515',
        8
      ),
      study(
        'octave-travel',
        'Move through broken octaves',
        'Look at the next lower note each time you reach the top. Let one key come up as you travel to the other.',
        'Were the changes of position as even as the repeated pairs?',
        'Right',
        80,
        4,
        'C4 C5 D4 D5 E4 E5 F4 F5 G4 G5 F4 F5 E4 E5 D4 D5 C4 C5 _ _',
        '151515151515151515',
        8
      ),
      study(
        'octave-line',
        'Play a moving octave line',
        'Share the span between hands. Match the two attacks, release, then find the next pair. A single-hand version is optional in the practice tools.',
        'Could you hear a single attack on every pair and let it go immediately?',
        'Both',
        102,
        2,
        'C4+C5 D4+D5 E4+E5 F4+F5 G4+G5 _ G4+G5 F4+F5 E4+E5 D4+D5 C4+C5 _',
        '5/1 4/2 3/3 2/4 1/5 1/5 2/4 3/3 4/2 5/1',
        4
      ),
    ],
  },

  {
    title: 'Chord changes',
    why: 'When a chord repeats, the fingers can stay close. When one voice moves, prepare that one change before the whole chord sounds.',
    move: 'Find two shapes silently. Sing just the moving voice, then put it back into the chord. Release between attacks.',
    reset:
      'Play the outer pair only. Add the middle note after the two edges land together.',
    prepare: 'invert',
    project: {
      song: 'prelude-in-e-minor',
      bar: 2,
      side: 'left',
      goal: 'Follow E moving down to D♯ above the repeated F♯ and A. Keep the three notes aligned.',
    },
    studies: [
      study(
        'chord-return',
        'Release a repeated chord',
        'Leave the fingertips at the surface as the keys come up. Listen for one sound each time.',
        'Did all three keys return before you played again?',
        'Left',
        88,
        2,
        'G3+B3+E4 G3+B3+E4 G3+B3+E4 _ F#3+A3+E4 F#3+A3+E4 F#3+A3+E4 _',
        '531 531 531 531 531 531',
        4
      ),
      study(
        'chord-voice',
        'Follow one moving voice',
        'Keep F♯ and A in mind. Sing E, D♯ and D as the outer fingers find each new shape.',
        'Could you follow the changing note inside the repeated sound?',
        'Left',
        94,
        2,
        'F#3+A3+E4 F#3+A3+E4 F#3+A3+D#4 F#3+A3+D#4 F#3+A3+D4 F#3+A3+D4 F#3+A3+D#4 F#3+A3+E4',
        '531 531 531 531 531 531 531 531',
        2
      ),
      study(
        'chord-duet',
        'Move chords under the tune',
        'Listen for four left-hand chords to each upper note. Bring the melody forward by ear on your instrument.',
        'Did the harmony stay together when you listened to the melody?',
        'Both',
        100,
        2,
        'G3+B3+E4+B4 G3+B3+E4 G3+B3+E4 G3+B3+E4 F#3+A3+E4+C5 F#3+A3+E4 F#3+A3+D#4 F#3+A3+D#4 G3+B3+E4+B4 _',
        '531/2 531/ 531/ 531/ 531/3 531/ 531/ 531/ 531/2',
        6
      ),
    ],
  },
  {
    title: 'Wide arpeggios',
    why: 'A long arpeggio repeats a small shape in a new position. Plan the landing just beyond the thumb.',
    move: 'Begin on the arrival note. Add the preceding two notes and let the hand travel between positions before playing the next group.',
    reset:
      'Leave a breath at each turn. Shorten the breath gradually and listen for an even pulse.',
    prepare: 'sweep',
    project: {
      song: 'fur-elise',
      bar: 100,
      side: 'right',
      goal: 'Join the two rising groups of A, C and E. Keep the pulse steady through the high turn.',
    },
    studies: [
      study(
        'dominant-sweep',
        'Connect dominant sevenths',
        'Think G, B, D, F as one shape. Carry the thumb to the next G after finger 4.',
        'Was the crossing as quiet as the beginning of the group?',
        'Right',
        82,
        4,
        'G3 B3 D4 F4 G4 B4 D5 F5 G5 F5 D5 B4 G4 F4 D4 B3 G3',
        '12341234543214321',
        4
      ),
      study(
        'diminished-sweep',
        'Turn through diminished sevenths',
        'Listen for the equal gaps. Find each new B before you release the A♭.',
        'Could you start at the middle B in either direction?',
        'Right',
        90,
        4,
        'B3 D4 F4 Ab4 B4 D5 F5 Ab5 B5 Ab5 F5 D5 B4 Ab4 F4 D4 B3',
        '12341234543214321',
        8
      ),
      study(
        'high-turn',
        'Join two rising flights',
        'Aim for the highest E in each group of six. Hear the three descending notes before you begin the next climb.',
        'Did each thumb arrive without lengthening the previous note?',
        'Right',
        108,
        3,
        'A3 C4 E4 A4 C5 E5 D5 C5 B4 A4 C5 E5 A5 C6 E6 D6 C6 B5',
        '123135432123135432',
        9
      ),
    ],
  },
  {
    title: 'Polyrhythms',
    why: 'Two independent pulses can share a downbeat. The distance between their attacks changes even when each hand is steady.',
    move: 'Tap each rhythm alone. Sing one rhythm as you tap the other. Bring the hands together for just one cycle, then rest.',
    reset:
      'Keep only the shared downbeats. Restore one hand, then the first two attacks of the other.',
    prepare: 'three-two',
    project: {
      song: 'arabesque',
      bar: 24,
      goal: 'Keep the left-hand run flowing as the right hand changes from F to E. Listen for the shared landing.',
    },
    studies: [
      {
        id: 'moving-three-two',
        title: 'Move through three against two',
        pulse: '3 against 2',
        pivot: 4,
        focus:
          'Three right-hand notes fit over two left-hand notes. Both start, then right, left, right.',
        check: 'Could you sing the three while listening to the two?',
        exercise: weave(3, 2, 64, 'C4 E4 G4', 'C3 G3', '135', '51'),
      },
      {
        id: 'moving-four-three',
        title: 'Layer a scale over triplets',
        pulse: '4 against 3',
        pivot: 6,
        focus:
          'Play four rising notes against a three-note broken chord. Hear the two hands meet at each new beat.',
        check: 'Did each part stay even through the meeting point?',
        exercise: weave(
          4,
          3,
          54,
          'C4 D4 E4 F4 G4 F4 E4 D4',
          'C3 E3 G3',
          '12345432',
          '531'
        ),
      },
      {
        id: 'five-four',
        title: 'Balance five against four',
        pulse: '5 against 4',
        pivot: 8,
        focus:
          'Fit five right-hand notes over four in the left. Start together, then alternate right and left, ending on the right.',
        check: 'Can you follow either line without losing the other pulse?',
        exercise: weave(
          5,
          4,
          40,
          'C4 D4 E4 F4 G4 G4 F4 E4 D4 C4',
          'C3 E3 G3 E3',
          '1234554321',
          '5313'
        ),
      },
    ],
  },
  {
    title: 'Concert studies',
    why: 'A long passage becomes reliable when you can begin inside it and carry the beat from one texture to another.',
    move: 'Begin with the new pattern. Add the final two notes of the previous pattern and listen across the join. Change the starting point on each pass.',
    reset:
      'Restart on the far side of the join. Work back by one short group and reconnect at a comfortable pace.',
    prepare: 'elise-flight',
    project: {
      song: 'fur-elise',
      bar: 99,
      goal: 'Let the low A start the climb. Fit the returning left chord under the descent and keep the groups of three moving.',
    },
    studies: [
      study(
        'overpass',
        'Cross hands for the echo',
        'Play C, E, G with the right hand. Let the left travel above it for the high C. Clear the way before the right hand continues.',
        'Did each hand have a clear path before the next sound?',
        'Both',
        78,
        4,
        'C4 E4 G4 C5 G4 E4 C4 _ D4 F4 A4 D5 A4 F4 D4 _',
        '/1 /3 /5 2/ /5 /3 /1 /1 /3 /5 2/ /5 /3 /1',
        3
      ),
      study(
        'toccata',
        'From a run into chords',
        'Play the single line into the first pair. Stop there once, then add the next three pairs on the same beat.',
        'Could you change from single notes to pairs without an extra pause?',
        'Right',
        84,
        4,
        'C4 D4 E4 F4 G4+B4 F4+A4 E4+G4 D4+F4 C4 E4 G4 C5 G4+B4 F4+A4 E4+G4 D4+F4 C4+E4 _ _ _',
        '1 2 3 4 35 24 13 24 1 2 3 5 35 24 13 24 13',
        4
      ),
      study(
        'concert-arc',
        'Keep the line through three textures',
        'Start with repeated bass notes. Trade them for a rising arpeggio, then return through the pairs. Plan each new bass before it arrives.',
        'Could you restart at either change and still hear one musical line?',
        'Both',
        96,
        3,
        'A2+A4 A2 A2 A2+B4 A2 A2 A2+C5 A2 A2 A2+B4 A2 A2 A2+A3 C4 E4 A4 C5 E5 A3+C4+E4+D5 C5 B4 A3+C4+E4+A4 _ _ D3+D4+F4 E4+G4 F4+A4 E3+E4+G#4 D4+F4 C4+E4 A2+A3+C4+E4 _ _',
        '3/1 2/ 1/ 3/2 2/ 1/ 3/3 2/ 1/ 3/2 2/ 1/ 5/1 /2 /3 /1 /3 /5 531/4 /3 /2 531/1 5/13 /24 /35 4/24 /13 /24 5/135',
        12
      ),
    ],
  },
];
