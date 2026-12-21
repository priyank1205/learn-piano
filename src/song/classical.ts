import type { Piece } from './catalog.ts';

// Short teaching arrangements. Each keeps the identifying melody and
// reduces the accompaniment to one pitch at a time below middle C.
// The order doubles as the suggested path in the classical collection.
export const classical = {
  'ode-to-joy': {
    title: 'Ode to Joy',
    composer: 'Ludwig van Beethoven',
    edition: 'Symphony No. 9 · Theme in C',
    genre: 'Classical',
    mood: 'Bright',
    level: 'Starter',
    skill: 'Five-finger melody',
    focus: 'keys',
    skills: ['keys', 'rhythm'],
    tip: 'Rest your right thumb on middle C. Start on E with your middle finger and let the tune walk up to G.',
    meter: 4,
    tempo: 78,
    titles: ['The opening', 'First ending', 'The echo', 'Home to C'],
    bars: [
      {
        left: 48,
        right: [
          [64, 1],
          [64, 1],
          [65, 1],
          [67, 1],
        ],
      },
      {
        left: 55,
        right: [
          [67, 1],
          [65, 1],
          [64, 1],
          [62, 1],
        ],
      },
      {
        left: 48,
        right: [
          [60, 1],
          [60, 1],
          [62, 1],
          [64, 1],
        ],
      },
      {
        left: 55,
        right: [
          [64, 1.5],
          [62, 0.5],
          [62, 2],
        ],
      },
      {
        left: 48,
        right: [
          [64, 1],
          [64, 1],
          [65, 1],
          [67, 1],
        ],
      },
      {
        left: 55,
        right: [
          [67, 1],
          [65, 1],
          [64, 1],
          [62, 1],
        ],
      },
      {
        left: 48,
        right: [
          [60, 1],
          [60, 1],
          [62, 1],
          [64, 1],
        ],
      },
      {
        left: [55, 48],
        right: [
          [62, 1.5],
          [60, 0.5],
          [60, 2],
        ],
      },
    ],
  },
  'twinkle-theme': {
    title: 'Twinkle Theme',
    composer: 'Wolfgang Amadeus Mozart',
    edition: 'K. 265 · Traditional French theme',
    genre: 'Classical',
    mood: 'Calm',
    level: 'Beginner',
    skill: 'Repeated notes',
    focus: 'touch',
    skills: ['keys', 'touch'],
    tip: 'Play each pair with the same finger. Let the key come all the way up before the second tap.',
    range: [48, 69],
    meter: 2,
    tempo: 70,
    titles: ['Two by two', 'Reach for A', 'Coming down', 'Back to C'],
    cues: [
      'Thumb on middle C. Move your hand slightly right to reach G with your ring finger.',
      'Play A with your little finger, then move down to G.',
      'Let your hand settle back into the five white keys from C to G.',
      'Play D twice with your index finger. Let the last C ring.',
    ],
    bars: [
      {
        left: 48,
        right: [
          [60, 1, 1],
          [60, 1, 1],
        ],
      },
      {
        left: 52,
        right: [
          [67, 1, 4],
          [67, 1, 4],
        ],
      },
      {
        left: 53,
        right: [
          [69, 1, 5],
          [69, 1, 5],
        ],
      },
      { left: 48, right: [[67, 2, 4]] },
      {
        left: 53,
        right: [
          [65, 1, 4],
          [65, 1, 4],
        ],
      },
      {
        left: 48,
        right: [
          [64, 1, 3],
          [64, 1, 3],
        ],
      },
      {
        left: 55,
        right: [
          [62, 1, 2],
          [62, 1, 2],
        ],
      },
      { left: 48, right: [[60, 2, 1]] },
    ],
  },
  melodie: {
    title: 'Melody',
    composer: 'Robert Schumann',
    edition: 'Album for the Young · Op. 68 No. 1 · Adapted opening',
    genre: 'Classical',
    mood: 'Dreamy',
    level: 'Beginner',
    skill: 'Hand shifts',
    focus: 'touch',
    skills: ['keys', 'touch', 'rhythm'],
    tip: 'Start with your little finger on E5. Let the whole hand move to the next group of notes.',
    range: [48, 79],
    meter: 4,
    tempo: 54,
    titles: ['Walk down', 'The high G', 'Return to E', 'A quiet close'],
    cues: [
      'Put your right thumb on A4 and your little finger on E5. Walk down one key at a time.',
      'Move your hand up to G5. Bring your thumb to C5 as you come down.',
      'Return your little finger to E5. Listen for the same four steps down.',
      'Begin on high G again. This time the tune comes to rest on C5.',
    ],
    bars: [
      {
        left: 48,
        right: [
          [76, 1, 5],
          [74, 1, 4],
          [72, 1, 3],
          [71, 1, 2],
        ],
      },
      {
        left: 53,
        right: [
          [69, 0.5, 1],
          [72, 0.5, 3],
          [71, 0.5, 2],
          [74, 0.5, 4],
          [72, 1, 3],
          [67, 1, 1],
        ],
      },
      {
        left: 48,
        right: [
          [79, 1, 5],
          [77, 1, 4],
          [76, 1, 3],
          [72, 1, 1],
        ],
      },
      {
        left: 55,
        right: [
          [71, 1, 3],
          [67, 3, 1],
        ],
      },
      {
        left: 48,
        right: [
          [76, 1, 5],
          [74, 1, 4],
          [72, 1, 3],
          [71, 1, 2],
        ],
      },
      {
        left: 53,
        right: [
          [69, 0.5, 1],
          [72, 0.5, 3],
          [71, 0.5, 2],
          [74, 0.5, 4],
          [72, 1, 3],
          [67, 1, 1],
        ],
      },
      {
        left: 48,
        right: [
          [79, 1, 5],
          [77, 1, 4],
          [76, 1, 3],
          [72, 1, 1],
        ],
      },
      {
        left: [55, 48],
        right: [
          [71, 1, 3],
          [67, 1, 1],
          [72, 2, 4],
        ],
      },
    ],
  },
  'minuet-in-g': {
    title: 'Minuet in G',
    composer: 'Christian Petzold',
    edition: 'BWV Anh. 114 · First dance theme',
    genre: 'Classical',
    mood: 'Bright',
    level: 'Improver',
    skill: 'Steps and skips',
    focus: 'rhythm',
    skills: ['keys', 'rhythm', 'touch'],
    tip: 'Start on D5 and drop to G4. Count “one, two and, three and” as you climb back up.',
    range: [48, 79],
    meter: 3,
    tempo: 60,
    titles: ['The first dance', 'Climb to G', 'Down in steps', 'The last turn'],
    cues: [
      'Right little finger on D5. Drop to G4 with your thumb.',
      'Move your thumb up to C5. Play the black F♯ just below high G.',
      'Set your right thumb on G4. Start with your ring finger on C5.',
      'Play A4 with your middle finger, then take the last step up from F♯ to G.',
    ],
    bars: [
      {
        left: 55,
        right: [
          [74, 1, 5],
          [67, 0.5, 1],
          [69, 0.5, 2],
          [71, 0.5, 3],
          [72, 0.5, 4],
        ],
      },
      {
        left: 55,
        right: [
          [74, 1, 5],
          [67, 1, 1],
          [67, 1, 1],
        ],
      },
      {
        left: 48,
        right: [
          [76, 1, 3],
          [72, 0.5, 1],
          [74, 0.5, 2],
          [76, 0.5, 3],
          [78, 0.5, 4],
        ],
      },
      {
        left: 55,
        right: [
          [79, 1, 5],
          [67, 1, 1],
          [67, 1, 1],
        ],
      },
      {
        left: 50,
        right: [
          [72, 1, 4],
          [74, 0.5, 5],
          [72, 0.5, 4],
          [71, 0.5, 3],
          [69, 0.5, 2],
        ],
      },
      {
        left: 55,
        right: [
          [71, 1, 3],
          [72, 0.5, 4],
          [71, 0.5, 3],
          [69, 0.5, 2],
          [67, 0.5, 1],
        ],
      },
      {
        left: 50,
        right: [
          [69, 1, 3],
          [71, 0.5, 4],
          [69, 0.5, 3],
          [67, 0.5, 1],
          [66, 0.5, 2],
        ],
      },
      { left: 55, right: [[67, 3, 1]] },
    ],
  },
  'fur-elise': {
    title: 'Für Elise',
    composer: 'Ludwig van Beethoven',
    edition: 'WoO 59 · Opening in A minor',
    genre: 'Classical',
    mood: 'Moody',
    level: 'Improver',
    skill: 'Black-key turns',
    focus: 'rhythm',
    skills: ['keys', 'touch', 'ear', 'rhythm'],
    tip: 'Already know E and D♯? Try the second phrase, “The answer”, to learn what comes next.',
    range: [52, 76],
    leftFingers: { 52: 'ring', 57: 'thumb' },
    meter: 3,
    tempo: 66,
    titles: ['E and D♯', 'The answer', 'The return', 'Home to A'],
    cues: [
      'Start on E5 with your little finger. Rock gently to the black key just below it.',
      'Begin on B4. Move down to E4 and climb through the black G♯.',
      'Return to the E5 and D♯5 pair. Keep each tap the same length.',
      'Start on B4. Listen for the different ending on A4.',
    ],
    // The opening two sixteenths lead into beat one. The left hand
    // enters on the downbeat. The closing bar gives that beat back.
    pickup: [
      [76, 0.5, 5],
      [75, 0.5, 4],
    ],
    bars: [
      {
        left: 52,
        right: [
          [76, 0.5, 5],
          [75, 0.5, 4],
          [76, 0.5, 5],
          [71, 0.5, 2],
          [74, 0.5, 4],
          [72, 0.5, 3],
        ],
      },
      {
        left: 57,
        right: [
          [69, 1.5, 1],
          [60, 0.5, 1],
          [64, 0.5, 2],
          [69, 0.5, 4],
        ],
      },
      {
        left: 52,
        right: [
          [71, 1.5, 5],
          [64, 0.5, 1],
          [68, 0.5, 3],
          [71, 0.5, 4],
        ],
      },
      {
        left: 57,
        right: [
          [72, 1.5, 5],
          [64, 0.5, 1],
          [76, 0.5, 5],
          [75, 0.5, 4],
        ],
      },
      {
        left: 52,
        right: [
          [76, 0.5, 5],
          [75, 0.5, 4],
          [76, 0.5, 5],
          [71, 0.5, 2],
          [74, 0.5, 4],
          [72, 0.5, 3],
        ],
      },
      {
        left: 57,
        right: [
          [69, 1.5, 1],
          [60, 0.5, 1],
          [64, 0.5, 2],
          [69, 0.5, 4],
        ],
      },
      {
        left: 52,
        right: [
          [71, 1.5, 5],
          [64, 0.5, 1],
          [72, 0.5, 5],
          [71, 0.5, 4],
        ],
      },
      { left: 57, right: [[69, 2, 3]] },
    ],
  },
} satisfies Record<string, Piece>;
