export const chapters = [
  ['Find the pulse', 'Make music with one key, then answer a tiny phrase.'],
  ['Make a melody', 'Give an idea an identity someone could sing back.'],
  ['Follow the harmony', 'Hear a change coming and choose where to land.'],
  ['Play with time', 'Change the feel and find your way through a blues.'],
  ['Play in layers', 'Build a bass, shape chords and lead a line through them.'],
  ['Tell a story', 'Develop a theme, trade phrases and perform a complete solo.'],
] as const;

export const grooves = {
  glow: 'Still water',
  pop: 'Pop loop',
  home: 'Return home',
  waltz: 'Waltz',
  swing: 'Swing',
  blues: '12-bar blues',
  mode: 'Dorian',
  jazz: 'Jazz turnaround',
  bridge: 'AABA',
  draft: 'My theory chords',
};
export type Groove = keyof typeof grooves;
export type Palette =
  | 'one'
  | 'two'
  | 'three'
  | 'five'
  | 'major'
  | 'chord'
  | 'blues'
  | 'dorian'
  | 'guide'
  | 'approach';
type Options = {
  key?: string;
  turn?: number;
  solo?: boolean;
  lower?: boolean;
  unlit?: boolean;
};

function session<T extends string>(
  id: T,
  title: string,
  cue: string,
  tip: string,
  question: string,
  groove: Groove,
  palette: Palette,
  bars: number,
  tempo: number,
  options: Options = {}
) {
  return { id, title, cue, tip, question, groove, palette, bars, tempo, ...options };
}

// Each prompt changes one musical decision. Checkpoints ask the pianist to
// recognise that decision on playback, with room for many possible answers.
export const lessons = [
  session(
    'spark',
    'One key, your rhythm',
    'Tap the lit key twice. Leave a little silence. Tap it again whenever you like.',
    'Wait for the count to end. A bar is one group of four pulses. You have two groups to play with.',
    'Could you hear a pause between your taps?',
    'glow',
    'one',
    2,
    72
  ),
  session(
    'breath',
    'Let it breathe',
    'Play for one bar, then leave the next one empty. Do that twice.',
    'Count four little beats in the silence. The piano keeps going so you can slip back in.',
    'Did the silence feel like part of your music?',
    'glow',
    'one',
    4,
    76
  ),
  session(
    'pair',
    'Two keys, one choice',
    'Start on the lower light. Visit the higher one, then come back.',
    'Repeat a note before you move. Does returning to the low key sound settled?',
    'Could you hear the melody leave and come home?',
    'glow',
    'two',
    4,
    76
  ),
  session(
    'steps',
    'A tiny hill',
    'Walk up three lights. Take a breath at the top and find your way down.',
    'Take as long as you like on the middle note. Changing how long you wait changes the shape.',
    'Did one note feel like the top of your hill?',
    'glow',
    'three',
    4,
    78
  ),
  session(
    'echo',
    'Your first conversation',
    'Listen for one bar. In your bar, answer with the same rhythm on any lit keys.',
    'Hum the first rhythm. Let your fingers copy your voice. The next call gives you another try.',
    'Did your answer sound connected to the call?',
    'glow',
    'three',
    4,
    76,
    { turn: 1 }
  ),

  session(
    'motive',
    'Make a musical hook',
    'Invent three taps. Repeat them so someone could sing along.',
    'This tiny recognisable idea is a motif. Keep the timing and the notes the same at first.',
    'Could you sing your idea after hearing it twice?',
    'glow',
    'three',
    4,
    80
  ),
  session(
    'pentatonic',
    'Five colours',
    'Choose any three of the five lights. Leave a breath, then try a different three.',
    'These five notes make a major pentatonic scale. Try skipping a light instead of walking up the row.',
    'Can you pick out two different phrases?',
    'pop',
    'five',
    4,
    80
  ),
  session(
    'mirror',
    'Turn it upside down',
    'Make a short rising idea. Keep the rhythm and turn the steps downward.',
    'Start the answer high enough to leave room below. Listen for the opposite direction.',
    'Did the shape flip while the rhythm stayed familiar?',
    'glow',
    'five',
    4,
    80
  ),
  session(
    'ending',
    'Change just the ending',
    'Repeat a little tune three times. Choose a different last note each time.',
    'Save the lowest light for your last ending. Notice which ending feels most final.',
    'Could you recognise the tune despite the new endings?',
    'home',
    'five',
    8,
    84
  ),
  session(
    'reply',
    'Ask and answer',
    'Listen for two bars. Answer for two, borrowing just the first two notes.',
    'Give the borrowed opening your own ending. Try leaving the question high and answering low.',
    'Did your reply have something familiar and something new?',
    'pop',
    'five',
    8,
    84,
    { turn: 2 }
  ),

  session(
    'land',
    'Find a landing note',
    'Play one lit note each time the chord changes. Listen for how it fits.',
    'The letters below the beat name the chord underneath you. The lights are notes in that chord.',
    'Did you hear your notes settle into the changing chords?',
    'pop',
    'chord',
    8,
    72
  ),
  session(
    'thread',
    'A smooth thread',
    'When the lights move, hold a shared note or step to the nearest new light.',
    'Moving as little as possible between chords is called voice leading. Let the bass do the jumping.',
    'Could you follow a continuous line over the bass?',
    'home',
    'chord',
    8,
    76,
    { key: 'F' }
  ),
  session(
    'tension',
    'Away and back',
    'Play a light, step to a neighbouring key, then return to the light.',
    'In C, try E, F, E. A short note outside the chord creates tension. Let the return last longer. In another key try any close neighbour.',
    'Did the middle note make the return feel satisfying?',
    'glow',
    'chord',
    4,
    78
  ),
  session(
    'cadence',
    'Bring it home',
    'Leave space on the third chord. Arrive on the lowest light when home returns in bar four.',
    'Hear the pull of the third chord toward the fourth. This kind of musical punctuation is a cadence.',
    'Could you hear a full stop in bar four?',
    'home',
    'chord',
    8,
    80,
    { key: 'G' }
  ),
  session(
    'move',
    'Carry a tune to another key',
    'Make a tiny hook. After one take, change key and rebuild it from the same light positions.',
    'Remember the numbers of the lights, counting up from the left. Keep the numbers and rhythm in the new key.',
    'Do both keys sound like the same tune?',
    'pop',
    'five',
    4,
    84
  ),

  session(
    'offbeat',
    'Between the beats',
    'Count “one and two and”. Put your notes on the “ands”.',
    'Feel the bass on the numbers. Start with just the “and” after beat two. This shift is syncopation.',
    'Did your notes slip between the bass pulses?',
    'pop',
    'five',
    4,
    72
  ),
  session(
    'three',
    'Dance in three',
    'Feel the low note on one. Answer on two and three.',
    'Each bar has three beats now. Count “ONE two three” while the bass leads you around.',
    'Could you still feel one when your melody rested?',
    'waltz',
    'five',
    8,
    96,
    { key: 'F' }
  ),
  session(
    'swing',
    'Make it swing',
    'Fit a long and a short note into a beat. Let the short one lead into the next beat.',
    'Say “tri-po-let”. Play on “tri” and “let”. Hear the example, then try it on one key.',
    'Did the pairs bounce against the steady bass?',
    'swing',
    'five',
    8,
    78,
    { key: 'Bb' }
  ),
  session(
    'blue',
    'A blue note',
    'Slide through the fourth light into the fifth. Let the fifth ring.',
    'These six lights make a blues scale. The extra note between the fourth and fifth scale degrees gives a brief bite.',
    'Does the quick note sound like it leans into the next one?',
    'swing',
    'blues',
    8,
    82,
    { key: 'F' }
  ),
  session(
    'chorus',
    'A whole blues',
    'Play a four-bar idea, repeat it over the next four and answer in the last four.',
    'This 12-bar trip is one chorus. Listen for the change at bar five and the turn at bar nine. Two or three notes are enough.',
    'Can you hear statement, repeat and reply?',
    'blues',
    'blues',
    12,
    88,
    { key: 'C' }
  ),

  session(
    'bass',
    'Add your own bass',
    'Play the low light on beat one. Answer with the higher lights.',
    'The backing leaves out its bass. Try the low note alone first, then add a short right-hand answer.',
    'Can you follow both the bass and your tune?',
    'home',
    'five',
    8,
    70,
    { lower: true }
  ),
  session(
    'shell',
    'Two notes underneath',
    'Play the low pair together. Place a short tune in the gaps above it.',
    'The low pair is the third and seventh. These shell voicings reveal chord quality over the bass. Try them on beats two and four.',
    'Did the chord stabs leave space for your tune?',
    'jazz',
    'five',
    8,
    68,
    { lower: true }
  ),
  session(
    'dorian',
    'A different shade of minor',
    'Hold the first light in mind. Let the sixth light shine before returning to the first.',
    'Dorian is a minor sound with a raised sixth. In D, compare B flat with B natural over the first chord.',
    'Can you sing the bright sixth against the minor sound?',
    'mode',
    'dorian',
    8,
    84,
    { key: 'D' }
  ),
  session(
    'guide',
    'Guide a jazz line',
    'Join the nearest lit notes across ii, V and I. Decorate the line on the repeat.',
    'The third and seventh of each chord are guide tones. In C, trace C on Dm7, B on G7 and B on Cmaj7.',
    'Could you hear smooth motion through all three chords?',
    'jazz',
    'guide',
    8,
    84
  ),
  session(
    'approach',
    'Approach from outside',
    'Pick a light. Play the key a half step below it very briefly, then land on the light.',
    'A half step is the next key, black or white. Try the approach on the last part of beat one and land on two.',
    'Did your outside note sound intentional when it resolved?',
    'jazz',
    'approach',
    8,
    90,
    { key: 'Eb' }
  ),

  session(
    'arc',
    'Shape an arc',
    'Begin with space. Climb and add notes through the middle, then thin out.',
    'Keep a fragment of your opening. Reach your highest note once, near bar six. Come back down to close.',
    'Could you point to a single high point?',
    'pop',
    'major',
    8,
    88,
    { key: 'G' }
  ),
  session(
    'bridge',
    'Home, contrast, home',
    'Play your theme twice. Use a higher answer in B. Bring the theme back for the last A.',
    'Each letter lasts four bars. B visits the relative minor. Borrow a rhythm from A to connect the sections.',
    'Could you tell when the opening came back?',
    'bridge',
    'major',
    16,
    92,
    { key: 'F' }
  ),
  session(
    'trade',
    'Trade fours',
    'Listen for four bars. Reply for four. Borrow one detail from each call.',
    'Sing back the ending of the call as it finishes. Start your turn with it, then take the phrase somewhere new.',
    'Could you hear one idea pass between the two players?',
    'jazz',
    'major',
    16,
    96,
    { turn: 4, unlit: true }
  ),
  session(
    'develop',
    'Two blues choruses',
    'Give the first chorus a hook. Displace it by a beat in the second, then bring it back.',
    'Each chorus is twelve bars. Change one thing at a time. Leave the last two bars for a clear ending.',
    'Could you follow the same hook through both choruses?',
    'blues',
    'blues',
    24,
    100,
    { key: 'Bb', unlit: true }
  ),
  session(
    'solo',
    'Your own miniature',
    'Play a solo in four eight-bar sections. Present a theme, vary it, contrast it and return home.',
    'You supply the accompaniment. Start with a low root and a high answer. In B, move to minor. Save space for the final chord. Try again with your own changes.',
    'Would a listener recognise your theme when it comes back?',
    'bridge',
    'major',
    32,
    90,
    { solo: true, lower: true, unlit: true }
  ),
];
export const jam = session(
  'jam',
  'Free jam',
  'Find a sound you like. Give it room and see where it leads.',
  'Change the backing, key or length below. Hide the lights when you want to follow your ear.',
  'Is there a moment you want to bring into another tune?',
  'pop',
  'five',
  8,
  84
);
export type Lesson = (typeof lessons)[number] | typeof jam;
export type Id = Lesson['id'];
export const byId = (id: string) =>
  id === 'jam' ? jam : lessons.find((l) => l.id === id);
export const lessonUrl = (id: Id) =>
  '#/improv?' + (id === 'jam' ? 'jam' : 'lesson=' + id);
