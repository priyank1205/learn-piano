import type { SongId } from '../catalog.ts';
import type { SessionRow } from '../../store/types.ts';
import { volumes, type EditionId } from '../editions/index.ts';
import type scores from './scores.json';

export type CourseId = keyof typeof scores | EditionId;
export type Part = 'right' | 'left' | 'together';
export interface Chapter {
  start: number;
  title: string;
  cue: string;
  size?: number;
}
export interface Course {
  meter: number;
  bars: number;
  tempo: number;
  source: string;
  chapters: Chapter[];
}

function section(start: number, title: string, cue: string, size = 2): Chapter {
  return { start, title, cue, size };
}

// Bar numbers follow performance order, including written repeats and both
// endings. Each section gets its own uninterrupted join after the short parts.
export const courses: Record<CourseId, Course> = {
  ...volumes,
  'fur-elise': {
    meter: 3,
    bars: 125,
    tempo: 144,
    source: 'BeethovenLv/WoO59/fur_Elise_WoO59/fur_Elise_WoO59',
    chapters: [
      section(
        1,
        'The opening',
        'Start E5 and D♯5 with fingers 5 and 4. After the turn, land on A4 with your thumb.'
      ),
      section(
        9,
        'The second ending',
        'Repeat the opening. This time A leads straight up through B, C and D.'
      ),
      section(
        17,
        'The singing reply',
        'Let the first note last while the bass rolls. Pass the high E between hands like an echo.'
      ),
      section(
        23,
        'Find the theme again',
        'Listen for E and D♯. Keep alternating evenly as the tune settles back onto A.'
      ),
      section(
        31,
        'Echoes across the keys',
        'Move the whole arm for each octave. Leave room for the other hand to take the next E.'
      ),
      section(
        37,
        'A different exit',
        'Save the new chord shapes for the last bar. Practise landing all the fingers together.'
      ),
      section(
        44,
        'The turn into F major',
        'Place the landing chords first. Play the two quick grace notes just before C. Take this one bar at a time.',
        1
      ),
      section(
        52,
        'The quick runs',
        'Group four short notes to each click. Find the repeated high G before adding the moving notes.',
        1
      ),
      section(
        57,
        'Slow the turn',
        'Listen as the gaps get wider. Keep the click steady while the notes slow down.'
      ),
      section(
        60,
        'Return to A minor',
        'Return to the original fingering. Let the left hand lead each broken chord up to the melody.'
      ),
      section(
        68,
        'The middle echo',
        'Repeat the answering melody. Keep the high exchanges light and even.'
      ),
      section(
        74,
        'The last quiet turn',
        'Watch for the change in the bass. This time the low A keeps repeating.'
      ),
      section(
        81,
        'A steady low A',
        'Tap six even As per bar with a loose wrist. Prepare each right-hand chord before it lands.'
      ),
      section(
        86,
        'Moving chords',
        'Follow the lowest note as it climbs. Keep the repeated upper A in the left hand steady.'
      ),
      section(
        90,
        'The darker reply',
        'Listen for the bass moving from A to B♭ to B. Rest the wrist between groups.'
      ),
      section(
        99,
        'Three climbing groups',
        'Group three notes per click. Let your arm carry the hand up the keyboard instead of stretching.',
        1
      ),
      section(
        102,
        'The chromatic descent',
        'Take one adjacent key at a time. Land on E5 ready for the familiar tune.',
        1
      ),
      section(
        104,
        'The final return',
        'Keep the pulse you found in the descent. The original theme begins immediately.'
      ),
      section(
        112,
        'One last answer',
        'Play the echo once more. Listen for the handoff at the top before coming down.'
      ),
      section(
        118,
        'Home to A',
        'Make the last turn even. Land together on A, let it ring and release both hands.'
      ),
    ],
  },
  'prelude-in-c': {
    meter: 4,
    bars: 35,
    tempo: 68,
    source: 'BachJS/BWV846/wtk1-prelude1/wtk1-prelude1',
    chapters: [
      section(
        1,
        'One flowing pattern',
        'Start with C and E in the left hand. Keep both down while the right plays two groups of three.'
      ),
      section(
        5,
        'Changing colours',
        'Learn the bottom pair first. Let the top three notes change without breaking the pulse.'
      ),
      section(
        11,
        'The moving bass',
        'Follow the lowest note down. Prepare the next shape during the second half of each bar.'
      ),
      section(
        17,
        'A new shape',
        'Practise the first five notes as a group before repeating the top three.'
      ),
      section(
        23,
        'The low G',
        'Return to the low G in time. Listen for what changes above it.'
      ),
      section(
        30,
        'Home to C',
        'Keep the low C steady while the right hand moves freely above it.'
      ),
      section(
        33,
        'The final sweep',
        'Leave the repeating pattern behind. Trace the wider arc and let the last chord ring.',
        1
      ),
    ],
  },
  gymnopedie: {
    meter: 3,
    bars: 78,
    tempo: 66,
    source: 'SatieE/gymnopedie_1/gymnopedie_1',
    chapters: [
      section(
        1,
        'Bass, chord, breathe',
        'Count one, two, three. Drop the bass on one and place the chord on two.'
      ),
      section(
        5,
        'A floating melody',
        'Let the right hand sing above the chord. Move the left hand from the bass to the middle keys.'
      ),
      section(
        13,
        'The longer answer',
        'Hear the melody reach up again. Let it linger over the changes beneath.'
      ),
      section(
        22,
        'A darker colour',
        'Trace the melody with one finger first. Spread wide bass chords gently if needed.'
      ),
      section(
        32,
        'The first ending',
        'Notice F♯ in the second bar here. Leave a breath at the end before returning.'
      ),
      section(
        40,
        'Begin again',
        'Return to the same three-beat sway without rushing the bass.'
      ),
      section(
        44,
        'The melody returns',
        'Keep the top note in your ear as you move between the two chords.'
      ),
      section(
        52,
        'A quieter answer',
        'Play the long notes all the way through the bass changes.'
      ),
      section(
        61,
        'The last build',
        'Prepare the widest shapes before playing. Share the notes between hands if needed.'
      ),
      section(
        71,
        'The minor ending',
        'Listen for F natural in place of F♯. Let the final D minor chord settle.'
      ),
    ],
  },
  arabesque: {
    meter: 2,
    bars: 55,
    tempo: 104,
    source: 'BurgmullerJFF/O100/25EF-02/25EF-02',
    chapters: [
      section(
        1,
        'Set the pulse',
        'Start alone with the left hand. Release the chord between beats.'
      ),
      section(
        3,
        'The five-note turn',
        'Play A, B, C, B, A with fingers 1, 2, 3, 2, 1. Lift together at the end.'
      ),
      section(
        11,
        'The octave reply',
        'Move your hand as a unit on the leaps. Use the rests to travel.'
      ),
      section(
        19,
        'Switch hands',
        'The running notes move to the left hand. Keep the right-hand answers short.'
      ),
      section(
        27,
        'Back to the right',
        'Return to A with your thumb. Keep the runs even all the way to the rest.'
      ),
      section(
        35,
        'Left-hand reprise',
        'Listen for the answering notes. Keep the left-hand turn in one small motion.'
      ),
      section(
        43,
        'The last turns',
        'Leave room at the end of each group before you leap to the next one.'
      ),
      section(
        51,
        'The finish',
        'Find the final chord before you play the descending run. Land both hands together.'
      ),
    ],
  },
  'sonatina-in-c': {
    meter: 4,
    bars: 76,
    tempo: 112,
    source: 'ClementiM/O36/sonatina-1/sonatina-1',
    chapters: [
      section(
        1,
        'The opening question',
        'Begin on C5. Let the two shorter notes answer the first long note.'
      ),
      section(
        9,
        'Up the scale',
        'Look ahead to where the thumb passes under. Let your wrist follow the scale.'
      ),
      section(
        16,
        'Repeat the question',
        'Keep the bass light so you can hear the question returning.'
      ),
      section(
        24,
        'The first close',
        'Use the rests to prepare your leap into the next position.'
      ),
      section(
        31,
        'Into the minor',
        'Locate the black keys before you start. Listen for how the opening changes.'
      ),
      section(
        39,
        'Back in C',
        'Find the opening C one octave lower. Follow the melody back up.'
      ),
      section(
        46,
        'The rising sequence',
        'Play the scale in small groups. Keep the beat as the starting note moves up.'
      ),
      section(
        54,
        'Minor again',
        'Let your hand travel for the octave exchanges. Keep each landing short.'
      ),
      section(
        62,
        'Return home',
        'Recall the opening shape. Keep the quick notes even against the left hand.'
      ),
      section(
        69,
        'A decisive ending',
        'Shape the last scale in groups of four. Let the left hand finish its reply.'
      ),
    ],
  },
  'prelude-in-e-minor': {
    meter: 4,
    bars: 25,
    tempo: 56,
    source: 'ChopinFF/O28/Chop-28-4a/Chop-28-4a',
    chapters: [
      section(
        1,
        'The opening sigh',
        'Play the two Bs as a pickup. Let the next B sing over eight gentle left-hand chords.'
      ),
      section(
        5,
        'One note changes',
        'Look for the finger that moves a half step. Release and repeat the other notes evenly.'
      ),
      section(
        9,
        'A wider melody',
        'Practise the melody in a single breath. Fit the left hand underneath it.'
      ),
      section(
        13,
        'The opening returns',
        'Recall the original B and C. Listen for the different answer this time.'
      ),
      section(
        16,
        'The high point',
        'Slow down for the small turning notes. Practise the leap separately before joining.',
        1
      ),
      section(
        19,
        'Let the line fall',
        'Follow the top note down. Keep the bass moving under the held melody.'
      ),
      section(
        23,
        'Three last chords',
        'Give the silence its full length. Place each chord before moving on.'
      ),
    ],
  },
};
export const isCourse = (id: SongId): id is CourseId => Object.hasOwn(courses, id);
export interface Span {
  from: number;
  to: number;
}
export function chapterSpan(course: Course, chapter: Chapter): Span {
  const next = course.chapters.find((s) => s.start > chapter.start);
  return { from: chapter.start, to: next ? next.start - 1 : course.bars };
}
export function lessons(course: Course, chapter: Chapter): Span[] {
  const { from, to } = chapterSpan(course, chapter);
  const size = chapter.size ?? 2;
  return Array.from({ length: Math.ceil((to - from + 1) / size) }, (_, i) => ({
    from: from + i * size,
    to: Math.min(to, from + (i + 1) * size - 1),
  }));
}
export interface Checkpoint {
  completed: string[];
  last: string;
  compact: boolean;
}
export function courseProgress(rows: readonly SessionRow[], id: CourseId) {
  const visits = rows
    .filter((r) => r.song?.id === id && r.song.course)
    .sort((a, b) => a.startTs - b.startTs);
  const last = visits.at(-1)?.song;
  const completed = new Set(visits.flatMap((v) => v.song!.course!.completed));
  const total = courses[id].chapters.length;
  const joined = courses[id].chapters.filter((c) =>
    completed.has('join-' + c.start)
  ).length;
  return {
    completed,
    joined,
    total,
    last: last?.course?.last,
    compact: last?.course?.compact ?? true,
    bpm: last?.bpm,
    finished: completed.has('run'),
  };
}
