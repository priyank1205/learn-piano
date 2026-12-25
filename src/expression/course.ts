import type { CourseId } from '../song/course/plan.ts';
import { courses } from '../song/course/plan.ts';
import { workFor } from '../diploma/course.ts';

export const chapters = [
  'Touch and release',
  'Voices in conversation',
  'Time and resonance',
  'The shape of a performance',
];
export const skills = {
  touch: 'Touch',
  colour: 'Dynamics',
  voice: 'Voicing',
  time: 'Phrasing',
  pedal: 'Pedal',
};
export type Skill = keyof typeof skills;
type Reading = [feeling: string, action: string];
function lesson(
  id: string,
  song: CourseId,
  from: number,
  to: number,
  skill: Skill,
  title: string,
  isolate: string,
  a: Reading,
  b: Reading,
  question: string,
  repair: string,
  carry: string
) {
  return {
    id,
    song,
    from,
    to,
    skill,
    title,
    isolate,
    readings: [a, b] as const,
    question,
    repair,
    carry,
  };
}
export type Lesson = ReturnType<typeof lesson>;
const elise = 'fur-elise',
  fugue = 'mutopia-988',
  allegro = 'mutopia-1211',
  left = 'mutopia-484',
  andante = 'mutopia-288',
  brahms = 'mutopia-535',
  harp = 'mutopia-489',
  five = 'mutopia-596',
  presto = 'mutopia-1277',
  storm = 'mutopia-743';

// The numbers refer to the same practice editions as the diploma lessons.
// Alternatives are listening experiments. The performer chooses the reading.
export const studies = [
  lesson(
    'whisper',
    elise,
    1,
    4,
    'touch',
    'A question in the dark',
    'Hum the opening turn. Imagine someone answering from across the room.',
    [
      'Intimate',
      'Begin close to the key surface. Connect the turn and soften the way out of it.',
    ],
    [
      'Searching',
      'Keep the first sound quiet. Give the returning note a clearer edge, then let it go.',
    ],
    'Did the opening sound settled or as if it needed an answer?',
    'Play only the turn. Keep its pulse identical twice and change just the release before the reply.',
    'Keep that character when the bass comes in. Let the first reply complete the sentence.'
  ),
  lesson(
    'echo',
    elise,
    5,
    8,
    'time',
    'Time for an answer',
    'Sing the reply twice. Tap a quiet pulse and notice where you want to breathe.',
    [
      'Certain',
      'Keep the pulse moving straight through the answer. Connect the notes into one thought.',
    ],
    [
      'Hesitant',
      'Leave a little air before one reply. Give the borrowed time back gradually before the end.',
    ],
    'Did the answer sound immediate or did it seem to hesitate?',
    'Tap the first beat of two neighbouring bars. Fit the breath between them without moving the second tap.',
    'Play from the preceding bar and keep the bass steady as the reply takes a breath.'
  ),
  lesson(
    'spark',
    allegro,
    1,
    4,
    'touch',
    'The spring in a gesture',
    'Play the climbing gesture alone at an easy pace. Hear its destination before you start.',
    ['Playful', 'Use light, short releases. Let the answering chords spring back.'],
    [
      'Defiant',
      'Keep the climb light. Give the arrival a firmer centre and a decisive release.',
    ],
    'Was it the climb or the reply that gave the phrase its character?',
    'Play only the arrival twice. Change the end of the chord while keeping its start in time.',
    'Carry the chosen articulation across the next entrance. Respect the rests in your edition.'
  ),
  lesson(
    'hush',
    andante,
    4,
    7,
    'colour',
    'Quiet with a centre',
    'Try the chord progression very slowly. Listen until each bass sound begins to fade.',
    [
      'Still',
      'Keep the attacks close in level and the bass quiet enough to hear each release.',
    ],
    [
      'Expectant',
      'Choose a destination chord. Save a little more sound for it, then return to quiet.',
    ],
    'Could you point to a destination, or did the chords feel suspended?',
    'Alternate two adjacent chords until every note speaks at a quiet level. Put the bass back last.',
    'Keep the opening pace while the chords change colour. Project to the back of the room.'
  ),
  lesson(
    'flight',
    presto,
    1,
    4,
    'touch',
    'Urgency without weight',
    'Start well under tempo. Play the chord and just the first moving group.',
    [
      'Nervous energy',
      'Leave a crisp edge on the chord. Let the small notes flicker away from it.',
    ],
    [
      'Determination',
      'Give the chord more length within its marking. Aim the moving notes towards the next beat.',
    ],
    'Was the energy in the release or in the drive towards the next beat?',
    'Take out the middle notes. Find a clean rebound between the chord and the next beat before filling in.',
    'Keep the same character in the second group. Stop before the motion begins to feel forced.'
  ),

  lesson(
    'answer',
    fugue,
    5,
    8,
    'voice',
    'Follow the reply down',
    'Sing the entering lower line. Play it alone with the same speech rhythm as the opening.',
    [
      'One speaker',
      'Let the upper voice keep its colour while the answer enters quietly beneath it.',
    ],
    [
      'Two speakers',
      'Bring the lower entry forward. Let the continuing upper voice step back.',
    ],
    'Which line could you sing back immediately?',
    'Play the lower entry and only the first upper sound. Add one upper note at a time without covering the reply.',
    'Carry the lead through the overlap and hand it back without breaking either line.'
  ),
  lesson(
    'inner',
    brahms,
    17,
    20,
    'voice',
    'A voice inside the chord',
    'Pick out an inner note from the first chord. Follow its nearest continuation in your score.',
    [
      'Confiding',
      'Let the inner voice come closer while the outer notes frame it softly.',
    ],
    [
      'Open-hearted',
      'Restore the upper melody. Let the middle sound like a quiet response.',
    ],
    'Did your ear stay on top or turn towards the middle?',
    'Hold the outer notes silently, sound the inside line alone, then reintroduce the frame quietly.',
    'Choose the exact moment the listener should notice the other voice. Preserve the bass line through it.'
  ),
  lesson(
    'veil',
    harp,
    2,
    5,
    'voice',
    'A melody above the ripple',
    'Play just the melody on the beat. Sing through the distance between those notes.',
    [
      'Distant',
      'Keep the melody close to the surrounding colour. Make the ripple almost weightless.',
    ],
    [
      'Radiant',
      'Give the melody a more distinct attack. Keep each accompanying group at one quiet level.',
    ],
    'Could the listener follow the tune without hearing a row of separate accents?',
    'Play the melody and the first inside note of each group. Make the second much quieter, then add the rest.',
    'Listen for one long melodic line across the bar lines. Keep the rippling notes in the background.'
  ),
  lesson(
    'depth',
    five,
    73,
    76,
    'voice',
    'Hold a line in a crowd',
    'Trace the slow subject in a full score. Sing it while you play the bass alone.',
    [
      'Grounded',
      'Let the bass give the direction. Keep the faster strands in the distance.',
    ],
    [
      'Illuminated',
      'Follow the long subject to its end, even when another voice becomes more active.',
    ],
    'Which strand held your attention when several moved at once?',
    'Reduce the texture to two lines. Sing one, play the other, then exchange them before restoring the texture.',
    'Decide which entry takes over next. Check the written lengths with a teacher on the full instrument.'
  ),
  lesson(
    'declaration',
    storm,
    10,
    13,
    'voice',
    'A declaration over motion',
    'Speak the upper rhythm including its rests. Play the moving bass quietly underneath your voice.',
    [
      'Commanding',
      'Project the upper declarations and keep the bass motion even under their attacks.',
    ],
    [
      'Restless',
      'Give the moving bass a longer direction of its own. Leave room for the upper answers.',
    ],
    'Did you hear a voice above the motion or a current pulling the phrase forward?',
    'Reduce the bass to the landing notes. Add one moving group under a single upper statement at half pace.',
    'Keep the two layers distinct through the loudest chord. Leave room for a later climax.'
  ),

  lesson(
    'breath',
    left,
    9,
    12,
    'time',
    'Borrow a moment and return it',
    'Tap two broad beats per bar. Sing the answer while the tapping continues.',
    [
      'Restrained',
      'Keep the left hand regular. Let the melody breathe through a lighter release.',
    ],
    [
      'Longing',
      'Let one melodic arrival take a little more time. Gradually recover the pulse by the next bar.',
    ],
    'Where could you feel the underlying beat return?',
    'Mark two landing beats and tap them before and after the stretch. Make the stretch smaller until the second lands naturally.',
    'Play in from the preceding bar and out beyond the arrival. Keep the bass travelling without a lurch.'
  ),
  lesson(
    'air',
    harp,
    21,
    24,
    'pedal',
    'Clear water between harmonies',
    'Play only the bass changes. Listen to the old harmony fade as you lift the pedal.',
    [
      'Transparent',
      'Release fully at each change. Catch the new sound after the attack.',
    ],
    [
      'Luminous',
      'Where the harmony permits, leave more resonance between attacks. Clear before the bass clouds.',
    ],
    'Did the bass change cleanly while the melody still sang?',
    'Test the change with two bass sounds. Slow the lift down until you hear the old sound disappear, then shorten it.',
    'Check from further away. Choose the least pedal that still carries the melody across the change.'
  ),
  lesson(
    'distance',
    brahms,
    65,
    68,
    'pedal',
    'Warmth without a blurred bass',
    'Identify two changing bass notes. Try the connection with your fingers before adding pedal.',
    ['Close', 'Use small, frequent clears. Listen for the inside reply to emerge.'],
    [
      'Spacious',
      'Allow more ring on stable harmony. If the pedal responds gradually, explore a partial lift.',
    ],
    'Did the harmony stay legible under the changing upper sound?',
    'Compare one full lift to a smaller lift while listening only to the low register. Return to a full lift if the bass smears.',
    'Retest in the room after moving the listening position. Keep each new bass audible through the warmth.'
  ),
  lesson(
    'stillness',
    andante,
    57,
    60,
    'time',
    'Stillness inside motion',
    'Tap the pace of the opening theme. Play only the first attack of each beat here.',
    [
      'Processional',
      'Keep that pace audible under every small group. Avoid extra weight at the bar lines.',
    ],
    [
      'Breathing',
      'Allow one arrival to expand slightly. Bring the next group back into the original pace.',
    ],
    'Could you tap the theme through the moving notes?',
    'Alternate one bar of bare beats with one full bar. Keep both the same length before adding flexibility.',
    'Begin in the slower texture and cross the change without a new basic speed.'
  ),
  lesson(
    'silence',
    storm,
    37,
    40,
    'pedal',
    'A dramatic clearing',
    'Find the point where the chord should stop ringing. Play its release in silence before trying the passage.',
    [
      'Incisive',
      'Clear the old harmony distinctly. Let the next attack speak out of the space.',
    ],
    [
      'Sweeping',
      'Keep the chord alive a little longer. Clear it in time for the next bass to speak cleanly.',
    ],
    'Did a gap or a continuous sweep make the next entry more compelling?',
    'Practise the chord, pedal lift and next bass alone. Listen for any old pitch that survives the lift.',
    'Approach from the moving line. Give the silence a place in the pulse and match the room.'
  ),

  lesson(
    'return',
    allegro,
    109,
    112,
    'colour',
    'The return has a memory',
    'Recall the opening climb. Decide what the listener now knows that they did not know at the start.',
    [
      'Recognition',
      'Keep a familiar dynamic outline and release. Let the listener recognise the gesture quickly.',
    ],
    [
      'Changed resolve',
      'Begin further back. Bring the reply closer than it was in the opening.',
    ],
    'What made this feel like a return, and what felt different?',
    'Compare the first beat of each statement. Keep the articulation identical and alter only the dynamic distance.',
    'Give the return its own weight while reserving the greatest intensity for the ending.'
  ),
  lesson(
    'shadow',
    left,
    41,
    44,
    'colour',
    'After the summit',
    'Recall the previous high point, then sing the returning thought under your breath.',
    [
      'Exhausted',
      'Let the return begin quietly and lose weight towards the end. Keep a clear core to each sound.',
    ],
    [
      'Renewed',
      'Keep something in reserve at first. Let the melody gather strength towards the next phrase.',
    ],
    'Did this sound like an ending or a fresh beginning?',
    'Play the melody alone at two nearby dynamic levels. Keep the left hand at the quieter level in both versions.',
    'Bring the sound down from the preceding phrase without losing the long pulse.'
  ),
  lesson(
    'space',
    fugue,
    33,
    36,
    'time',
    'One breath between entries',
    'Speak each entry separately. Find where a voice can release while another one continues.',
    [
      'Continuous',
      'Keep the underlying pulse flowing and let the continuing voice cover the handover.',
    ],
    [
      'Conversational',
      'Shorten the end of the outgoing voice slightly so the new entrance has space.',
    ],
    'Where did one thought end and the next begin?',
    'Play two voices only. Count through the release and resist adding an extra beat before the next entry.',
    'Shape the join over several entries without a general slowdown.'
  ),
  lesson(
    'sing',
    presto,
    60,
    63,
    'time',
    'Change character without losing pace',
    'Trace the outside voices of the singing passage. Tap the large beats from the opening.',
    [
      'Poised',
      'Keep the beat clear through the change and give the upper notes more length.',
    ],
    [
      'Yearning',
      'Let the line lean into one chosen arrival. Let the following beats flow onwards.',
    ],
    'Did the singing line feel like part of the same movement?',
    'Play the outer voices only through the join. Keep tapping while you sing the new line.',
    'Start before the new colour arrives and carry the same pulse out of it.'
  ),
  lesson(
    'reserve',
    five,
    97,
    100,
    'colour',
    'Save the final light',
    'Identify the subject in the full texture. Decide how much intensity the ending still needs.',
    [
      'Gathering',
      'Build across the entries in small steps, keeping one more level in reserve.',
    ],
    [
      'Inevitable',
      'Begin with a broader sound. Hold the level steady while the lines gather momentum.',
    ],
    'Did you hear one long direction or a series of local peaks?',
    'Mark the quietest and strongest attacks in this span. Rehearse just those two, then restore the steps between them.',
    'Play into the next phrase. Keep the subject recognisable and enough dynamic room for the final cadence.'
  ),
];
export const chapterOf = (t: Lesson) => Math.floor(studies.indexOf(t) / 5);
export const studyFor = (id?: string | null) => studies.find((t) => t.id === id);
export const nameOf = (t: Lesson) => workFor(t.song)?.name ?? 'Für Elise';
export const studio = '#/musicality?expression';
export const link = (t: Lesson) => studio + '=' + t.id;
export const spanOf = (t: Lesson, wide: boolean) =>
  wide
    ? { from: Math.max(1, t.from - 2), to: Math.min(courses[t.song].bars, t.to + 2) }
    : { from: t.from, to: t.to };
export const selection = (t: Lesson, wide: boolean) => ({
  song: t.song,
  part: 'together' as const,
  full: true,
  compact: false,
  ...spanOf(t, wide),
});
