import type { Piece } from './catalog.ts';

// First steps are independent arrangements for the original short practice
// and memory path. The complete two-staff editions live in course/.
const walk = (
  pitches: number[],
  fingers: number[],
  length = 0.5
): Piece['bars'][number]['right'] =>
  pitches.map((pitch, i) => [pitch, length, fingers[i] as 1 | 2 | 3 | 4 | 5]);
const triad = (a: number, b: number, c: number) => walk([a, b, c, b], [1, 3, 5, 3], 1);

const opening: Piece['bars'][number] = {
  left: 48,
  right: [
    [72, 1, 3],
    [76, 0.5, 5],
    [72, 0.5, 3],
    [67, 1, 1],
    [67, 1, 1],
  ],
};
export const starters = {
  'prelude-in-c': {
    title: 'Prelude in C',
    composer: 'Johann Sebastian Bach',
    edition: 'BWV 846 · Broken chords in C',
    genre: 'Classical',
    mood: 'Calm',
    level: 'Improver',
    skill: 'Broken chords',
    focus: 'chords',
    skills: ['keys', 'chords', 'touch'],
    tip: 'Let one finger go as the next lands. Keep the four notes evenly spaced.',
    range: [48, 79],
    meter: 4,
    tempo: 64,
    titles: ['C major', 'Resolve to C', 'The black key', 'Come home'],
    cues: [
      'Start on G4. Rock up to E5 and back to C5.',
      'Keep D and F in place as your thumb moves to G.',
      'Shift the whole hand before you play F♯.',
      'Move up for G5. Let your wrist travel with your fingers.',
    ],
    bars: [
      { left: 48, right: triad(67, 72, 76) },
      { left: 48, right: triad(69, 74, 77) },
      { left: 59, right: triad(67, 74, 77) },
      { left: 48, right: triad(67, 72, 76) },
      { left: 48, right: triad(69, 72, 76) },
      { left: 48, right: triad(66, 69, 74) },
      { left: 59, right: triad(67, 74, 79) },
      { left: 48, right: triad(64, 67, 72) },
    ],
    leftFingers: { 48: 'little', 59: 'thumb' },
  },
  gymnopedie: {
    title: 'Gymnopédie No. 1',
    composer: 'Erik Satie',
    edition: 'First melody · Adapted in D',
    genre: 'Classical',
    mood: 'Dreamy',
    level: 'Improver',
    skill: 'Long melodic lines',
    focus: 'touch',
    skills: ['keys', 'touch', 'rhythm'],
    tip: 'Count slowly in threes. Let the long F♯ float while the bass moves beneath it.',
    range: [48, 81],
    meter: 3,
    tempo: 54,
    titles: ['The first steps', 'Settle on A', 'Let it ring', 'A slow return'],
    cues: [
      'Find F♯5 below high G. Give yourself room for A5.',
      'Drop gently to B4 and climb to D5.',
      'Hold F♯4 for three beats, then play it again.',
      'Stay on F♯ as the bass changes.',
    ],
    bars: [
      {
        left: 55,
        right: [
          [78, 2, 3],
          [81, 1, 5],
        ],
      },
      {
        left: 50,
        right: [
          [79, 1, 4],
          [78, 1, 3],
          [73, 1, 1],
        ],
      },
      {
        left: 55,
        right: [
          [71, 1, 1],
          [73, 1, 2],
          [74, 1, 3],
        ],
      },
      { left: 50, right: [[69, 3, 1]] },
      ...[55, 50, 55, 50].map((left) => ({
        left,
        right: [[66, 3, 2]] as Piece['bars'][number]['right'],
      })),
    ],
  },
  arabesque: {
    title: 'Arabesque',
    composer: 'Friedrich Burgmüller',
    edition: 'Op. 100 No. 2 · Slower opening theme',
    genre: 'Classical',
    mood: 'Bright',
    level: 'Improver',
    skill: 'Quick finger patterns',
    focus: 'rhythm',
    skills: ['keys', 'rhythm', 'touch'],
    tip: 'Practise the first five notes in one position. Leave a little air before you repeat.',
    range: [48, 81],
    meter: 4,
    tempo: 72,
    titles: ['A little turn', 'Two climbs', 'The reply', 'Back to A'],
    cues: [
      'Thumb on A4. Walk up three keys, then back down.',
      'Move your thumb to D5 before the second climb.',
      'Start on E5 and step up to F5.',
      'Find G5 with your little finger.',
    ],
    bars: [
      { left: 57, right: [...walk([69, 71, 72, 71], [1, 2, 3, 2]), [69, 2, 1]] },
      { left: 57, right: [...walk([69, 71, 72, 74], [1, 2, 3, 4]), [76, 2, 5]] },
      { left: 50, right: [...walk([74, 76, 77, 79], [1, 2, 3, 4]), [81, 2, 5]] },
      { left: 57, right: [...walk([69, 71, 72, 74], [1, 2, 3, 4]), [76, 2, 5]] },
      {
        left: 55,
        right: [
          [76, 2, 3],
          [76, 1, 3],
          [77, 1, 4],
        ],
      },
      {
        left: 55,
        right: [
          [74, 1, 2],
          [74, 3, 2],
        ],
      },
      {
        left: 55,
        right: [
          [79, 2, 5],
          [74, 1, 2],
          [76, 1, 3],
        ],
      },
      {
        left: 57,
        right: [
          [72, 1, 3],
          [69, 3, 1],
        ],
      },
    ],
    leftFingers: { 50: 'little', 55: 'index', 57: 'thumb' },
  },
  'sonatina-in-c': {
    title: 'Sonatina in C',
    composer: 'Muzio Clementi',
    edition: 'Op. 36 No. 1 · I. Spiritoso · Opening',
    genre: 'Classical',
    mood: 'Bright',
    level: 'Intermediate',
    skill: 'Scale runs',
    focus: 'keys',
    skills: ['keys', 'rhythm', 'touch'],
    tip: 'Think of the opening as a question. Play C, E, C and answer with two Gs.',
    range: [48, 79],
    meter: 4,
    tempo: 64,
    titles: ['Call and answer', 'Walk down', 'The higher echo', 'G major run'],
    cues: [
      'Start with your middle finger on C5. Drop your thumb onto G4.',
      'Begin on F5. Put your middle finger over your thumb to keep descending.',
      'Start on C5 again and listen for the new ending.',
      'Look for F♯ below G. Bring your thumb under after B.',
    ],
    bars: [
      opening,
      {
        left: 48,
        right: [
          [72, 1, 3],
          [76, 0.5, 5],
          [72, 0.5, 3],
          [67, 1, 1],
          [79, 1, 5],
        ],
      },
      {
        left: 48,
        right: walk([77, 76, 74, 72, 71, 72, 71, 72], [5, 4, 3, 2, 1, 2, 1, 2]),
      },
      {
        left: 55,
        right: [
          [74, 0.5, 5],
          [72, 0.5, 4],
          [71, 0.5, 3],
          [69, 0.5, 2],
          [67, 2, 1],
        ],
      },
      opening,
      {
        left: 48,
        right: [
          [76, 1, 3],
          [79, 0.5, 5],
          [76, 0.5, 3],
          [72, 1, 1],
          [76, 0.5, 3],
          [72, 0.5, 1],
        ],
      },
      {
        left: [55, 50],
        right: walk([74, 71, 72, 69, 71, 67, 69, 66], [5, 3, 4, 2, 4, 2, 3, 1]),
      },
      {
        left: 55,
        right: walk([67, 69, 71, 72, 74, 76, 78, 79], [1, 2, 3, 1, 2, 3, 4, 5]),
      },
    ],
  },
  'prelude-in-e-minor': {
    title: 'Prelude in E minor',
    composer: 'Frédéric Chopin',
    edition: 'Op. 28 No. 4 · Opening melody',
    genre: 'Classical',
    mood: 'Moody',
    level: 'Improver',
    skill: 'Moving bass line',
    focus: 'touch',
    skills: ['keys', 'touch', 'chords'],
    tip: 'Hold the melody for three beats. Listen for the left hand moving down by one key at a time.',
    range: [48, 72],
    meter: 4,
    tempo: 50,
    titles: ['B to C', 'The falling bass', 'Down to A', 'A quiet turn'],
    cues: [
      'Put your middle finger on B4. Step to C5 on beat four.',
      'Return to B. Listen for the black key on the second ending.',
      'Move down to A4 with your index finger.',
      'Take the final half step down from A to G♯.',
    ],
    bars: [
      {
        left: 55,
        right: [
          [71, 3, 3],
          [72, 1, 4],
        ],
      },
      {
        left: 54,
        right: [
          [71, 3, 3],
          [72, 1, 4],
        ],
      },
      {
        left: 53,
        right: [
          [71, 3, 3],
          [72, 1, 4],
        ],
      },
      {
        left: 52,
        right: [
          [71, 3, 3],
          [70, 1, 2],
        ],
      },
      {
        left: 52,
        right: [
          [69, 3, 2],
          [71, 1, 3],
        ],
      },
      {
        left: 52,
        right: [
          [69, 3, 2],
          [71, 1, 3],
        ],
      },
      {
        left: 50,
        right: [
          [69, 2, 2],
          [71, 1, 3],
          [69, 1, 2],
        ],
      },
      {
        left: 50,
        right: [
          [69, 3, 2],
          [68, 1, 1],
        ],
      },
    ],
    leftFingers: { 55: 'thumb', 54: 'index', 53: 'middle', 52: 'ring', 50: 'little' },
  },
} satisfies Record<string, Piece>;
