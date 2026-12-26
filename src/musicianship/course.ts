// Short keyboard exercises, written as vertical slices. Read each line left
// to right. One change lasts one beat unless a study specifies its spacing.
export const chapters = [
  {
    name: 'Hear the destination',
    project:
      'Play a phrase from your repertoire twice. Leave its first ending open, then make the arrival sound final. Ask where a listener expected the music to stop.',
  },
  {
    name: 'Follow the harmony',
    project:
      'Find a change of key or borrowed chord in a piece. Play a plain alternative first. Restore the altered note and ask which version changed the colour.',
  },
  {
    name: 'Think in voices',
    project:
      'Sing an inner voice in a piece, play it alone, then put it back. Ask someone to hum the line that stayed with them.',
  },
  {
    name: 'Develop an idea',
    project:
      'Turn a bar of a piece into a short original A–B–A miniature. Change register and harmony in B. Ask someone to signal when they recognise the return.',
  },
];

export const briefs = {
  home: 'End on the home note. Find a different route to it.',
  open: 'Leave a question hanging. End on the fifth of the home scale.',
  step: 'Approach the last note by a semitone, from either side.',
  hold: 'Repeat a pitch across a harmony change, then step down.',
  contrary: 'Move against the bass on at least two changes.',
  pivot: 'Keep a common note through the middle two changes.',
  answer: 'Repeat your opening two-note interval at a different pitch.',
  arc: 'Build to a single high point inside the phrase, then come down.',
  line: 'Connect the entire line in steps of one or two semitones.',
  return: 'Leave your first note and bring it back at the end.',
  invert: 'Reverse the direction of your opening interval at the end, keeping its size.',
};
export type Task = keyof typeof briefs;
export const parts = ['Bass', 'Inner voice', 'Top line'] as const;
export type Part = 0 | 1 | 2;
export type Study = {
  id: string;
  title: string;
  strand: Part;
  other: Part;
  bass: string;
  middle: string;
  top: string;
  chords: string;
  question: string;
  answers: [string, string, string];
  explanation: string;
  focus: string;
  task: Task;
  tryThis: string;
  beats?: number[];
};
export const studies: Study[] = [
  {
    id: 'arrival',
    title: 'Hear home',
    strand: 2,
    other: 0,
    bass: 'C3 F3 G3 C3',
    middle: 'E4 F4 F4 E4',
    top: 'G4 A4 B4 C5',
    chords: 'I IV V7 I',
    focus:
      'Listen for the last two notes pulling together. Sing the highest line before you reach for it.',
    question: 'What makes the last change sound settled?',
    answers: [
      'The dominant resolves to the tonic',
      'The dominant moves to the sixth degree',
      'The bass stays on the dominant',
    ],
    explanation:
      'The leading note rises to the tonic while the seventh of the dominant drops to the third. The two lines resolve in opposite directions.',
    task: 'home',
    tryThis: 'Sing a new route to the tonic. Keep the last note longer than the others.',
  },
  {
    id: 'detour',
    title: 'An unexpected landing',
    strand: 0,
    other: 1,
    bass: 'C3 D3 G3 A3',
    middle: 'G3 A3 B3 C4',
    top: 'E4 F4 F4 E4',
    chords: 'I ii V7 vi',
    focus:
      'Hum the lowest notes. Listen for the bass stepping up at the end instead of falling home.',
    question: 'Which ending fits the last bass note?',
    answers: ['Deceptive, V7 to vi', 'Authentic, V7 to I', 'Half cadence ending on V'],
    explanation:
      'The upper parts resolve as expected, but the bass rises from degree five to six. That last minor chord keeps the phrase open.',
    task: 'open',
    tryThis:
      'Let the fifth hang above the last minor chord as a seventh. Hear how it asks for more.',
  },
  {
    id: 'delay',
    title: 'Delay a resolution',
    strand: 2,
    other: 1,
    bass: 'F3 G3 G3 C3',
    middle: 'A3 D4 D4 E4',
    top: 'C5 C5 B4 C5',
    chords: 'IV Vsus4 V I',
    focus:
      'Find the repeated high note. Its relationship to the bass changes underneath it.',
    question: 'Which pair delays the arrival of the dominant third?',
    answers: ['Fourth down to third', 'Second up to third', 'Seventh up to octave'],
    explanation:
      'The prepared upper note becomes a fourth over the new bass, then falls by step to the third. This exercise rearticulates the suspension so you can hear both functions.',
    task: 'hold',
    tryThis:
      'Keep a note from the first chord over the new bass, then release the tension with a step.',
  },
  {
    id: 'minor',
    title: 'Find the raised seventh',
    strand: 1,
    other: 2,
    bass: 'C3 Ab3 G3 C3',
    middle: 'G4 C4 B3 C4',
    top: 'Eb5 F4 F4 Eb4',
    chords: 'i iv⁶ V7 i',
    focus:
      'Follow the line between the outer voices. Sing the semitone just before the end.',
    question: 'What sharpens the pull back to the minor tonic?',
    answers: [
      'The raised seventh in the dominant',
      'A lowered second over the tonic',
      'An unaltered natural minor seventh',
    ],
    explanation:
      'The dominant has a major third. Its third lies a semitone below the tonic even though the home chord is minor.',
    task: 'step',
    tryThis:
      'Hear the last pitch in your head. Find its nearest neighbour before you land.',
  },
  {
    id: 'applied',
    title: 'A dominant of the dominant',
    strand: 1,
    other: 0,
    bass: 'C3 D3 G3 G3 C3',
    middle: 'E4 F#4 G4 F4 E4',
    top: 'G4 C5 B4 B4 C5',
    chords: 'I V7/V V V7 I',
    focus: 'Catch the altered note in the middle. Which note does it lean towards?',
    question: 'Where does the second chord point?',
    answers: [
      'To the dominant, as a local tonic',
      'To the relative minor',
      'To the subdominant',
    ],
    explanation:
      'The raised fourth leads up to scale degree five. The seventh in the top line moves down. The dominant then turns back towards home.',
    task: 'arc',
    tryThis:
      'Let the highest note arrive when the new dominant is clear. Descend into the final chord.',
  },
  {
    id: 'borrow',
    title: 'Borrow a darker colour',
    strand: 1,
    other: 2,
    bass: 'C3 F3 F3 C3',
    middle: 'G3 A3 Ab3 G3',
    top: 'E4 C4 C4 E4',
    chords: 'I IV iv I',
    focus: 'The bass repeats. Sing the part that changes the colour above it.',
    question: 'What changes between the two middle chords?',
    answers: [
      'The major IV becomes a borrowed minor iv',
      'The bass moves to the relative minor',
      'The tonic becomes a dominant seventh',
    ],
    explanation:
      'Lowering degree six changes the third of IV. The borrowed minor chord returns to the major tonic as that inner line falls another semitone.',
    task: 'pivot',
    tryThis:
      'Find a note shared by the two middle chords. Let the inner voice do the changing.',
  },
  {
    id: 'sixth',
    title: 'Expand an augmented sixth',
    strand: 0,
    other: 2,
    bass: 'C3 Ab2 G2 G2 C3',
    middle: 'E4 C4 B3 F4 E4',
    top: 'G4 F#4 G4 B4 C5',
    chords: 'I It⁺⁶ V V7 I',
    focus:
      'Follow the outer voices. Hear them expand towards the same pitch class in different octaves.',
    question: 'How do the altered notes approach the dominant?',
    answers: [
      'Outwards by semitone',
      'In parallel whole steps',
      'They stay fixed over a moving bass',
    ],
    explanation:
      'The flattened sixth in the bass drops and the raised fourth climbs. Together with the tonic they form an Italian augmented sixth.',
    task: 'contrary',
    tryThis: 'When the bass falls, try rising. Reverse that motion when the bass climbs.',
  },
  {
    id: 'pivot',
    title: 'Change the centre',
    strand: 0,
    other: 1,
    bass: 'C3 A3 D3 G3 D3 G3',
    middle: 'E4 E4 F#4 G4 F#4 G4',
    top: 'G4 C5 C5 B4 A4 B4',
    chords: 'I vi=ii V7/V V V/V V',
    focus: 'Sing the bass. Notice how the new arrival is confirmed a second time.',
    question: 'Which chord belongs to both the starting key and the new dominant key?',
    answers: [
      'vi at home, ii in the new key',
      'IV at home, I in the new key',
      'iii at home, V in the new key',
    ],
    explanation:
      'The second chord has two jobs. A dominant seventh introduces the new leading note, and a second cadence reinforces the new centre.',
    task: 'open',
    tryThis:
      'Finish on degree five of the opening key. This time it can sound like a new home.',
  },
  {
    id: 'ground',
    title: 'Vary a ground bass',
    strand: 0,
    other: 2,
    bass: 'C3 B2 A2 G2 C3 B2 A2 G2',
    middle: 'E4 D4 C4 B3 G3 G3 A3 B3',
    top: 'G4 G4 E4 D4 E4 D4 C4 D4',
    chords: 'I V⁶ vi V I V⁶ vi V',
    focus:
      'Find the four-note foundation that repeats beneath two different upper lines.',
    question: 'What stays identical through both halves?',
    answers: ['The bass pattern', 'The top line', 'Every inner interval'],
    explanation:
      'The bass descends through four scale steps twice. Changing the upper register and contour makes the second pass a variation.',
    task: 'answer',
    tryThis:
      'Invent a two-note call. Move it to another starting pitch and keep the same interval.',
  },
  {
    id: 'pedal',
    title: 'Harmony above a pedal',
    strand: 1,
    other: 2,
    bass: 'G2 G2 G2 G2 G2 C3',
    middle: 'B3 C4 D4 C4 B3 C4',
    top: 'D4 E4 F4 E4 F4 E4',
    chords: 'V I⁶₄ V7 I⁶₄ V7 I',
    focus: 'Ignore the repeated low note for a moment. Track the arch just above it.',
    question: 'What sustains tension through the first five sounds?',
    answers: [
      'A dominant pedal in the bass',
      'A tonic pedal in the top voice',
      'A sequence of root-position chords',
    ],
    explanation:
      'The bass holds degree five while upper notes change. The clashes clear as the bass finally reaches degree one. Here a pedal means a sustained or repeated pitch.',
    task: 'line',
    tryThis:
      'Write a winding stepwise line. A repeated bass gives each new interval a distinct colour.',
  },
  {
    id: 'shells',
    title: 'Connect jazz guide tones',
    strand: 1,
    other: 2,
    bass: 'D3 G2 C3 A2 D3 G2 C3',
    middle: 'F3 F3 E3 G3 F3 F3 E3',
    top: 'C4 B3 B3 C#4 C4 B3 B3',
    chords: 'ii7 V7 Imaj7 V7/ii ii7 V7 Imaj7',
    focus:
      'Follow a chord third as it becomes a seventh without moving. Then hear it fall a semitone.',
    question: 'Which chord tones define these shells above the bass?',
    answers: [
      'Thirds and sevenths',
      'Roots and fifths only',
      'Ninths and thirteenths only',
    ],
    explanation:
      'The fifth can be omitted. The thirds and sevenths reveal chord quality and let the two upper lines travel in small steps.',
    task: 'line',
    tryThis:
      'Stay close to a guide tone. Use a neighbour when the harmony repeats a pitch.',
  },
  {
    id: 'substitute',
    title: 'Replace the dominant',
    strand: 0,
    other: 2,
    bass: 'D3 G2 C3 D3 Db3 C3',
    middle: 'F3 F3 E3 F3 F3 E3',
    top: 'C4 B3 B3 C4 Cb4 B3',
    chords: 'ii7 V7 Imaj7 ii7 ♭II7 Imaj7',
    focus: 'Compare the two bass routes. The upper voices sound the same on both passes.',
    question: 'What lets the second dominant replace the first?',
    answers: [
      'The same tritone with the roles reversed',
      'A shared root',
      'A repeated perfect fifth',
    ],
    explanation:
      'Third and seventh exchange functions in the substitute dominant. One pitch is respelled. The substitute bass can now fall by semitone to the tonic.',
    task: 'step',
    tryThis:
      'Let your new line approach the last chord by a semitone against the descending bass.',
  },
  {
    id: 'echo',
    title: 'Answer in another voice',
    strand: 1,
    other: 2,
    bass: 'C3 F3 C3 G2 A2 G2 C3',
    middle: 'G3 A3 C4 D4 E4 D4 C4',
    top: 'C5 D5 E5 D5 C5 B4 E5',
    chords: 'I ii⁶ I V vi V I',
    focus:
      'Remember the shape of the opening. Listen for its entrance lower down, two changes later.',
    question: 'How does the middle voice borrow the opening?',
    answers: [
      'Delayed imitation an octave down',
      'Retrograde from the first beat',
      'Inversion in the same octave',
    ],
    explanation:
      'The rising steps and falling answer from the upper voice enter lower at change three. The original voice continues above them.',
    task: 'invert',
    tryThis:
      'If your first interval rises, end with the same distance falling. Connect the two ideas freely.',
  },
  {
    id: 'lament',
    title: 'Track a chromatic descent',
    strand: 0,
    other: 1,
    bass: 'C3 B2 Bb2 A2 Ab2 G2',
    middle: 'Eb4 D4 Db4 C4 C4 B3',
    top: 'G4 G4 G4 F4 F4 D4',
    chords: 'i V⁶ v°⁶ IV⁶ iv⁶ V',
    focus:
      'The bass moves by the smallest possible steps. Above it, notice what can stay still.',
    question: 'What unifies this changing harmony?',
    answers: [
      'A chromatic fourth descending in the bass',
      'A rising diatonic sequence',
      'Two consecutive plagal cadences',
    ],
    explanation:
      'The bass spans a perfect fourth in five semitone steps. A repeated upper note makes the changing intervals underneath easier to hear.',
    task: 'contrary',
    tryThis: 'Rise against the falling bass twice. Leave room between your two gestures.',
  },
  {
    id: 'displace',
    title: 'Shift the accents',
    strand: 2,
    other: 1,
    bass: 'C3 F3 G2 C3 A2 D3 G2 C3',
    middle: 'E4 F4 F4 E4 E4 F4 F4 E4',
    top: 'G4 A4 B4 C5 C5 A4 B4 C5',
    chords: 'I IV V7 I vi ii V7 I',
    beats: [1.5, 1.5, 1, 1.5, 1.5, 1, 2, 2],
    focus:
      'Count equal eighth notes under the first three changes. Keep the short last group clear.',
    question: 'How do the opening eight subdivisions group together?',
    answers: ['3 + 3 + 2', '2 + 3 + 3', '3 + 2 + 3'],
    explanation:
      'Two dotted quarters and one quarter span four beats. The second attack anticipates beat three. The same grouping returns before the long ending.',
    task: 'answer',
    tryThis:
      'Answer your opening interval on the next group of three attacks. Keep the uneven rhythm.',
  },
  {
    id: 'return',
    title: 'Make a miniature',
    strand: 2,
    other: 0,
    bass: 'C3 G2 C3 A2 D3 G2 C3 G2 C3',
    middle: 'E4 F4 E4 E4 F4 F4 E4 F4 E4',
    top: 'G4 B4 C5 C5 A4 B4 G4 B4 C5',
    chords: 'I V7 I vi ii V7 I V7 I',
    focus:
      'Listen in groups of three. Find the point where the opening music comes back.',
    question: 'How is the passage organised?',
    answers: [
      'A contrasting middle framed by the opening',
      'Three identical phrases',
      'A continuous sequence without a return',
    ],
    explanation:
      'The first three changes close on the tonic. The middle moves away and stops on the dominant. The opening comes back intact.',
    task: 'return',
    tryThis:
      'Set up a recognisable first gesture. Move away in the middle and return to the opening pitch.',
  },
];
export const studio = '#/musicianship';
export function url(study: Study) {
  return studio + '?study=' + study.id;
}

// A second question checks a different musical decision when the study
// returns. The original question and the printed functions stay hidden.
export const followUps: Record<string, [string, string, string, string, string]> = {
  arrival: [
    'What happens to the inner voice at the cadence?',
    'It falls by semitone',
    'It rises by semitone',
    'It stays on the same note',
    'The seventh above the dominant bass falls to the tonic chord’s third. Sing it while you play the bass.',
  ],
  detour: [
    'Which voices move by semitone at the last change?',
    'Both upper lines',
    'Only the bass',
    'All three lines',
    'The leading note rises and the chordal seventh falls. The bass moves by a whole tone.',
  ],
  delay: [
    'Which sound stays fixed while the suspension resolves?',
    'Dominant bass',
    'Subdominant bass',
    'Tonic bass',
    'The dominant bass and its fifth stay put. That exposes the upper line resolving to the third.',
  ],
  minor: [
    'Which chord first contains the raised leading note?',
    'V7',
    'i',
    'iv in first inversion',
    'The raised seventh arrives in the inner voice on the dominant. Compare it with the minor third at the end.',
  ],
  applied: [
    'How does the raised fourth resolve?',
    'Up to degree five',
    'Down to degree three',
    'It remains as a common tone',
    'The altered third of the applied dominant rises by semitone as the new bass lands.',
  ],
  borrow: [
    'Which degree changes between the major and minor subdominants?',
    'Six',
    'Four',
    'Two',
    'The third of IV is degree six of the home key. Lowering it by a semitone creates the borrowed colour.',
  ],
  sixth: [
    'What becomes of the tonic inside the augmented sixth?',
    'It falls to the leading note',
    'It rises a whole tone',
    'It stays fixed above the same bass',
    'Listen between the two outward resolutions. The inner voice falls a semitone, supplying the dominant third.',
  ],
  pivot: [
    'Which feature strengthens the new key after the first arrival?',
    'A repeated dominant–tonic motion',
    'A return to the opening bass',
    'A lowered leading note',
    'The raised fourth returns as a local leading note. The last two bass notes confirm the new centre.',
  ],
  ground: [
    'How does the opening top line change in the second half?',
    'A repeated pitch becomes a descent',
    'The first pitch rises an octave',
    'The entire line is unchanged',
    'First the melody holds still across a descending bass. On the repeat it descends with the bass.',
  ],
  pedal: [
    'Which bass motion finally releases the pedal?',
    'Five to one',
    'Four to five',
    'One to six',
    'Repeated degree five is released only when degree one arrives. Listen to the upper parts resolving at the same time.',
  ],
  shells: [
    'Which seventh chord leads into the second ii7?',
    'V7 of ii',
    'IVmaj7',
    'A diminished tonic',
    'The sharpened first degree moves to degree two in the implied harmony. Play that resolution separately, then listen to the actual top line falling instead.',
  ],
  substitute: [
    'How does the substitute root reach home?',
    'Down a semitone',
    'Up a perfect fourth',
    'Down a whole tone',
    'The flat second degree lies a semitone above the tonic. The bass route changes even though the two guide tones sound identical.',
  ],
  echo: [
    'Where does the lower answer begin?',
    'Change three',
    'Change two',
    'Change five',
    'Match the rising three notes with the opening. You can hear the two voices overlap from change three.',
  ],
  lament: [
    'How far does the bass descend between the first and last notes?',
    'A perfect fourth',
    'A tritone',
    'A minor third',
    'Five semitones connect tonic to the dominant below it. The top note initially stays still.',
  ],
  displace: [
    'How does the last pair of sounds differ from the opening?',
    'Two equal half notes',
    'Two dotted quarters',
    'A short note followed by a long one',
    'Both final sounds last two beats. They settle the uneven grouping heard twice before.',
  ],
  return: [
    'Which harmony ends the contrasting middle?',
    'The dominant',
    'The tonic',
    'The subdominant',
    'The sixth change is V7. It leaves the listener waiting for the returning tonic.',
  ],
};
