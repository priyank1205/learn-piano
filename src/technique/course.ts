import { crossRhythm } from '../curriculum/patterns.ts';
import { advanced, type Transfer, type Studio } from './advanced.ts';
import {
  build,
  defaults,
  pattern,
  readOptions,
  rootsFor,
  patternId,
  handLabel,
  type Options,
  type Exercise,
} from './music.ts';

export const chapters = [
  ['First touch', 'Sit comfortably, find each thumb and release each key.'],
  ['Five fingers', 'Keep the hand free as you change fingers and direction.'],
  [
    'Connection & release',
    'Hear the difference between joining, separating and repeating.',
  ],
  ['Thumb turns', 'Move across an octave and change position in both directions.'],
  ['Shapes & distance', 'Carry an arpeggio, change chord shapes and land a leap.'],
  ['Independent hands', 'Combine two parts and stay steady as the fingers change.'],
  ['Speed & control', 'Play in groups, turn a trill and follow the black keys.'],
  ['Advanced coordination', 'Shift double notes and layer contrasting rhythms.'],
  ['Virtuoso studies', 'Join fast groups and apply them in a performance.'],
  ...advanced.map((u) => [u.title, u.why] as const),
] as const;
const baseChapters = chapters.length - advanced.length;
export const projects: Transfer[] = [
  {
    song: 'fur-elise',
    bar: 1,
    side: 'right',
    goal: 'Find E5 and D♯5. Play the first two notes with fingers 5 and 4, then let both keys go.',
  },
  {
    song: 'fur-elise',
    bar: 1,
    side: 'right',
    goal: 'Keep the fourth finger close to D♯ as you alternate with E. Listen for five even notes.',
  },
  {
    song: 'fur-elise',
    bar: 81,
    side: 'left',
    goal: 'Find six low As. Let each key rise so the next note speaks.',
  },
  {
    song: 'sonatina-in-c',
    bar: 1,
    side: 'right',
    goal: 'Find the opening C and E, then move the hand towards G before the leap.',
  },
  {
    song: 'fur-elise',
    bar: 2,
    side: 'left',
    goal: 'Look for A, E and the upper A. Move across the keys without holding the span.',
  },
  {
    song: 'prelude-in-c',
    bar: 1,
    goal: 'Hear the bass, then let the right hand take over the broken chord without a break in the pulse.',
  },
  {
    song: 'fur-elise',
    bar: 102,
    side: 'right',
    goal: 'Take the chromatic descent three notes at a time. Prepare the next white key early.',
  },
  {
    song: 'fur-elise',
    bar: 81,
    goal: 'Keep the left hand steady through six As while the right hand lands above them.',
  },
  {
    song: 'fur-elise',
    bar: 99,
    side: 'right',
    goal: 'Play the rising A minor pattern in groups of three. Join the groups, then listen to a full take.',
  },
  ...advanced.map((u) => u.project),
];
export interface Lesson {
  studio?: Studio;
  id: string;
  chapter: number;
  title: string;
  focus: string;
  check: string;
  exercise: Exercise;
  options?: Options;
}
const scale = (
  root: string,
  hand: Options['hand'],
  bpm: number,
  octaves: 1 | 2 = 1,
  division: 1 | 2 | 4 = 2,
  family: Options['family'] = 'Major scale'
) => build({ root, hand, octaves, division, family }, bpm);
function cross(r: number, l: number, bpm: number): Exercise {
  const music = crossRhythm(r, l, bpm);
  return {
    ...music,
    hand: 'Both',
    subdivision: { right: r, left: l },
    fingers: music.steps.map((st) => ({
      left: st.keys.includes(48) ? '3' : undefined,
      right: st.keys.includes(60) ? '3' : undefined,
    })),
  };
}
const study = (
  chapter: number,
  id: string,
  title: string,
  focus: string,
  check: string,
  exercise: Exercise
): Lesson => ({ chapter, id, title, focus, check, exercise });
const R = 'Right',
  L = 'Left',
  B = 'Both';
export const lessons: Lesson[] = [
  study(
    0,
    'first-touch',
    'One key, then release',
    'Find the pair of black keys near the middle. Play the white key just to their left three times with your right thumb.',
    'Let the key come all the way back up. Did your shoulder stay easy?',
    pattern(R, 'C4 C4 C4', '111')
  ),
  study(
    0,
    'left-thumb',
    'Meet your left thumb',
    'Find the white key just below middle C. Let your left thumb play that B.',
    'Lift the thumb between notes. Could the other fingers rest?',
    pattern(L, 'B3 B3 B3', '111')
  ),
  study(
    0,
    'walking',
    'Take three steps',
    'Thumb, index, middle. Let the hand rest over three neighbouring keys.',
    'Could the last finger let go as the next one played?',
    pattern(R, 'C4 D4 E4 D4 C4', '12321')
  ),
  study(
    0,
    'mirror',
    'Mirror the walk',
    'Start one key below middle C. Move left from the thumb and back.',
    'Did your wrist stay free as you changed direction?',
    pattern(L, 'B3 A3 G3 A3 B3', '12321')
  ),

  study(
    1,
    'five-right',
    'Open to five notes',
    'Give each finger a white key, starting with your thumb on C.',
    'Can you reach G without pushing the other fingers down?',
    pattern(R, 'C4 D4 E4 F4 G4 F4 E4 D4 C4', '123454321', 54)
  ),
  study(
    1,
    'five-left',
    'Bring in the left hand',
    'Left little finger on C3, thumb on G3. Follow the hand towards the thumb.',
    'Did the fourth finger move without the hand gripping?',
    pattern(L, 'C3 D3 E3 F3 G3 F3 E3 D3 C3', '543212345', 54)
  ),
  study(
    1,
    'skips',
    'Leave a key between',
    'Skip from C to E, then from D to F. Let the finger in between stay quiet.',
    'Could the middle finger move independently?',
    pattern(R, 'C4 E4 D4 F4 E4 G4 E4 C4', '13243531', 60)
  ),
  study(
    1,
    'elise',
    'The Für Elise turn',
    'Rest fingers 5 and 4 over E5 and D♯5. Rock gently between them.',
    'Did both notes sound evenly without pressing harder?',
    pattern(R, 'E5 D#5 E5 D#5 E5', '54545', 60, 2)
  ),

  study(
    2,
    'join',
    'Connect two fingers',
    'Release each key just after its neighbour begins. Listen for a continuous line.',
    'Could you hear one line without the notes blurring?',
    pattern(R, 'C4 D4 E4 F4 G4 F4 E4 D4 C4', '123454321', 60, 1, 'joined')
  ),
  study(
    2,
    'join-left',
    'A smooth left hand',
    'Play down from G3. Listen to the join between your ring and little fingers.',
    'Did a gap appear when the direction changed?',
    pattern(L, 'G3 F3 E3 D3 C3 D3 E3 F3 G3', '123454321', 60, 1, 'joined')
  ),
  study(
    2,
    'bounce',
    'Short, light notes',
    'Let each key up before the next one. Aim for a little less than half the space.',
    'Did you hear silence between every pair?',
    pattern(R, 'C4 D4 E4 F4 G4 F4 E4 D4 C4', '123454321', 80, 2, 'short')
  ),
  study(
    2,
    'repeat',
    'Reset a repeated note',
    'Let the A spring back each time. Use one easy finger before trying a change.',
    'Could you let the key return without lifting the whole arm?',
    pattern(L, 'A2 A2 A2 A2 A2 A2', '333333', 68, 2)
  ),

  study(
    3,
    'pass',
    'Pass the thumb',
    'Move your hand gently to the right as finger 3 plays E. Bring the thumb to F.',
    'Could you return from F to E without a twist?',
    pattern(R, 'D4 E4 F4 G4 F4 E4 D4', '2312132', 56)
  ),
  study(
    3,
    'cross',
    'Cross over the thumb',
    'Move right with the left hand. Bring finger 3 over your thumb from G to A.',
    'Can the forearm follow the hand through the turn?',
    pattern(L, 'F3 G3 A3 B3 A3 G3 F3', '2132312', 56)
  ),
  study(
    3,
    'c-right',
    'One octave up and back',
    'Think in two groups. C to E, then thumb on F through to the upper C.',
    'Did the pulse stay even through both turns?',
    scale('C', R, 60, 1, 1)
  ),
  study(
    3,
    'c-left',
    'Change direction smoothly',
    'Start with left 5. Travel to the thumb, then bring finger 3 to A.',
    'Can you anticipate the next turn before you hear it?',
    scale('C', L, 60, 1, 1)
  ),

  study(
    4,
    'broken',
    'Unfold a chord',
    'Play one note at a time. Let the arm follow the hand up the broken chord.',
    'Could you let the first note go before travelling to the last?',
    scale('C', R, 64, 1, 2, 'Major arpeggio')
  ),
  study(
    4,
    'bass',
    'Travel with the bass',
    'Find low A, E and the next A. Let go of each key as you move.',
    'Could you move to the octave without holding a stretch?',
    pattern(L, 'A2 E3 A3 _ E2 E3 G#3 _', '521521', 64, 2)
  ),
  study(
    4,
    'invert',
    'Change chord shapes',
    'Keep the common notes in sight. Prepare the next shape above the keys before you land.',
    'Did the notes sound together and release together?',
    pattern(R, 'C4+E4+G4 E4+G4+C5 G4+C5+E5 E4+G4+C5 C4+E4+G4', '135 125 135 125 135', 52)
  ),
  study(
    4,
    'jump',
    'Land a leap',
    'Look at the destination first. Release and move the whole hand during the rest.',
    'Did you arrive over the key before pressing it?',
    pattern(L, 'C3 _ C4 _ G2 _ G3 _ A2 _ A3 _ C3 _', '5151515', 72, 2)
  ),

  study(
    5,
    'parallel',
    'One scale, two hands',
    'Start an octave apart. Both middle fingers meet on E, then the right thumb turns.',
    'Did the hands land together through each turn?',
    scale('C', B, 60)
  ),
  study(
    5,
    'minor',
    'Hear the raised seventh',
    'Play A harmonic minor. Prepare G♯ before returning to A.',
    'Did the hands stay together at the black key?',
    scale('A', B, 68, 1, 2, 'Harmonic minor')
  ),
  study(
    5,
    'alberti',
    'Keep a moving bass',
    'Play low, high, middle, high with the left hand. Add the high line every other note.',
    'Can you follow the upper line while the bass keeps moving?',
    pattern(
      B,
      'C3+E4 G3 E3+F4 G3 C3+G4 G3 E3+E4 G3',
      '5/3 1/ 3/4 1/ 5/5 1/ 3/3 1/',
      66,
      2
    )
  ),
  study(
    5,
    'contrary',
    'Move apart and return',
    'Open in opposite directions from B3 and C4. Let both little fingers land together.',
    'Did you have room for both thumbs at the return?',
    pattern(
      B,
      'B3+C4 A3+D4 G3+E4 F3+F4 E3+G4 F3+F4 G3+E4 A3+D4 B3+C4',
      '1/1 2/2 3/3 4/4 5/5 4/4 3/3 2/2 1/1',
      72,
      2
    )
  ),

  study(
    6,
    'bursts',
    'Fast notes in small groups',
    'Play four quick notes. Use the empty beat to release and prepare the next group.',
    'Were the last two notes as clear as the first two?',
    pattern(
      R,
      'C4 D4 E4 F4 _ _ _ _ D4 E4 F4 G4 _ _ _ _ G4 F4 E4 D4 _ _ _ _',
      '123423455432',
      64,
      4
    )
  ),
  study(
    6,
    'trill',
    'Turn a short trill',
    'Alternate lightly between two neighbouring keys. Finish on the lower key and release.',
    'Could you stop exactly where you intended?',
    pattern(R, 'D4 E4 D4 E4 D4 _ _ _ D4 E4 D4 E4 D4 E4 D4 _', '232322323232', 76, 4)
  ),
  study(
    6,
    'change-finger',
    'Change fingers on one key',
    'Play E with 3, 2, 1. Give the key time to rise before the next finger arrives.',
    'Did each finger leave space for its neighbour?',
    pattern(R, 'E4 E4 E4 _ E4 E4 E4 _ E4 E4 E4 _', '321321321', 72, 4)
  ),
  study(
    6,
    'chromatic',
    'Descend by half steps',
    'Use 3 on the black keys. Look ahead to F and E, the two adjacent whites.',
    'Was the change from F to E as even as the other steps?',
    pattern(R, 'Bb6 A6 Ab6 G6 Gb6 F6 E6 Eb6 D6 Db6 C6 B5 Bb5', '3131321313213', 68, 4)
  ),

  study(
    7,
    'thirds',
    'Pairs of thirds',
    'Play each pair with a small release. Shift the hand to the next pair as a unit.',
    'Did both notes of each pair begin together?',
    pattern(
      R,
      'C4+E4 D4+F4 E4+G4 F4+A4 G4+B4 F4+A4 E4+G4 D4+F4 C4+E4',
      '13 24 35 13 24 13 35 24 13',
      68,
      2
    )
  ),
  study(
    7,
    'sixths',
    'Moving sixths',
    'Prepare each pair separately. If the span is uncomfortable, revisit thirds instead.',
    'Could you release the whole shape between landings?',
    pattern(L, 'C3+A3 D3+B3 E3+C4 F3+D4 E3+C4 D3+B3 C3+A3', '51 51 51 51 51 51 51', 54)
  ),
  study(
    7,
    'three-two',
    'Three against two',
    'Both together, right, left, right. Count one complete pattern per click.',
    'Can you hear two steady pulses inside the three?',
    cross(3, 2, 48)
  ),
  study(
    7,
    'four-three',
    'Four against three',
    'Learn one beat at your own pace first. Both hands meet only at the start of each beat.',
    'Can you keep the three even while listening to the four?',
    cross(4, 3, 44)
  ),

  study(
    8,
    'two-octaves',
    'Cross two octaves',
    'Travel towards the next thumb before each crossing. The middle octave is a waypoint.',
    'Did the speed stay steady at the middle tonic?',
    scale('D', B, 92, 2, 4)
  ),
  study(
    8,
    'sweep',
    'Sweep through A minor',
    'Follow the changing positions of each thumb. Release each group before reaching for the next.',
    'Could the hands travel without holding their widest shape?',
    scale('A', B, 84, 2, 4, 'Minor arpeggio')
  ),
  study(
    8,
    'alternating',
    'Alternate across an octave',
    'Move from the low note to the high one, one key at a time. Keep the hand loose between positions.',
    'Can you stop after any group without having to unwind?',
    pattern(
      R,
      'C4 C5 C4 C5 _ _ _ _ D4 D5 D4 D5 _ _ _ _ E4 E5 E4 E5 _ _ _ _',
      '151515151515',
      66,
      4
    )
  ),
  study(
    8,
    'elise-flight',
    'Join the rising groups',
    'Play the climb from Für Elise. Move after the first three notes, then shape the descent.',
    'Did the thumb change interrupt the groups of three?',
    pattern(R, 'A3 C4 E4 A4 C5 E5 D5 C5 B4', '123135432', 96, 3)
  ),
  ...advanced.flatMap((unit, i) =>
    unit.studies.map((s, stage) => ({
      ...s,
      chapter: baseChapters + i,
      studio: { unit, stage, study: s },
    }))
  ),
];
export function lab(o: Options = defaults): Lesson {
  const exercise = build(o);
  return {
    id: patternId(o),
    chapter: -1,
    title: exercise.title,
    exercise,
    options: o,
    focus: o.family.endsWith('arpeggio')
      ? 'Play one note at a time. Let the hand travel to the next position.'
      : 'Look ahead to each thumb turn. Keep the notes either side evenly spaced.',
    check: 'Could you play the turns as freely in both directions?',
  };
}
export function byId(id: string | null | undefined) {
  if (!id) return;
  const o = readOptions(id);
  return o ? lab(o) : lessons.find((l) => l.id === id);
}
export const url = (l: Lesson) => '#/technique?lesson=' + encodeURIComponent(l.id);
export const detail = (l: Lesson) =>
  handLabel(l.exercise.hand) +
  (l.options
    ? ' · ' +
      l.options.octaves +
      (l.options.octaves === 1 ? ' octave' : ' octaves') +
      ' · ' +
      l.options.division +
      ' per beat'
    : '');

const movement = [
  'Rest your fingertips on the keys. Find the starting note without sounding it. Play once, then feel the key come back up.',
  'Place your five fingers over neighbouring white keys. Try just the first two notes. Keep the other fingers near the surface.',
  'Compare two notes with a space between them and the same pair connected. Listen to the instant the first key comes up. Leave the pedal off.',
  'Find the two notes either side of the turn. Try the second position by itself, then approach it from one note away.',
  'Find the landing first. Release, move back to the starting position, then travel to the landing again. Let go of any shape you cannot hold easily.',
  'Trace each part separately. Tap the shared beats with both hands, then fill in the notes between them.',
  'Start with just two notes and a rest. Move the starting point by one note each time. Join two groups only while the motion stays easy.',
  'For two rhythms, tap each part separately and find the shared downbeat. For paired notes, try the lower line by itself, then the upper line. Skip any uncomfortable span.',
  'Pick one short group. Play it once and stop over the first key of the next group. Change the stopping point before joining the groups. Ask a teacher to watch the transitions.',
];
export function movementFor(l: Lesson) {
  if (l.studio) return l.studio.unit.move;
  if (l.options)
    return l.options.family.endsWith('arpeggio') ? movement[4]! : movement[3]!;
  return movement[l.chapter]!;
}

export function nextLesson(l: Lesson, passed: ReadonlySet<string>) {
  const o = l.options;
  if (o) {
    const keys = rootsFor(o.family);
    const i = keys.indexOf(o.root);
    const root = [...keys.slice(i + 1), ...keys.slice(0, i)].find(
      (root) => !passed.has(patternId({ ...o, root }))
    );
    return root ? lab({ ...o, root }) : undefined;
  }
  const i = lessons.indexOf(l);
  return lessons.slice(i + 1).find((x) => !passed.has(x.id));
}

export function rhythm(l: Lesson) {
  if (l.studio) return l.studio.study.pulse;
  if (!l.exercise.bpm) return '';
  if (l.id === 'three-two') return '3 against 2';
  if (l.id === 'four-three') return '4 against 3';
  const division = Math.round(1 / l.exercise.steps[1]!.at);
  return division + ' per beat';
}

export function projectFor(id: string | null) {
  const lesson = byId(id);
  if (!lesson) return;
  const project = projects[lesson.chapter];
  if (!project) return;
  const { song, bar, side, goal } = project;
  return {
    goal,
    back: url(lesson),
    selection: {
      song,
      full: true,
      compact: true,
      part: side ?? 'together',
      from: bar,
      to: bar,
    } as const,
    place: { song, bar, side, full: true, compact: true },
  };
}
export type TechniqueProject = NonNullable<ReturnType<typeof projectFor>>;
