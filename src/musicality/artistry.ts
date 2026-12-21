import type { CourseId } from '../song/course/plan.ts';
import type { Check } from '../coaching/review.ts';
import { reviewPlan } from '../coaching/review.ts';

export const colours = {
  line: ['Even balance', 'Right leads', 'Left leads'],
  touch: ['Lifted', 'Natural', 'Connected'],
  time: ['Steady', 'Give and recover', 'Broaden the close'],
  ring: ['Dry', 'Catch each beat', 'Carry through the bar'],
} as const;
export type Shape = Record<keyof typeof colours, 0 | 1 | 2> & { peak: number };
export type Reading = { shape: Shape; intention: string };
export type ArtReview = Check & Reading;
export type ArtState = {
  drafts?: Record<string, Reading & { ts: number }>;
  reviews?: ArtReview[];
};
export type ArtLesson = {
  id: string;
  group: string;
  title: string;
  song: CourseId;
  from: number;
  to: number;
  prep: string;
  score: string;
  style: string;
  listen: string;
  tryIt: string;
  question: string;
  repair: string;
  a: Shape;
  b: Shape;
};
const baroque = 'Baroque',
  classical = 'Classical',
  romantic = 'Romantic',
  french = 'French colour';
export const styleLinks: Record<string, [string, string]> = {
  [baroque]: [
    'Netherlands Bach Society · BWV 846',
    'https://www.bachvereniging.nl/en/bwv/bwv-846',
  ],
  [classical]: [
    'Juilliard · Classical phrasing in Clementi',
    'https://courses.edx.org/asset-v1%3AJuilliardX%2BJX005x%2B3T2017%2Btype%40asset%2Bblock/Sonatina_in_C_Major__Op._36__No._1_I._Allegro_Muzio_Clementi_Practice_Guide.pdf',
  ],
  [romantic]: [
    'Pianist · Chopin’s E minor Prelude',
    'https://www.pianistmagazine.com/piano-lesson-on-chopins-prelude-op-28-no-4/',
  ],
  [french]: [
    'Henle · Satie’s Gymnopédies',
    'https://www.henle.de/en/Gymnopedies/HN-1072',
  ],
};
function shape(
  peak: number,
  line: Shape['line'] = 0,
  touch: Shape['touch'] = 1,
  time: Shape['time'] = 0,
  ring: Shape['ring'] = 0
): Shape {
  return { peak, line, touch, time, ring };
}
const bach = 'prelude-in-c',
  clementi = 'sonatina-in-c',
  elise = 'fur-elise',
  chopin = 'prelude-in-e-minor',
  satie = 'gymnopedie';
export const artistry: ArtLesson[] = [
  {
    id: 'question',
    group: classical,
    title: 'Ask a question in four bars',
    song: elise,
    from: 1,
    to: 4,
    prep: 'elise-line',
    score:
      'E and D♯ circle each other. The low A enters in bar 2, just as the melody lands on A.',
    style:
      'Try a clear, speaking rhythm. Keep the opening turn light enough that the arrival on A can answer it.',
    listen: 'Does the phrase lean into the first bass note or keep reaching past it?',
    tryIt:
      'Sing the opening to A. Play it once with A as the destination, then carry the line through A to the next bar.',
    question: 'Where did the phrase first feel settled?',
    repair:
      'Play only the turn and its landing. Leave a breath after A, then keep that direction when you remove the breath.',
    a: shape(2, 1),
    b: shape(3, 1),
  },
  {
    id: 'speech',
    group: classical,
    title: 'Make short notes speak',
    song: clementi,
    from: 1,
    to: 4,
    prep: 'slurs',
    score:
      'The opening C, E, C, G idea returns in bar 2 with a different ending. A quicker line follows.',
    style:
      'Think of the repeated idea as two sentences. The space between notes can make the change of ending audible at the same tempo.',
    listen: 'Which reading gives the first two bars clearer punctuation?',
    tryIt:
      'Speak the rhythm, then play the right hand with two different lengths. Add a quiet bass without changing tempo.',
    question: 'Could you hear the different endings without seeing the keys?',
    repair:
      'Take the first two bars alone. Change only the length of the right-hand notes.',
    a: shape(2, 1, 0),
    b: shape(2, 1, 2),
  },
  {
    id: 'return',
    group: classical,
    title: 'Make a reprise sound intentional',
    song: clementi,
    from: 16,
    to: 19,
    prep: 'terrace',
    score: 'The opening figure comes back in bar 16. The longer run enters in bar 18.',
    style:
      'Let the listener recognise the return. Keep one feature of the opening and change another as if the speaker has changed their mind.',
    listen: 'Does the repeated idea arrive confidently or grow into the run?',
    tryIt:
      'Play bars 1–4, then 16–19. Keep the articulation and move the strongest bar. Leave the final note lighter than the peak.',
    question: 'What stayed recognisable when the phrase returned?',
    repair:
      'Alternate just bars 1 and 16. Give each a different dynamic weight at the same speed.',
    a: shape(16, 1, 0),
    b: shape(18, 1, 0),
  },
  {
    id: 'harmony',
    group: baroque,
    title: 'Hear chords inside the pattern',
    song: bach,
    from: 1,
    to: 4,
    prep: 'canopy',
    score:
      'Bach repeats a broken-chord pattern. The lower C stays while the notes above it change in bar 2.',
    style:
      'Keep the subdivision dependable. Let the changing harmony give the pattern direction, without an accent on every high note.',
    listen:
      'Follow the two lower notes, then the upper pattern. Which pulls your ear forward?',
    tryIt:
      'Play the opening two notes of each bar alone. Restore the upper notes at an even pulse and let one layer guide the ear.',
    question: 'Could you hear a change of harmony through the repeated pattern?',
    repair:
      'Play one group per bar and sing the changing note before restoring the repeats.',
    a: shape(3, 1),
    b: shape(3, 2),
  },
  {
    id: 'ground',
    group: baroque,
    title: 'Trace a bass through changing voices',
    song: bach,
    from: 11,
    to: 14,
    prep: 'bass',
    score:
      'The lowest G stays for two bars, then moves down to F. Between those steps the notes inside the harmony move too.',
    style:
      'Imagine two singers sharing a pulse. Let the lower voice speak clearly while the upper notes stay in motion.',
    listen: 'Can you follow the bass when the upper pattern is just as present?',
    tryIt:
      'Play the lower notes and hum G, G, F, F. Add the right hand and keep hearing that path.',
    question: 'Did the change to F register without an extra delay?',
    repair:
      'Play the join from 12 to 13 alone. Keep your voice on the bass while you add just one upper group.',
    a: shape(13, 0),
    b: shape(13, 2),
  },
  {
    id: 'architecture',
    group: baroque,
    title: 'Let the ending grow out of the pulse',
    song: bach,
    from: 33,
    to: 35,
    prep: 'cadence',
    score:
      'The repeated figure opens into two wider sweeps. The hands meet on the last chord.',
    style:
      'Test how much closure the harmony already gives you. Add a little breadth only where it helps the line arrive.',
    listen: 'How much does the pulse change on the approach to the last chord?',
    tryIt:
      'Count the last two sweeps aloud, then let the final sweep take slightly longer. Compare the arrivals.',
    question: 'Did the close sound prepared without stopping the line?',
    repair:
      'Play the final sweep at a steady pace, then add one small breath on the approach to the chord.',
    a: shape(34, 0, 2),
    b: shape(34, 0, 2, 2),
  },
  {
    id: 'song',
    group: romantic,
    title: 'Sing above the repeated chords',
    song: chopin,
    from: 1,
    to: 4,
    prep: 'top',
    score:
      'The right hand circles B and C while the left repeats chords with small internal changes.',
    style:
      'Imagine a singer over a quiet accompaniment. Continuity matters most where the melody is holding one sound.',
    listen: 'Can you keep singing the high note when the harmony shifts underneath?',
    tryIt:
      'Sing while playing the chords. Add the melody and aim for the same effortless projection on every long note.',
    question: 'Could the listener hum the melody after one hearing?',
    repair:
      'Try just the first sustained B over two chords. Let the chord changes stay within the sound of the B.',
    a: shape(3, 0, 2, 0, 1),
    b: shape(3, 1, 2, 0, 1),
  },
  {
    id: 'rubato',
    group: romantic,
    title: 'Borrow time and give it back',
    song: chopin,
    from: 16,
    to: 19,
    prep: 'borrow',
    score:
      'Quick turns lead into a leap to high C in bar 17. The line descends afterwards.',
    style:
      'Use rubato, a small flex in the pulse, to give the leap room. Keep the longer phrase moving toward the same destination.',
    listen:
      'Which version makes more time around the high point and recovers afterwards?',
    tryIt:
      'Walk a steady pulse through the turn. Play it again with a little more space around the leap, then recover over the descent.',
    question: 'Could you feel a continuing pulse underneath the freedom?',
    repair:
      'Count only the starts of bars 16 and 19. Bring the second arrival back to the same place in both readings.',
    a: shape(17, 1, 2, 0, 1),
    b: shape(17, 1, 2, 1, 1),
  },
  {
    id: 'exchange',
    group: romantic,
    title: 'Pass the spotlight to the left',
    song: 'arabesque',
    from: 19,
    to: 22,
    prep: 'exchange',
    score:
      'In Burgmüller’s Arabesque, the left hand takes the running figure and the right plays short replies.',
    style:
      'Treat the étude as a conversation. The quickest part can lead for a moment without drowning the answer.',
    listen: 'Which version makes the running figure sound like the main character?',
    tryIt:
      'Sing the lower run alone. Add the two upper replies in the spaces you hear. Change the balance for a second take.',
    question: 'Could you follow the lower line all the way through?',
    repair:
      'Alternate one left-hand run with its reply. Join them at the same slow pulse.',
    a: shape(21, 1, 0),
    b: shape(21, 2, 0),
  },
  {
    id: 'space',
    group: french,
    title: 'Leave room around the chord',
    song: satie,
    from: 1,
    to: 4,
    prep: 'space',
    score:
      'A low note on beat one is followed by a higher chord. The pattern alternates between two colours.',
    style:
      'Let the three beats keep moving while the sound hangs in the room. Decide how long the low note should colour the chord.',
    listen: 'Does the bass disappear or keep ringing underneath the higher notes?',
    tryIt:
      'Play one bass and chord with no pedal. On a piano with a pedal, try holding the bass sound through the bar and clearing it for the next.',
    question: 'Could you hear the next bass arrive clearly?',
    repair:
      'Listen across one bar line. Shorten the ring until the new low note has its own space.',
    a: shape(3),
    b: shape(3, 0, 1, 0, 2),
  },
  {
    id: 'distance',
    group: french,
    title: 'Place a melody in the distance',
    song: satie,
    from: 5,
    to: 8,
    prep: 'distance',
    score:
      'The melody enters with F♯ and A above the familiar bass and chord. It settles on a long A in bar 8.',
    style:
      'Keep the dance pulse understated. Try letting the melody emerge from the accompaniment by degrees.',
    listen: 'Which balance places the melody further away while keeping it clear?',
    tryIt:
      'Play the tune alone. Restore the bass first and the middle chords last. Decide how close you want the melody to feel.',
    question: 'Did the melody keep its colour when the chords returned?',
    repair:
      'Leave out the middle chord and play just the two outer lines, then add one chord at a time.',
    a: shape(6, 1, 2, 0, 1),
    b: shape(6, 0, 2, 0, 1),
  },
  {
    id: 'afterglow',
    group: french,
    title: 'Design the last silence',
    song: satie,
    from: 74,
    to: 78,
    prep: 'hall',
    score: 'The E, D, C figure repeats. The texture changes before the final chords.',
    style:
      'Listen to the room after the sound. Choose a pace that leaves the harmony clear and a silence that feels part of the ending.',
    listen:
      'Do the last chords settle more clearly with a steady beat or a broader close?',
    tryIt:
      'Play the closing bars twice. Keep listening after the final release. Decide when the performance is over before moving your hands away.',
    question: 'At what point did the ending feel complete?',
    repair:
      'Play only the final two chords. Listen until the sound fades, then add the preceding bar.',
    a: shape(76, 0, 2, 0, 1),
    b: shape(76, 0, 2, 2, 1),
  },
];
export const artUrl = (id: string) => '#/musicality?artistry=' + encodeURIComponent(id);
export const artForBar = (song: string, bar: number) =>
  artistry.find((l) => l.song === song && l.from <= bar && l.to >= bar);
export function artPlan(state: ArtState | undefined, now: number) {
  const plan = reviewPlan(artistry, state?.reviews, now);
  const pending = plan.progress
    .filter((p) => {
      const draft = state?.drafts?.[p.topic.id];
      return draft && draft.ts <= now && draft.ts > (p.last?.ts ?? 0);
    })
    .sort((a, b) => state!.drafts![b.topic.id]!.ts - state!.drafts![a.topic.id]!.ts)[0];
  return { ...plan, next: pending ?? plan.next };
}

// Short listening landmarks on the way to an uninterrupted performance.
// Bar numbers are the same unfolded numbers as the course and recorder.
type Arc = { points: [number, string][]; ask: string };
export const arcs: Partial<Record<CourseId, Arc>> = {
  'fur-elise': {
    points: [
      [1, 'Choose how close the opening turn should sound. Remember its length.'],
      [
        81,
        'Let the repeated bass change the character. Save room for the climb at bar 99.',
      ],
      [
        104,
        'Recall the opening pulse. Change the colour of the return without losing the tune.',
      ],
    ],
    ask: 'What changed when the familiar melody came back?',
  },
  'sonatina-in-c': {
    points: [
      [1, 'Give the two opening statements distinct endings.'],
      [31, 'Keep the rhythm recognisable as the colour turns darker.'],
      [62, 'Reclaim the opening character. Save the firmest close for the last page.'],
    ],
    ask: 'Where did you hear the main idea change its character?',
  },
  'prelude-in-c': {
    points: [
      [1, 'Choose a pulse that can carry the closing sweeps.'],
      [24, 'Hold the low G in your ear. Let the changing upper notes build tension.'],
      [33, 'Carry the wider gestures to the final chord before you let the pulse go.'],
    ],
    ask: 'Where did you feel the harmony most needed to resolve?',
  },
  'prelude-in-e-minor': {
    points: [
      [1, 'Keep the accompaniment soft enough to leave space for the line.'],
      [16, 'Plan the leap in the next bar. Let the high point have the most room.'],
      [23, 'Listen through the silences. Decide when to release the last chord.'],
    ],
    ask: 'Which arrival felt like the emotional peak?',
  },
  arabesque: {
    points: [
      [3, 'Let the first running figure set a buoyant character.'],
      [19, 'Keep that character as the left hand takes the lead.'],
      [51, 'Shape the final descent toward one clear chord.'],
    ],
    ask: 'Could you follow the tune when the hands exchanged roles?',
  },
  gymnopedie: {
    points: [
      [1, 'Establish a quiet three-beat sway before the tune enters.'],
      [44, 'Bring the returning tune a little closer or place it further away.'],
      [76, 'Keep the bass clear as the texture thickens. Listen beyond the last chord.'],
    ],
    ask: 'How did the distance of the melody change as the piece unfolded?',
  },
};
