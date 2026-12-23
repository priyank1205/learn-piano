import { setPieces } from '../lesson/pieces/index.ts';
import type { SongId } from '../song/catalog.ts';
import { arpeggios, crossRhythm, line, scales, type Study } from './patterns.ts';

export const subjects = {
  play: 'Technique',
  time: 'Rhythm',
  chord: 'Harmony',
  read: 'Reading',
  ear: 'By ear',
  legato: 'Connection',
  duet: 'Two hands',
  perform: 'Performance',
};
export interface Lesson {
  id: string;
  title: string;
  kind: keyof typeof subjects;
  cue: string;
  studies: Study[];
  node?: string;
}
export interface Stage {
  id: string;
  level: string;
  /** What someone who should start here can already do. */
  fits: string;
  title: string;
  goal: string;
  lessons: Lesson[];
  pieces: SongId[];
  brief: string;
  /** The picture behind the title. The first piece’s, unless one is named. */
  art?: SongId;
  // Music that needs another pair of ears. Worth doing, never required.
  projects?: { title: string; task: string; listen: string }[];
}
const lesson = (
  id: string,
  kind: Lesson['kind'],
  title: string,
  cue: string,
  studies: Study[],
  node?: string
): Lesson => ({ id, kind, title, cue, studies, node });

// IDs and the order of variations within a lesson are stable for saved attempts.
// Each study is a small demonstration of a skill, never a whole-tree mastery claim.
export const syllabus: Stage[] = [
  {
    id: 'notes',
    level: 'Beginner',
    fits: 'New to the piano, or starting over.',
    title: 'First notes',
    goal: 'Find middle C, keep a pulse and play a phrase with three fingers.',
    lessons: [
      lesson(
        'middle-c',
        'play',
        'Find middle C',
        'Look for two black keys near the middle. Put your right thumb on the white key just to their left. Use your index finger on D and middle finger on E.',
        [line('Up and back', 'C4 D4 E4 D4 C4'), line('Start on E', 'E4 D4 C4 D4 E4')],
        'kt-geography'
      ),
      lesson(
        'four-beats',
        'time',
        'Count to four',
        'Tap middle C with your right thumb. Count one, two, three, four out loud. Leave a full beat between taps.',
        [
          line('Four even taps', 'C4 C4 C4 C4', 54),
          line('Change on three', 'C4 C4 E4 E4', 60),
        ],
        'pr-pulse-sync'
      ),
      lesson(
        'treble',
        'read',
        'Read three notes',
        'Middle C sits on a short line below the staff. D is the space just above it. E sits on the bottom line. Each filled note gets one beat.',
        [line('From the line', 'C4 D4 E4 C4'), line('A different order', 'E4 C4 D4 E4')]
      ),
      lesson(
        'direction',
        'ear',
        'Up or down?',
        'Listen first. Sing the second sound back, then find both notes. The first key is your starting point.',
        [
          line('Two sounds', 'C4 E4'),
          line('Try another', 'E4 D4'),
          line('A short answer', 'D4 C4 E4'),
        ],
        'ear-intervals-1'
      ),
      lesson(
        'first-phrase',
        'perform',
        'Play a little tune',
        'Keep fingers 1, 2 and 3 over C, D and E. Release the last note as if you were taking a breath.',
        [line('Question', 'E4 D4 C4 D4', 56), line('Answer', 'E4 D4 C4 _ C4 D4 E4 _', 60)]
      ),
    ],
    pieces: ['first-snow'],
    brief: 'Play the first two bars with your right hand. Listen for a gentle ending.',
  },
  {
    id: 'hands',
    level: 'Late beginner',
    fits: 'You can find the notes and play a short tune with each hand.',
    title: 'Both hands',
    goal: 'Read the bass clef, connect five notes and bring both hands in together.',
    lessons: [
      lesson(
        'five-fingers',
        'play',
        'Meet all five fingers',
        'Your thumb is 1 and little finger is 5. Start on C with right 1 or left 5. Give each finger its own white key.',
        [
          line('Right · 1 2 3 4 5', 'C4 D4 E4 F4 G4 F4 E4 D4 C4', 60),
          line('Left · 5 4 3 2 1', 'C3 D3 E3 F3 G3 F3 E3 D3 C3', 60),
        ]
      ),
      lesson(
        'bass',
        'read',
        'Find the bass notes',
        'The two dots surround F3. C3 sits in the second space from the bottom. Play these notes with your left hand.',
        [
          line('Bass clef', 'C3 D3 E3 F3'),
          line('Skip a space', 'G3 E3 F3 D3 C3 E3 D3 C3'),
        ]
      ),
      lesson(
        'legato',
        'legato',
        'Join the notes',
        'Overlap each pair very briefly. As the new key goes down, let the previous finger rise. Listen for gaps.',
        [
          line('Three neighbours', 'C4 D4 E4 D4 C4', 60),
          line('Five neighbours', 'C4 D4 E4 F4 G4 F4 E4 D4 C4', 60),
        ],
        'pr-legato-5finger'
      ),
      lesson(
        'echo-four',
        'ear',
        'Echo a melody',
        'Hum the whole phrase before you touch the keys. Listen for repeated notes.',
        [line('Three keys', 'C4 E4 D4 C4'), line('Five keys', 'E4 G4 G4 F4 E4')],
        'ear-melody-1'
      ),
      lesson(
        'landings',
        'duet',
        'Land together',
        'Left little finger on C3 and right thumb on middle C. Press both when two notes appear, then move the right hand alone.',
        [
          line('One landing', 'C3+C4 D4 E4 D4', 60),
          line('Two landings', 'C3+E4 E4 F4 G4 G3+G4 F4 E4 D4', 64),
        ],
        'pr-rhythm-independence'
      ),
    ],
    pieces: ['ode-to-joy'],
    brief:
      'Play the eight-bar arrangement through with both hands. Keep the pulse when the bass changes.',
  },
  {
    id: 'shapes',
    level: 'Early elementary',
    fits: 'You play simple tunes with both hands, like Ode to Joy.',
    title: 'Chords and motion',
    goal: 'Build chords, cross the thumb and feel two or three beats at a time.',
    lessons: [
      lesson(
        'triads',
        'chord',
        'Stack three notes',
        'Use right fingers 1, 3 and 5. Start on C and skip a white key between fingers. Notice how E moves down a half step for C minor.',
        [
          line('C major and minor', 'C4+E4+G4 C4+Eb4+G4 C4+E4+G4'),
          line('C, F and G major', 'C4+E4+G4 F4+A4+C5 G4+B4+D5 C4+E4+G4', 50),
        ],
        'kt-triads-root'
      ),
      lesson(
        'first-scale',
        'play',
        'Pass the thumb',
        'In the right hand, play C D E with 1 2 3, then tuck 1 under to F. Coming back, carry 3 over to E. For the left hand, go up 5 4 3 2 1 3 2 1.',
        [
          ...scales('C', 'major', 'Right', 54, 1, 1),
          ...scales('C', 'major', 'Left', 54, 1, 1),
        ],
        'kt-scales-group1'
      ),
      lesson(
        'waltz',
        'time',
        'Count in threes',
        'Play the low note with the left hand. Follow with two light right-hand chords. Say one, two, three each time.',
        [
          line('Two bars', 'C3 E4+G4 E4+G4 G3 D4+G4 D4+G4', 64, 1, 3),
          line('Moving bass', 'F3 C4+A4 C4+A4 G3 B3+G4 B3+G4 C3 C4+E4 C4+E4', 72, 1, 3),
        ],
        'pr-lh-patterns'
      ),
      lesson(
        'paired-clefs',
        'read',
        'Read vertically',
        'Read the lower note first. Find the upper note without losing the bass. Notes stacked above one another land together.',
        [
          line('Matching motion', 'C3+C4 D3+D4 E3+E4 C3+C4', 52),
          line('Opposite motion', 'C3+G4 D3+F4 E3+E4 F3+D4', 54),
        ]
      ),
      lesson(
        'hear-triads',
        'ear',
        'Hear the middle note',
        'Listen to the middle pitch. Does it stay bright or move down? Copy each whole chord.',
        [line('On C', 'C4+E4+G4 C4+Eb4+G4'), line('On D', 'D4+F4+A4 D4+F#4+A4')],
        'ear-triads'
      ),
    ],
    pieces: ['minuet-in-g'],
    brief: 'Play all eight bars of the minuet. Keep counting three through the jumps.',
  },
  {
    id: 'patterns',
    level: 'Elementary',
    fits: 'You can play the Minuet in G and change between simple chords.',
    title: 'Flow and balance',
    goal: 'Turn a chord into a flowing pattern and keep a steady bass underneath.',
    lessons: [
      lesson(
        'sharp-scales',
        'play',
        'Follow the sharps',
        'Start with the same right-hand fingering as C major. In G, find F♯ before you play. In each new key, locate its black keys first.',
        scales('G D A E', 'major', 'Right', 66),
        'kt-scales-group1'
      ),
      lesson(
        'inversions',
        'chord',
        'Turn a chord over',
        'Move the bottom note of each shape up one octave. Keep your wrist free as you move to the next position.',
        [
          line('C major', 'C4+E4+G4 E4+G4+C5 G4+C5+E5 E4+G4+C5', 56),
          line('A minor', 'A3+C4+E4 C4+E4+A4 E4+A4+C5 C4+E4+A4', 60),
        ],
        'kt-inv-maj-triads'
      ),
      lesson(
        'arp-one',
        'play',
        'Unfold the triad',
        'Play the root, third, fifth and octave separately with right fingers 1, 2, 3 and 5. Let the arm move with the hand.',
        [...arpeggios('C G F', 'M', 68), ...arpeggios('A E', 'm', 68)],
        'pr-arpeggios-1'
      ),
      lesson(
        'offbeat',
        'time',
        'Play between clicks',
        'Count one and two and. Keep saying the numbers even where a note is missing. The offbeat lands on “and”.',
        [
          line('Skip a beat', 'C4 D4 _ E4 C4 D4 _ E4', 68, 2),
          line('Bass on the beat', 'C3 G4 E3 G4 G3 E4 E3 C4', 72, 2),
        ],
        'pr-subdivisions'
      ),
      lesson(
        'broken',
        'duet',
        'Share a broken chord',
        'Begin each group with two low notes in your left hand. Let the right hand finish each rising shape twice.',
        [
          line('C major', 'C3 E3 G4 C5 E5 G4 C5 E5', 48, 4),
          line(
            'Change one shape',
            'C3 D3 A4 D5 F5 A4 D5 F5 B2 D3 G4 D5 F5 G4 D5 F5',
            54,
            4
          ),
        ],
        'pr-lh-patterns'
      ),
    ],
    pieces: ['mutopia-76'],
    brief:
      'Play the whole Minuet in G minor. Keep the left hand walking evenly under the tune.',
  },
  {
    id: 'independence',
    level: 'Late elementary',
    fits: 'You play short pieces with a moving left hand, like the Minuet in G minor.',
    title: 'Independent hands',
    goal: 'Keep one line moving while the other changes shape, rhythm or direction.',
    lessons: [
      lesson(
        'flat-scales',
        'play',
        'Travel through flat keys',
        'Find the groups of black keys first. Plan where the thumb lands on white keys. In F major use 1 2 3 4 1 2 3 4 going up.',
        scales('F Bb Eb Ab Db', 'major', 'Right', 76),
        'kt-scales-group2'
      ),
      lesson(
        'parallel',
        'duet',
        'Coordinate the turns',
        'Start an octave apart. Practise the thumb turns separately, then listen for a single attack on each pair.',
        scales('C G D', 'major', 'Both', 72),
        'pr-scales-ht'
      ),
      lesson(
        'bass-pattern',
        'duet',
        'Make the bass travel',
        'Play low, high, middle, high in the left hand. Learn that order first. Let the right hand arrive only on the numbered beats.',
        [
          line('Left hand', 'C3 G3 E3 G3 C3 G3 E3 G3', 76, 2),
          line(
            'With melody',
            'C3+E4 G3 E3+G4 G3 G2+D4 D3 B2+F4 D3 C3+E4 G3 E3+C4 G3',
            76,
            2
          ),
        ],
        'pr-alberti'
      ),
      lesson(
        'bass-by-ear',
        'ear',
        'Follow the bass',
        'Listen twice. Sing only the low line, then rebuild each pair from the bottom up.',
        [
          line('Four roots', 'C3+G4 G2+G4 A2+E4 F2+F4'),
          line('A new ending', 'D3+F4 G2+F4 C3+E4 C3+G4'),
        ],
        'ear-bass-tracking'
      ),
      lesson(
        'read-sharps',
        'read',
        'Read the accidentals',
        'A sharp raises a note one key. A flat lowers it one key. Scan the next group while playing this one.',
        [
          line('Sharps', 'D3+F#4 E3+G4 F#3+A4 G3+B4 A3+C#5 G3+B4 F#3+A4 D3+F#4', 60),
          line('Flats', 'F3+A4 G3+Bb4 A3+C5 Bb3+D5 A3+C5 G3+Bb4 F3+A4 C3+F4', 64),
        ]
      ),
    ],
    pieces: ['arabesque'],
    brief:
      'Play the full Arabesque. Keep the short chords crisp as the running notes switch hands.',
  },
  {
    id: 'fluency',
    level: 'Early intermediate · Levels 4 and 5',
    fits: 'You can play Burgmüller’s Arabesque at a steady speed.',
    title: 'Classical fluency',
    goal: 'Keep fast runs even, hear the harmony and bring out two separate melodies.',
    lessons: [
      lesson(
        'minor',
        'play',
        'Raise the seventh',
        'Contrast natural and harmonic minor. Listen to the wider gap just before the leading note in harmonic minor.',
        [
          ...scales('A D E', 'minor', 'Both', 80),
          ...scales('A D E', 'harmonic minor', 'Both', 80),
        ],
        'kt-minor-scales'
      ),
      lesson(
        'in-motion',
        'chord',
        'Move the nearest voice',
        'Hold the shape in your mind. Find which notes can stay in place across I, IV, V and I. Re-strike each full chord.',
        [
          line('C major', 'C4+E4+G4 C4+F4+A4 B3+D4+G4 C4+E4+G4', 72),
          line('G major', 'G3+B3+D4 G3+C4+E4 F#3+A3+D4 G3+B3+D4', 76),
        ],
        'kt-voice-leading'
      ),
      lesson(
        'contrary',
        'read',
        'Trace two voices',
        'Play one line while singing the other, then play both. Look ahead for notes where the parts change direction.',
        [
          line('Diverging lines', 'G3+C4 F3+D4 E3+E4 D3+F4 C3+G4 D3+E4 B2+D4 C3+C4', 70),
          line(
            'A moving inner line',
            'D3+A4 C3+B4 B2+C5 A2+D5 D3+C5 G3+B4 F#3+A4 G3+G4',
            74
          ),
        ],
        'pr-two-lines'
      ),
      lesson(
        'hearing-changes',
        'ear',
        'Recall a progression',
        'Find the lowest note of each chord, then fill in the upper voices. Notice where the sound comes to rest.',
        [
          line('Three shapes', 'C4+E4+G4 C4+F4+A4 C4+E4+G4'),
          line('Four shapes', 'C4+E4+G4 C4+E4+A4 B3+D4+G4 C4+E4+G4'),
        ],
        'ear-progressions-1'
      ),
      lesson(
        'bursts',
        'time',
        'Four notes to a beat',
        'Group each run into fours. Start slowly. Release the hand between groups before joining the full line.',
        [
          line('Ascending bursts', 'A4 B4 C5 D5 E5 _ _ _ B4 C5 D5 E5 F5 _ _ _', 60, 4),
          line(
            'Continuous run',
            'A4 B4 C5 D5 E5 F5 E5 D5 C5 B4 A4 G#4 A4 E4 A4 C5',
            72,
            4
          ),
        ],
        'pr-subdivisions'
      ),
    ],
    pieces: setPieces.fluency.map((p) => p.id),
    brief:
      'Six pieces, taught section by section. Two Baroque, two from the 1800s and two studies.',
    art: 'gymnopedie',
  },
  {
    id: 'control',
    level: 'Intermediate · Levels 6 and 7',
    fits: 'You can play Gymnopédie No. 1 from the full score.',
    title: 'Precision at speed',
    goal: 'Navigate awkward keys, split a beat in two ways and recover cleanly from leaps.',
    lessons: [
      lesson(
        'last-majors',
        'play',
        'Cross the black keys',
        'In B major, place the right thumb on B and E. In F♯ major the white keys are B and E♯, played on F. Plan both turns before starting.',
        scales('B F#', 'major', 'Both', 90, 2),
        'kt-scales-group3'
      ),
      lesson(
        'long-arp',
        'duet',
        'Travel two octaves',
        'Move sideways before the next group starts. Isolate each landing, then let the groups flow through the beat.',
        [
          ...arpeggios('C G D', 'M', 76, true, 2, 3),
          ...arpeggios('A E', 'm', 76, true, 2, 3),
        ],
        'pr-arpeggios-2'
      ),
      lesson(
        'three-two',
        'time',
        'Three against two',
        'One beat holds a whole cycle. Count six tiny slots. Both start together, the three land on 1, 3, 5 and the two on 1, 4.',
        [crossRhythm(3, 2, 46), crossRhythm(3, 2, 54, true)],
        'pr-polyrhythm'
      ),
      lesson(
        'seventh',
        'chord',
        'Resolve the seventh',
        'Turn G7 over one note at a time. In the last change, listen to the seventh F fall to E as B rises to C.',
        [
          line('G7 inversions', 'G3+B3+D4+F4 B3+D4+F4+G4 D4+F4+G4+B4 F4+G4+B4+D5', 66),
          line('A short cadence', 'C4+E4+G4 C4+F4+A4 B3+D4+F4+G4 C4+E4+G4', 76),
        ],
        'kt-dom7-inversions'
      ),
      lesson(
        'jumps',
        'perform',
        'Look before you land',
        'Move the eyes to the bass destination as the chord sounds. Travel with the arm and let the keys come to you.',
        [
          line('Bass alone', 'C2 E3+G3 C2 E3+G3 G2 D3+F3 G2 D3+F3', 76, 2),
          line(
            'With a top line',
            'C2+G4 E3+G3 C2+A4 E3+G3 G2+B4 D3+F3 G2+D5 D3+F3 C2+C5 E3+G3 C2+E5 E3+G3',
            84,
            2
          ),
        ],
        'pr-lh-patterns'
      ),
    ],
    pieces: setPieces.control.map((p) => p.id),
    brief:
      'Seven pieces, from a sonatina to a two-part invention. Für Elise is here because this is its real level.',
    art: 'sonatina-in-c',
    projects: [
      {
        title: 'Shape a classical movement',
        task: 'Play the exposition and return for a listener. Mark one phrase where you want the sound to travel further. Play it again.',
        listen:
          'Where did the listener hear the phrase arrive? What changed on the repeat?',
      },
    ],
  },
  {
    id: 'interpretation',
    level: 'Advanced · Levels 8 and 9',
    fits: 'You can play all of Für Elise, not only the opening.',
    title: 'Musical direction',
    goal: 'Carry a singing line through changing textures and prepare reliable memory cues.',
    lessons: [
      lesson(
        'diminished',
        'play',
        'Map symmetrical shapes',
        'Find the four notes of each diminished seventh first. Group by octave and listen for the return of the starting pitch.',
        [
          ...arpeggios('C C# D', 'dim7', 78, true, 2, 4),
          ...arpeggios('G D', '7', 82, true, 2, 4),
        ],
        'pr-arpeggios-2'
      ),
      lesson(
        'inner-lines',
        'read',
        'Read three voices',
        'Look at the outer lines before tracking the inner voice. Use the hand with two notes to play the pair together.',
        [
          line(
            'Upper pair',
            'C3+E4+G4 D3+F4+A4 E3+G4+C5 F3+A4+C5 G3+G4+B4 F3+F4+A4 G3+D4+G4 C3+E4+C5',
            72
          ),
          line(
            'Lower pair',
            'C3+G3+E4 B2+G3+D4 A2+E3+C4 G2+E3+B4 F2+C3+A4 E2+C3+G4 D2+A2+F4 C2+G2+E4',
            76
          ),
        ],
        'pr-two-lines'
      ),
      lesson(
        'four-three',
        'time',
        'Four against three',
        'Subdivide one beat into twelve. The four land on 1, 4, 7, 10 and the three on 1, 5, 9. Hear the pattern before you play.',
        [crossRhythm(4, 3, 36), crossRhythm(4, 3, 40, true)],
        'pr-polyrhythm'
      ),
      lesson(
        'harmonic-ear',
        'ear',
        'Hear an altered note',
        'Trace the moving voice by ear. Rebuild the held notes around it. Play the full chord again on each change.',
        [
          line('A chromatic descent', 'C4+E4+A4 C4+E4+G#4 C4+E4+G4 C4+D4+F#4'),
          line('Tension and release', 'D4+F4+A4 D4+F#4+A4 D4+G4+B4 C4+E4+G4'),
        ],
        'ear-progressions-2'
      ),
      lesson(
        'triplet-turn',
        'perform',
        'Recover at the turn',
        'Start at the high point first. Work back by a group of three. Carry the same pulse through the change in direction.',
        [
          line(
            'Up in threes',
            'A3 C4 E4 A4 C5 E5 D5 C5 B4 A4 C5 E5 A5 C6 E6 D6 C6 B5',
            90,
            3,
            3
          ),
          line(
            'Chromatic return',
            'Bb5 A5 Ab5 G5 Gb5 F5 E5 Eb5 D5 Db5 C5 B4 Bb4 A4 Ab4 G4 Gb4 F4',
            96,
            3,
            3
          ),
        ]
      ),
    ],
    pieces: setPieces.interpretation.map((p) => p.id),
    brief:
      'Two Beethoven movements, a Chopin waltz, a Schubert favourite and two studies.',
    art: 'lantern-lake',
    projects: [
      {
        title: 'Test three memory starts',
        task: 'Choose three entrances in the B minor waltz, including the B major middle. Ask someone to call them in a different order. Start each one without a run-up.',
        listen: 'Which entrance needed help? Name the bass note and chord that cue it.',
      },
      {
        title: 'Bring out a singing voice',
        task: 'Play the melody of the waltz alone. On a touch-sensitive instrument, keep its sound above the chords and try two pedal changes with a teacher. On the Casio, compare the timing of the line alone and together.',
        listen:
          'Which note led the phrase? Record the feedback and the instrument you used.',
      },
    ],
  },
  {
    id: 'virtuoso',
    level: 'Advanced · Level 10',
    fits: 'You can play a Chopin waltz or a movement of a Beethoven sonata.',
    title: 'Ready for a diploma',
    goal: 'Learn a full Level 10 programme, then take it to a teacher and a real piano. That is where this path ends and diploma study begins.',
    lessons: [
      lesson(
        'double-notes',
        'play',
        'Even double notes',
        'Learn the upper voice alone. Add the lower finger just before each landing. Play in small groups with a free wrist.',
        [
          line(
            'Thirds',
            'C4+E4 D4+F4 E4+G4 F4+A4 G4+B4 A4+C5 B4+D5 C5+E5 B4+D5 A4+C5 G4+B4 F4+A4 E4+G4 D4+F4 C4+E4',
            76,
            4
          ),
          line(
            'Sixths',
            'C4+A4 D4+B4 E4+C5 F4+D5 G4+E5 A4+F5 G4+E5 F4+D5 E4+C5 D4+B4 C4+A4',
            84,
            3
          ),
        ]
      ),
      lesson(
        'concert-scales',
        'duet',
        'Two octaves in both hands',
        'Set the pulse from your least fluent turn. Keep each group of four even across the octave. Increase speed only while the motion feels easy.',
        scales('C G D A E B F# Db Ab Eb Bb F', 'major', 'Both', 96, 2, 4),
        'pr-scales-ht'
      ),
      lesson(
        'chord-reading',
        'read',
        'Read in blocks',
        'Find the outside notes first. Read the inside of each shape while the previous chord is still sounding.',
        [
          line(
            'A chorale',
            'C3+G3+E4+C5 B2+G3+D4+B4 A2+E3+C4+A4 G2+D3+B3+G4 F2+C3+C4+A4 E2+C3+E4+G4 G2+D3+F4+B4 C3+G3+E4+C5',
            78
          ),
          line(
            'A second view',
            'F2+C3+A4+C5 G2+D3+G4+Bb4 A2+F3+F4+A4 Bb2+F3+D4+F4 C3+G3+E4+G4 D3+A3+F4+A4 C3+G3+E4+Bb4 F2+C3+F4+A4',
            84
          ),
        ]
      ),
      lesson(
        'memory',
        'ear',
        'Rebuild from memory',
        'Hear each phrase as a pair of shapes. Sing the bass or the contour before playing. Avoid looking for individual keys.',
        [
          line('A long line', 'D4 A4 F4 E4 D4 C#4 D4 F4 A4 G4 F4 E4'),
          line(
            'A longer cadence',
            'D3+F4+A4 G2+F4+B4 C3+E4+C5 A2+E4+C5 D3+F4+A4 G2+F4+B4 C3+E4+C5'
          ),
        ],
        'ear-play-1'
      ),
      lesson(
        'recital-study',
        'perform',
        'Concert study in A minor',
        'Rehearse each texture separately. In the final run, think ahead to each new bass note. Finish in one continuous take.',
        [
          line(
            'First gesture',
            'A2+A4 C5 E5 A5 E3+G#5 E5 B4 G#4 F3+A4 C5 F5 A5 E3+B5 G#5 E5 B4',
            84,
            4
          ),
          line(
            'Second gesture',
            'D3+F4+A4 E4 F4 A4 A2+E4+C5 A4 G4 E4 E3+D4+B4 E4 G#4 B4 A2+C4+A4 _ _ _',
            84,
            4
          ),
          line(
            'One take',
            'A2+A4 C5 E5 A5 E3+G#5 E5 B4 G#4 F3+A4 C5 F5 A5 E3+B5 G#5 E5 B4 D3+F4+A4 E4 F4 A4 A2+E4+C5 A4 G4 E4 E3+D4+B4 E4 G#4 B4 A2+C4+A4 _ _ _',
            96,
            4
          ),
        ]
      ),
    ],
    pieces: setPieces.virtuoso.map((p) => p.id),
    brief:
      'Bach’s first prelude and fugue, Clair de lune and a Scriabin étude. The Royal Conservatory recommends at least two years between this level and its diploma.',
    art: 'after-hours',
    projects: [
      {
        title: 'Counterpoint',
        task: 'Prepare a complete invention or fugue. Sing each voice while playing the others. Perform the whole work and ask a listener to follow a selected voice.',
        listen:
          'Name the work. At which entry did the listener lose or recover the line?',
      },
      {
        title: 'A large form and an étude',
        task: 'Add a sonata movement and a contrasting concert étude. Map the changes of character. Perform them back to back on two different days and compare the transitions.',
        listen:
          'Name both works. Which passage changed on the second day? What did your teacher suggest?',
      },
      {
        title: 'Dress rehearsal and recital',
        task: 'Record the whole programme without stopping. Review voicing, pedal, pacing and recovery with a teacher on a suitable piano. Revise one passage and perform for an audience.',
        listen:
          'What carried to the audience? Write down the feedback, one change you made and your next artistic goal.',
      },
    ],
  },
];
export const lessons = syllabus.flatMap((stage) => stage.lessons);
export const stageOf = (lesson: Lesson) =>
  syllabus.find((s) => s.lessons.includes(lesson))!;
export const studyKey = (lesson: Lesson, index: number) => lesson.id + '/' + index;
export const studyUrl = (lesson: Lesson, index: number) =>
  '#/path?study=' + lesson.id + '&part=' + (index + 1);
export const stageUrl = (stage: Stage) => '#/path?stage=' + stage.id;
