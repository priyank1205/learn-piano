import { syllabus } from '../curriculum/syllabus.ts';
import type { Source } from './notation.ts';

export interface Tune extends Source {
  id: string;
  /** Who wrote it, or where it comes from. */
  from: string;
  /** The path lesson it puts to use. */
  lesson: string;
  /** The one new thing on this page. */
  idea: string;
  tip: string;
}

const buns = 'E4h D4h | C4w | E4h D4h | C4w | C4 C4 C4 C4 | D4 D4 D4 D4 | E4h D4h | C4w';
const low = (text: string, octaves = 1) =>
  text
    .replace(/([A-G][#b]?)(\d)/g, (_, n: string, o: string) => n + (Number(o) - octaves))
    .replace(/\^\d+/g, '');
const mary =
  'E4^3 D4 C4 D4 | E4 E4 E4h | D4 D4 D4h | E4 E4 E4h | E4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4w';
const jingle =
  'E4^3 E4 E4h | E4 E4 E4h | E4 G4^5 C4^1 D4 | E4w | F4 F4 F4 F4 | F4 E4 E4 E4';
const king =
  'A4e^1 B4e C5e D5e E5e^5 C5e E5 | D#5e^4 B4e^1 D#5 D5e^3 Bb4e^1 D5 | A4e^1 B4e C5e D5e^1 E5e C5e E5e A5e^5 | G5e^4 E5e C5e^1 E5e G5h';
const korobeiniki =
  'F5q.^4 G5e A5 G5e F5e | E5q.^4 F5e E5 D5e C5e | B4q.^1 C5e D5 E5 | C5^3 A4^1 A4h';

// Every tune is in the public domain, or was written for this app. They are
// arranged to add one difficulty at a time. IDs are stable for saved takes.
export const tunes: Tune[] = [
  {
    id: 'up-the-stairs',
    title: 'Up the Stairs',
    from: 'Written for this book',
    lesson: 'middle-c',
    idea: 'Three keys, three fingers. A hollow note lasts two beats.',
    tip: 'Keep fingers 1, 2 and 3 resting on C, D and E the whole time.',
    key: 'C',
    meter: '4/4',
    bpm: 72,
    right: 'C4^1 D4 E4h | E4 D4 C4h | C4 D4 E4 D4 | C4w',
    chords: 'C | Am | F G | C',
  },
  {
    id: 'hot-cross-buns',
    title: 'Hot Cross Buns',
    from: 'English street cry',
    lesson: 'four-beats',
    idea: 'Long notes against short ones. Count two for a half note and four for a whole.',
    tip: 'Say “hot, cross, buns” and keep counting while the last note rings.',
    key: 'C',
    meter: '4/4',
    bpm: 84,
    right: buns.replace('E4h', 'E4h^3'),
    chords: 'C G | C | C G | C | C | G | C G | C',
  },
  {
    id: 'mary',
    title: 'Mary Had a Little Lamb',
    from: 'American nursery rhyme, 1830',
    lesson: 'treble',
    idea: 'Read each step up or down from the staff. The tune starts on E.',
    tip: 'Look one note ahead. Your fingers already know where D is.',
    key: 'C',
    meter: '4/4',
    bpm: 84,
    right: mary,
    chords: 'C | C | G | C | C | C | G | C',
  },
  {
    id: 'echo-hill',
    title: 'Echo Hill',
    from: 'Written for this book',
    lesson: 'direction',
    idea: 'Your first skip. C to E jumps over a key, so use fingers 1 and 3.',
    tip: 'The squiggle and the block are rests. Lift your hand and count through them.',
    key: 'C',
    meter: '4/4',
    bpm: 84,
    right:
      'C4^1 E4^3 C4h | C4 E4 C4h | E4 D4 C4 D4 | E4h R R | C4 E4 C4h | C4 E4 C4h | E4 D4 C4 D4 | C4h Rh',
    chords: 'C | Am | F G | C | C | Am | F G | C',
  },
  {
    id: 'au-clair',
    title: 'Au clair de la lune',
    from: 'French folk song',
    lesson: 'first-phrase',
    idea: 'Two phrases that match. Breathe at the end of each one.',
    tip: 'Let your wrist lift a little after each long note, as if taking a breath.',
    key: 'C',
    meter: '4/4',
    bpm: 88,
    right:
      'C4^1 C4 C4 D4 | E4h D4h | C4 E4 D4 D4 | C4w | C4 C4 C4 D4 | E4h D4h | C4 E4 D4 D4 | C4w',
    chords: 'C | C G | C G | C | C | C G | C G | C',
  },
  {
    id: 'boil-cabbage',
    title: 'Boil Them Cabbage Down',
    from: 'American fiddle tune',
    lesson: 'first-phrase',
    idea: 'One new key. F belongs to finger 4.',
    tip: 'Keep all the repeated notes the same length. Say “walk-ing walk-ing”.',
    key: 'C',
    meter: '4/4',
    bpm: 96,
    right:
      'E4^3 E4 E4 E4 | F4h^4 F4h | E4 E4 E4 E4 | D4h D4h | E4 E4 E4 E4 | F4 F4 F4 F4 | E4 E4 D4 D4 | C4w',
    chords: 'C | F | C | G | C | F | C G | C',
  },

  {
    id: 'lightly-row',
    title: 'Lightly Row',
    from: 'German folk song',
    lesson: 'five-fingers',
    idea: 'All five fingers, with skips from 5 to 3 and from 4 to 2.',
    tip: 'Curve your little finger so it lands on its tip.',
    key: 'C',
    meter: '4/4',
    bpm: 92,
    right:
      'G4^5 E4^3 E4h | F4^4 D4^2 D4h | C4 D4 E4 F4 | G4 G4 G4h | G4 E4 E4h | F4 D4 D4h | C4^1 E4 G4 G4 | C4w | D4 D4 D4 D4 | D4 E4 F4h | E4 E4 E4 E4 | E4 F4 G4h | G4 E4 E4h | F4 D4 D4h | C4^1 E4 G4 G4 | C4w',
    chords: 'C | G | C | C | C | G | C | C | G | G | C | C | C | G | C | C',
  },
  {
    id: 'jingle-bells',
    title: 'Jingle Bells',
    from: 'James Pierpont, 1857',
    lesson: 'five-fingers',
    idea: 'A leap from G down to C. Your hand is already over both.',
    tip: 'Release each repeated note just enough for the key to come up.',
    key: 'C',
    meter: '4/4',
    bpm: 112,
    right: [jingle, 'E4 D4 D4 E4 | D4h G4h', jingle, 'G4^5 G4 F4 D4 | C4w'].join(' | '),
    chords: 'C | C | C | C | F | C | G | G | C | C | C | C | F | C | G | C',
  },
  {
    id: 'buns-low',
    title: 'Hot Cross Buns, Down Low',
    from: 'English street cry',
    lesson: 'bass',
    idea: 'The same tune for the left hand, one octave lower. Finger 3 starts on E.',
    tip: 'In the left hand the numbers run the other way. C is finger 5.',
    key: 'C',
    meter: '4/4',
    bpm: 84,
    left: low(buns).replace('E3h', 'E3h^3').replace('C3w', 'C3w^5'),
    chords: 'C G | C | C G | C | C | G | C G | C',
  },
  {
    id: 'new-world',
    title: 'Largo from the New World',
    from: 'Antonín Dvořák, 1893',
    lesson: 'bass',
    idea: 'A singing tune in the left hand. A dotted quarter lasts a beat and a half.',
    tip: 'Count “one and two and”. The short note falls on the last “and”.',
    key: 'C',
    meter: '4/4',
    bpm: 66,
    left: 'E3q.^3 G3e^1 G3h | E3q. D3e C3h | D3^4 E3 G3q. E3e | D3w | E3q. G3e G3h | E3q. D3e C3h | D3 E3 D3q. C3e | C3w',
    chords: 'C | C | G C | G | C | C | G | C',
  },
  {
    id: 'saints',
    title: 'When the Saints Go Marching In',
    from: 'American spiritual',
    lesson: 'legato',
    idea: 'It starts on beat two. Count one, then come in, and join the three rising notes.',
    tip: 'Keep each long G down for all four beats. The piano is still singing.',
    key: 'C',
    meter: '4/4',
    bpm: 112,
    right:
      'R C4^1 E4^3 F4 | G4w | R C4 E4 F4 | G4w | R C4 E4 F4 | G4h E4h | C4h E4h | D4w | R E4^3 E4 D4 | C4h. C4 | E4h G4 G4 | F4w | Rh E4 F4 | G4h E4h | C4h D4h | C4w',
    chords: 'C | C | C | C | C | C | C | G | C | C | C | F | F | C | G | C',
  },
  {
    id: 'frere-jacques',
    title: 'Frère Jacques',
    from: 'French round',
    lesson: 'echo-four',
    idea: 'The hands take turns. The left hand echoes whatever the right hand said.',
    tip: 'Get the resting hand over its first key while the other one plays.',
    key: 'C',
    meter: '4/4',
    bpm: 88,
    right:
      'C4^1 D4 E4 C4 | Rw | E4^3 F4 G4h | Rw | G4e^4 A4e G4e F4e E4 C4^1 | Rw | C4^4 G3^1 C4h | Rw',
    left: 'Rw | C3^5 D3 E3 C3 | Rw | E3^3 F3 G3h | Rw | G3e^2 A3e G3e F3e E3 C3^5 | Rw | C3^2 G2^5 C3h',
    chords: 'C | C | C | C | C | C | G | C',
  },
  {
    id: 'mary-two',
    title: 'Mary, With Both Hands',
    from: 'American nursery rhyme, 1830',
    lesson: 'landings',
    idea: 'The full tune, with its jump up to G and one long left-hand note in each bar.',
    tip: 'Only beat one uses both hands. Hold the low note while the tune moves.',
    key: 'C',
    meter: '4/4',
    bpm: 76,
    right: mary.replace('E4 E4 E4h | E4 D4', 'E4 G4^5 G4h | E4^3 D4'),
    chords: 'C | C | G | C | C | C | G | C',
    style: 'roots',
  },
  {
    id: 'london-bridge',
    title: 'London Bridge',
    from: 'English singing game',
    lesson: 'landings',
    idea: 'Both hands, a dotted rhythm and a reach up to A.',
    tip: 'Put your thumb on D for this one. A is then under finger 5.',
    key: 'C',
    meter: '4/4',
    bpm: 88,
    right:
      'G4q.^4 A4e^5 G4 F4 | E4 F4 G4h | D4^1 E4 F4h | E4 F4 G4h | G4q. A4e G4 F4 | E4 F4 G4h | D4h^1 G4h | E4^3 C4h.^1',
    chords: 'C | C | G | C | C | C | G | C',
    style: 'roots',
  },

  {
    id: 'this-old-man',
    title: 'This Old Man',
    from: 'English counting song',
    lesson: 'triads',
    idea: 'Your left hand holds whole chords. Most of the notes stay put as they change.',
    tip: 'Shape the next chord in the air during the last beat of the bar.',
    key: 'C',
    meter: '4/4',
    bpm: 92,
    right:
      'G4^4 E4^2 G4h | G4 E4 G4h | A4^5 G4 F4 E4 | D4 E4 F4 E4e F4e | G4^5 C4^1 C4e C4e C4 | C4e D4e E4e F4e G4h | G4^5 D4^2 D4 F4 | E4 D4 C4h',
    chords: 'C | C | F C | G7 | C | C | G7 | C',
    style: 'held',
  },
  {
    id: 'old-macdonald',
    title: 'Old MacDonald Had a Farm',
    from: 'Traditional',
    lesson: 'triads',
    idea: 'A new home. Both hands move to G, and the chords are G, C and D7.',
    tip: 'Find the first chord and put your right thumb on D before you start.',
    key: 'G',
    meter: '4/4',
    bpm: 108,
    right:
      'G4^4 G4 G4 D4^1 | E4 E4 D4h | B4^5 B4 A4 A4 | G4h. D4 | G4^4 G4 G4 D4 | E4 E4 D4h | B4^5 B4 A4 A4 | G4h. D4e D4e | G4 G4 G4 D4e D4e | G4 G4 G4h | G4e G4e G4 G4e G4e G4 | G4e G4e G4e G4e G4 G4 | G4 G4 G4 D4 | E4 E4 D4h | B4^5 B4 A4 A4 | G4w',
    chords:
      'G | C G | G D7 | G | G | C G | G D7 | G | G | G | G | G | G | C G | G D7 | G',
    style: 'held',
  },
  {
    id: 'joy-to-the-world',
    title: 'Joy to the World',
    from: 'Lowell Mason, 1839',
    lesson: 'first-scale',
    idea: 'It opens with the whole C major scale, from the top down.',
    tip: 'Thumb plays F, then finger 3 crosses over to E. Practise that join on its own.',
    key: 'C',
    meter: '4/4',
    bpm: 100,
    right:
      'C5h^5 B4q. A4e | G4h.^2 F4^1 | E4h^3 D4h | C4h. G4^3 | A4h. A4 | B4h. B4 | C5h. C5 | C5 B4 A4 G4 | G4q.^4 F4e E4 C5^5 | C5 B4 A4 G4 | G4q.^4 F4e E4 E4 | E4 E4 E4 E4e F4e | G4h. F4e E4e | D4 D4 D4 D4e E4e | F4h. E4e D4e | C4^1 C5h^5 A4 | G4q.^4 F4e E4 F4 | E4h D4h | C4w',
    chords:
      'C | C | C G | C | F | G | C | C | C | C | C | C | C | G | G | C | C | C G | C',
    style: 'roots',
  },
  {
    id: 'happy-birthday',
    title: 'Happy Birthday',
    from: 'Patty and Mildred Hill, 1893',
    lesson: 'waltz',
    idea: 'Three beats to a bar, and a left hand that goes low, light, light.',
    tip: 'Learn it well. You’ll be asked for it. Remember that every B is flat.',
    key: 'F',
    meter: '3/4',
    bpm: 92,
    right:
      'Rh C4e^1 C4e | D4^2 C4 F4^4 | E4h C4e^1 C4e | D4 C4 G4^5 | F4h C4e^1 C4e | C5^5 A4^3 F4^1 | E4^2 D4^1 Bb4e^5 Bb4e | A4^4 F4^2 G4 | F4h.',
    chords: '- | F | C7 | C7 | F | F | Bb | F C7 | F',
    style: 'waltz',
  },
  {
    id: 'brahms-lullaby',
    title: 'Brahms’s Lullaby',
    from: 'Johannes Brahms, 1868',
    lesson: 'waltz',
    idea: 'The same waltz bass, much gentler, under a tune that leaps an octave.',
    tip: 'Open your hand early for the leap from C to C. Fingers 1 and 5 reach it.',
    key: 'C',
    meter: '3/4',
    bpm: 72,
    right:
      'Rh E4e^3 E4e | G4q.^5 E4e E4 | G4h E4e^1 G4e^2 | C5^5 B4q. A4e | A4^5 G4 D4e^1 E4e | F4 D4 D4e E4e | F4h D4e^1 F4e^2 | B4e^5 A4e G4 B4^4 | C5h^5 C4e^1 C4e | C5h^5 A4e F4e | G4h^5 E4e C4e | F4^1 G4 A4 | G4h C4e^1 C4e | C5h^5 A4e F4e | G4h^5 E4e C4e | F4^4 E4 D4 | C4h.',
    chords: '- | C | C | C | C | G7 | G7 | G7 | C | F | C | G7 | C | F | C | G7 | C',
    style: 'waltz',
  },
  {
    id: 'wenceslas',
    title: 'Good King Wenceslas',
    from: 'Medieval spring carol',
    lesson: 'paired-clefs',
    idea: 'The left hand changes twice in some bars. Read both staves as one column.',
    tip: 'At each half bar, name the bottom note first, then the top.',
    key: 'G',
    meter: '4/4',
    bpm: 104,
    right:
      'G4^3 G4 G4 A4 | G4 G4 D4h^1 | E4^2 D4 E4 F#4 | G4h G4h | G4 G4 G4 A4 | G4 G4 D4h | E4 D4 E4 F#4 | G4h G4h | D5^5 C5 B4 A4 | B4 A4 G4h | E4^1 D4 E4 F#4 | G4h G4h | D4^1 D4 E4 F#4 | G4^1 G4 A4h | D5^5 C5 B4 A4 | G4h C5h^4 | G4w^1',
    chords:
      'G | G | C D | G | G | G | C D | G | G D | G | C D | G | G D | G D | G D | G C | G',
    style: 'roots',
  },
  {
    id: 'drunken-sailor',
    title: 'Drunken Sailor',
    from: 'Sea shanty',
    lesson: 'hear-triads',
    idea: 'D minor and C major take turns. Listen for dark, then bright.',
    tip: 'Keep the eighth notes even. Bounce the hand once for each pair.',
    key: 'D dorian',
    meter: '4/4',
    bpm: 100,
    right:
      'A4^5 A4e A4e A4 A4e A4e | A4 D4^1 F4 A4 | G4^5 G4e G4e G4 G4e G4e | G4 C4^1 E4 G4 | A4^2 A4e A4e A4 A4e A4e | A4 B4 C5 D5 | C5 A4 G4 E4^2 | D4h D4h | A4h^5 A4h | A4 D4 F4 A4 | G4h^5 G4h | G4 C4 E4 G4 | A4h^2 A4h | A4 B4 C5 D5 | C5 A4 G4 E4^2 | D4h D4h',
    chords: 'Dm | Dm | C | C | Dm | Dm | C | Dm | Dm | Dm | C | C | Dm | Dm | C | Dm',
    style: 'held',
  },
  {
    id: 'oh-susanna',
    title: 'Oh! Susanna',
    from: 'Stephen Foster, 1848',
    lesson: 'hear-triads',
    idea: 'Three chords carry the whole song: C, F and G7. Hear when each one arrives.',
    tip: 'The first two notes come before beat one. Count “one two three” and slip in.',
    key: 'C',
    meter: '4/4',
    bpm: 108,
    right:
      'Rh. C4e^1 D4e | E4 G4^5 G4q. A4e^5 | G4 E4 C4q. D4e | E4 E4 D4 C4 | D4h. C4e D4e | E4 G4 G4q. A4e^5 | G4 E4 C4q. D4e | E4 E4 D4 D4 | C4w | F4h^3 F4h | A4^5 A4h A4 | G4^5 G4 E4 C4 | D4h. C4e D4e | E4 G4 G4q. A4e^5 | G4 E4 C4q. D4e | E4 E4 D4 D4 | C4w',
    chords: '- | C | C | C | G7 | C | C | C G7 | C | F | F | C | G7 | C | C | C G7 | C',
    style: 'held',
  },

  {
    id: 'we-wish-you',
    title: 'We Wish You a Merry Christmas',
    from: 'English carol',
    lesson: 'sharp-scales',
    idea: 'G major, with an F♯ in every phrase and new sharps in the left hand.',
    tip: 'Before you play, find each sharp in the left hand and name its chord.',
    key: 'G',
    meter: '3/4',
    bpm: 126,
    right:
      'Rh D4^1 | G4^4 G4e A4e G4e F#4e | E4^2 E4 E4 | A4^4 A4e B4e A4e G4e | F#4^2 D4^1 D4 | B4^5 B4e C5e^5 B4e A4e | G4^3 E4 D4e^1 D4e | E4 A4^4 F#4 | G4h D4^1 | G4^4 G4 G4 | F#4h F#4 | G4 F#4 E4 | D4h A4^4 | B4 A4 G4 | D5^5 D4^1 D4e D4e | E4 A4^4 F#4 | G4h.',
    chords: '- | G | C | A | D | B | Em | C D | G | G | D | A | D | G | D | C D | G',
    style: 'waltz',
  },
  {
    id: 'amazing-grace',
    title: 'Amazing Grace',
    from: 'New Britain, 1829',
    lesson: 'inversions',
    idea: 'Long held inversions. Between G, C and D the hand barely moves.',
    tip: 'Look for the note two chords share and keep that finger down.',
    key: 'G',
    meter: '3/4',
    bpm: 84,
    right:
      'Rh D4^1 | G4h^3 B4e^5 G4e | B4h A4 | G4h^3 E4^2 | D4h D4 | G4h^3 B4e^5 G4e | B4h A4 | D5h.^5 | Rh B4^3 | D5q.^5 B4e D5e B4e | G4h^3 D4^1 | E4q.^2 G4e G4e E4e | D4h D4 | G4h^3 B4e^5 G4e | B4h A4 | G4h.',
    chords: '- | G | G | C | G | G | G | D | D | G | G | C | G | G | D7 | G',
    style: 'held',
  },
  {
    id: 'auld-lang-syne',
    title: 'Auld Lang Syne',
    from: 'Scottish air',
    lesson: 'inversions',
    idea: 'F, B♭ and C7 as inversions, under a dotted tune.',
    tip: 'Learn the left hand as three shapes. Move between them without the tune first.',
    key: 'F',
    meter: '4/4',
    bpm: 88,
    right:
      'Rh. C4^1 | F4q.^3 F4e F4 A4^5 | G4q. F4e G4 A4^4 | F4q.^1 F4e A4 C5 | D5h.^5 D5 | C5q.^5 A4e A4 F4 | G4q.^2 F4e G4 A4 | F4q.^4 D4e D4 C4 | F4h.^3 D5^5 | C5q.^5 A4e A4 F4 | G4q.^2 F4e G4 D5^5 | C5q. A4e A4 C5 | D5h.^5 D5 | C5q.^5 A4e A4 F4 | G4q.^2 F4e G4 A4 | F4q.^4 D4e D4 C4 | F4w^3',
    chords:
      '- | F | C7 | F | Bb | F | C7 | Bb C7 | F | F | C7 | F | Bb | F | C7 | Bb C7 | F',
    style: 'held',
  },
  {
    id: 'surprise',
    title: 'Theme from the Surprise Symphony',
    from: 'Joseph Haydn, 1791',
    lesson: 'arp-one',
    idea: 'A tune made from broken chords. Your hand opens to C, E and G, then G, B and D.',
    tip: 'See the shape of the chord before you play its notes one by one.',
    key: 'C',
    meter: '2/4',
    bpm: 60,
    right:
      'C5e^1 C5e E5e E5e | G5e^5 G5e E5 | F5e^4 F5e D5e D5e | B4e^2 B4e G4^1 | C5e^1 C5e E5e E5e | G5e^5 G5e E5 | C6e^5 C6e F#5e^2 F#5e | G5^3 R',
    chords: 'C | C | G7 | G | C | C | D | G',
    style: 'held',
  },
  {
    id: 'nachtmusik',
    title: 'Eine kleine Nachtmusik',
    from: 'Wolfgang Amadeus Mozart, 1787',
    lesson: 'arp-one',
    idea: 'Two broken chords, G and D7, with rests that snap.',
    tip: 'Release the notes before the rests cleanly. The silence is part of the rhythm.',
    key: 'G',
    meter: '4/4',
    bpm: 92,
    right:
      'G4^4 Re D4e^1 G4 Re D4e | G4e^2 D4e^1 G4e B4e D5h^5 | C5^5 Re A4e^3 C5 Re A4e | C5e^5 A4e F#4e^2 A4e D4h^1 | G4^4 Re D4e^1 G4 Re D4e | G4e^2 D4e^1 G4e B4e D5h^5 | C5^5 Re A4e^3 C5 Re A4e | C5e^5 A4e F#4e^2 A4e D4h^1 | G4w^4',
    chords: 'G | G | D7 | D7 | G | G | D7 | D7 | G',
    style: 'held',
  },
  {
    id: 'la-cucaracha',
    title: 'La Cucaracha',
    from: 'Mexican corrido',
    lesson: 'offbeat',
    idea: 'Three quick notes start after the beat and push into the next bar.',
    tip: 'Count “one and two and three and”. The tune comes back in on “and”.',
    key: 'F',
    meter: '3/4',
    bpm: 108,
    right:
      'R Re C4e^1 C4e C4e | F4^3 A4e^5 C4e^1 C4e C4e | F4^3 A4h^5 | F4e^4 F4e E4e E4e D4e D4e | C4q.^1 C4e C4e C4e | E4^3 G4e^5 C4e^1 C4e C4e | E4^3 G4h^5 | C5e^4 D5e C5e Bb4e A4e G4e^2 | F4h.^1',
    chords: '- | F | F | F | C7 | C7 | C7 | C7 | F',
    style: 'waltz',
  },
  {
    id: 'morning-mood',
    title: 'Morning Mood',
    from: 'Edvard Grieg, 1875',
    lesson: 'offbeat',
    idea: 'Six quick notes in two groups of three. Feel two slow beats, not six.',
    tip: 'Lean on the first note of each group and let the other two float.',
    key: 'C',
    meter: '6/8',
    bpm: 50,
    right:
      'G4e^5 E4e^3 D4e C4e D4e E4e | G4e E4e D4e C4e D4e E4e | G4e^4 E4e^2 G4e A4e^5 E4e A4e | G4e^5 E4e^3 D4e C4q.^1 | G4e^5 E4e^3 D4e C4e D4e E4e | G4e E4e D4e C4e D4e E4e | G4e^4 E4e^2 G4e A4e^5 E4e A4e | G4e^5 E4e^3 D4e C4q.^1',
    chords: 'C | C | Am | C | Am | Am | F | C',
    style: 'held',
  },
  {
    id: 'silent-night',
    title: 'Silent Night',
    from: 'Franz Xaver Gruber, 1818',
    lesson: 'broken',
    idea: 'Each left-hand chord opens out into three single notes.',
    tip: 'Play the left hand as solid chords once. Then unfold the same shapes.',
    key: 'C',
    meter: '3/4',
    bpm: 88,
    right:
      'G4q.^3 A4e G4 | E4h.^1 | G4q.^3 A4e G4 | E4h.^1 | D5h^5 D5 | B4h.^3 | C5h^4 C5 | G4h.^1 | A4h^2 A4 | C5q.^4 B4e A4 | G4q.^3 A4e G4 | E4h.^1 | A4h^2 A4 | C5q.^4 B4e A4 | G4q.^3 A4e G4 | E4h.^1 | D5h^3 D5 | F5q.^5 D5e B4^1 | C5h.^2 | E5h.^4 | C5^5 G4^3 E4 | G4q.^4 F4e D4^1 | C4h.^1',
    chords:
      'C | C | C | C | G7 | G7 | C | C | F | F | C | C | F | F | C | C | G7 | G7 | C | C | C | G7 | C',
    style: 'walk',
  },
  {
    id: 'greensleeves',
    title: 'Greensleeves',
    from: 'English ballad, 1580',
    lesson: 'broken',
    idea: 'A minor key, a rolling left hand and a tune that rises in the middle.',
    tip: 'The G♯ leans up into A. Wait for it rather than rushing through.',
    key: 'A minor',
    meter: '3/4',
    bpm: 96,
    right:
      'Rh A4^1 | C5h^2 D5 | E5q.^4 F5e E5 | D5h B4^1 | G4q.^1 A4e B4 | C5h^4 A4 | A4q.^3 G#4e A4 | B4h^4 G#4^2 | E4h^1 A4^1 | C5h^2 D5 | E5q.^4 F5e E5 | D5h B4^1 | G4q.^1 A4e B4 | C5q.^5 B4e A4 | G#4q.^3 F#4e^2 G#4 | A4h.^4 | G5h.^5 | G5q. F#5e E5 | D5h B4^1 | G4q.^1 A4e B4 | C5h^4 A4 | A4q.^3 G#4e A4 | B4h^4 G#4^2 | E4h.^1 | G5h.^5 | G5q. F#5e E5 | D5h B4^1 | G4q.^1 A4e B4 | C5q.^5 B4e A4 | G#4q.^3 F#4e^2 G#4 | A4h.^4',
    chords:
      '- | Am | Am | G | G | Am | Am | E | E | Am | Am | G | G | Am | E | Am | C | C | G | G | Am | Am | E | E | C | C | G | G | Am | E | Am',
    style: 'walk',
  },

  {
    id: 'londonderry',
    title: 'Londonderry Air',
    from: 'Irish air',
    lesson: 'flat-scales',
    idea: 'A long tune in F major over a left hand that never stops.',
    tip: 'Shape the tune in four-bar breaths. Mark where your hand moves before you start.',
    key: 'F',
    meter: '4/4',
    bpm: 66,
    right:
      'Rh Re E4e^1 F4e G4e | A4q.^4 G4e A4e D5e^5 C5e A4e | G4e^4 F4e D4^1 Re F4e^1 A4e Bb4e | C5q.^4 D5e C5e A4e F4e^1 A4e | G4h^2 Re E4e^1 F4e G4e | A4q.^4 G4e A4e D5e^5 C5e A4e | G4e^4 F4e D4e C#4e^1 D4e E4e F4e^1 G4e | A4q.^3 Bb4e A4e G4e F4e G4e | F4h Re C5e^1 D5e E5e | F5q.^4 E5e E5e D5e C5e^5 A4e | C5e^5 A4e F4^1 Re C5e^1 D5e E5e | F5q.^4 E5e E5e D5e C5e^5 A4e | G4h^2 Re C5e^1 C5e C5e | A5q.^5 G5e G5e F5e D5e^2 F5e | C5e^5 A4e F4^1 Re E4e^1 F4e G4e | A4e^3 D5e^5 C5e A4e G4e^4 F4e D4e^1 E4e | F4w',
    chords:
      '- | F | Bb | F | C7 | F | Dm | F C7 | F | Bb F | F | Bb F | C7 | F Bb | F | F C7 | F',
    style: 'rolling',
  },
  {
    id: 'mountain-king',
    title: 'In the Hall of the Mountain King',
    from: 'Edvard Grieg, 1875',
    lesson: 'parallel',
    idea: 'First a creeping bass. Then both hands play the tune together.',
    tip: 'Learn the second half one hand at a time, two octaves apart.',
    key: 'A minor',
    meter: '4/4',
    bpm: 84,
    right: king + ' | ' + king + ' | A4w^1',
    left:
      'A2^5 E3^1 A2 E3 | A2 E3 A2 E3 | A2 E3 A2 E3 | C3^5 G3^1 C3 G3 | ' +
      'A2e^5 B2e C3e D3e E3e^1 C3e E3 | D#3e^1 B2e^3 D#3 D3e^1 Bb2e^3 D3 | A2e^5 B2e C3e D3e E3e^1 C3e E3e A3e^1 | G3e^1 E3e C3e^5 E3e G3h | A2w^5',
    chords: 'Am | B | Am | C | Am | B | Am | C | Am',
  },
  {
    id: 'aura-lee',
    title: 'Aura Lee',
    from: 'George Poulton, 1861',
    lesson: 'bass-pattern',
    idea: 'Low, high, middle, high. The left hand keeps rocking while the tune sings.',
    tip: 'Play the left hand until you can talk over it. Then add the tune.',
    key: 'C',
    meter: '4/4',
    bpm: 76,
    right:
      'G4^1 C5^4 B4 C5 | D5^5 A4^2 D5h | C5^4 B4 A4 B4 | C5w | G4^1 C5^4 B4 C5 | D5^5 A4^2 D5h | C5^4 B4 A4 B4 | C5w | E5^5 E5 E5h | E5 E5 E5h | E5 D5 C5 D5 | E5w | E5^4 E5 F5 E5 | D5^5 A4^2 D5h | C5^4 B4 A4 B4 | C5w',
    chords: 'C | D7 | G7 | C | C | D7 | G7 | C | C | E | Am | C | A | D7 | G7 | C',
    style: 'alberti',
  },
  {
    id: 'korobeiniki',
    title: 'Korobeiniki',
    from: 'Russian folk song',
    lesson: 'bass-pattern',
    idea: 'A dance. The left hand jumps between a low note and a chord on every beat.',
    tip: 'Keep the left hand close to the keys. The upper two notes are lighter.',
    key: 'A minor',
    meter: '4/4',
    bpm: 104,
    right:
      'E4q.^1 G#4e^2 B4^4 G#4e E4e | A4q.^1 C5e^2 E5^5 D5e C5e | B4q.^1 C5e D5 E5 | C5^3 A4^1 A4h | ' +
      korobeiniki +
      ' | ' +
      korobeiniki,
    chords: 'E | Am | E | Am | Dm | Am | E | Am | Dm | Am | E | Am',
    style: 'oom',
  },
  {
    id: 'canon',
    title: 'Canon in D',
    from: 'Johann Pachelbel, around 1690',
    lesson: 'bass-by-ear',
    idea: 'Eight bass notes repeat all the way through. Everything else is built on them.',
    tip: 'Know the bass from memory first. Listen to it while the right hand gets busier.',
    key: 'D',
    meter: '4/4',
    bpm: 76,
    right:
      'F#5h^4 E5h | D5h C#5h^1 | B4h^3 A4h | B4h^2 C#5h | D5h^4 C#5h | B4h A4h^1 | G4h^3 F#4h | G4h^3 E4h^1 | D5^1 F#5 A5 G5 | F#5^4 D5 F#5 E5 | D5^3 B4 D5 A5^5 | G5^4 B5 A5 G5 | F#5w^3',
    left: 'D3h^2 A2h^5 | B2h F#2h^5 | G2h^4 D3h^1 | G2h A2h | D3h^2 A2h^5 | B2h F#2h^5 | G2h^4 D3h^1 | G2h A2h | D3h^2 A2h^5 | B2h F#2h^5 | G2h^4 D3h^1 | G2h A2h | D3w^1',
    chords:
      'D A | Bm F#m | G D | G A | D A | Bm F#m | G D | G A | D A | Bm F#m | G D | G A | D',
  },
  {
    id: 'scarborough-fair',
    title: 'Scarborough Fair',
    from: 'English ballad',
    lesson: 'read-sharps',
    idea: 'It sounds minor until one bright B natural. Six rolling notes fill each bar.',
    tip: 'Listen for bar 7, where the B lifts the whole tune.',
    key: 'D dorian',
    meter: '3/4',
    bpm: 88,
    right:
      'D4h^1 D4 | A4^5 G4 A4 | E4q.^2 F4e E4 | D4h. | R A4^1 C5 | D5h^4 C5 | A4^2 B4 G4^1 | A4h. | Rh D5^5 | D5h D5 | C5h A4 | A4^4 G4 F4 | E4^3 C4h^1 | Rh. | D4h^1 A4^5 | G4h F4 | E4^3 D4 C4 | D4h.^2',
    chords:
      'Dm | Dm | C | Dm | Dm | F | G | Dm | Dm | Dm | F | F | C | C | Dm | C | C | Dm',
    style: 'rolling',
  },
  {
    id: 'swan-lake',
    title: 'Theme from Swan Lake',
    from: 'Pyotr Ilyich Tchaikovsky, 1877',
    lesson: 'read-sharps',
    idea: 'One long singing line over broken chords, with a G♯ hiding in the bass.',
    tip: 'Hold the opening note fully. The left hand moves, but the tune is still speaking.',
    key: 'A minor',
    meter: '4/4',
    bpm: 72,
    right:
      'E5h^5 A4e^1 B4e C5e D5e | E5q.^5 C5e E5q. C5e | E5q.^5 A4e^1 C5e^3 A4e^2 F4e^1 C5e^5 | A4h^3 Re D5e^4 C5e B4e | E5h^5 A4e^1 B4e C5e D5e | E5q.^5 C5e E5q. C5e | E5q.^5 A4e^1 C5e^3 A4e^2 F4e^1 C5e^5 | A4w^3',
    chords: 'Am | Am | F | F E | Am | Am | F | Am',
    style: 'rolling',
  },
];

export const tuneById = (id?: string | null) => tunes.find((t) => t.id === id);
export const tuneUrl = (tune: Tune) => '#/tunes?tune=' + tune.id;

const stageOfLesson = new Map(
  syllabus.flatMap((stage) => stage.lessons.map((l) => [l.id, stage.id] as const))
);
export const stageIdOf = (tune: Tune) => stageOfLesson.get(tune.lesson)!;
export const tunesFor = (stageId: string) =>
  tunes.filter((t) => stageIdOf(t) === stageId);
export const handsOf = (tune: Tune) =>
  tune.left || tune.style ? (tune.right ? 'Both hands' : 'Left hand') : 'Right hand';
