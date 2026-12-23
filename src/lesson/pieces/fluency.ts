import { again, section, spot, type TaughtPiece } from '../plan.ts';

// Stage 6. RCM Levels 4 and 5.
export const fluency: TaughtPiece[] = [
  {
    id: 'mutopia-1612',
    level: 4,
    listed: true,
    role: 'older',
    era: 'Baroque',
    tempo: 80,
    intro:
      'Two single lines having a conversation. Nothing is fast, so every note can be heard. That is what makes it harder than it looks.',
    order:
      'Learn the left hand on its own first. It is a second tune, not an accompaniment.',
    keyboard:
      'It was written for a keyboard without touch or pedal, so the Casio can give you all of it.',
    sections: [
      section(
        'question',
        'Question and answer',
        '1-4',
        1,
        'Each hand moves while the other one waits.',
        'The right hand asks and the left hand replies in the gaps. Count one, two, three and notice who moves on each count.',
        spot(
          'Who moves when',
          '1-4',
          'The hands almost never move at the same moment, so a small delay in one pushes the other off. Knowing what lands on each beat fixes it.',
          'beats both 1-4',
          'loop both 1-4'
        )
      ),
      section(
        'slide',
        'The sliding bass',
        '5-12',
        2,
        'The left hand creeps down by half steps.',
        'Follow the left hand from bar 5: A, G♯, G, F♯, F, E. That is six neighbouring keys, one to a bar. The tune above leans on each of them.',
        spot(
          'Six keys in a row',
          '5-10',
          'It is easy to skip one because the hand barely moves. Learn the slide by itself until you can hear where it is going.',
          'slow left 5-10 | Only the slide | Use a new finger for each key. Listen for the pull down to E.',
          'beats both 5-10'
        ),
        spot(
          'The wide turn',
          '11-12',
          'The tune covers more than an octave in two bars. Slips come from looking up too late, not from slow fingers.',
          'loop right 11-12'
        )
      ),
      section(
        'major',
        'Into C major',
        '13-20',
        2,
        'The light comes in. It settles on C.',
        'The music leaves A minor and arrives on a bright C chord in bar 20. Aim every bar towards that arrival.',
        spot(
          'Two lines, one count',
          '14-19',
          'Both lines climb to the middle and sink again, but not at the same moment. Give each one its own practice first.',
          'slow left 14-19',
          'beats both 14-19'
        )
      ),
      section(
        'home',
        'The climb home',
        '21-28',
        3,
        'Half steps rise, then A minor closes the door.',
        'Bars 21 to 24 climb by half steps, E F F♯, then F♯ G G♯. Each bar should feel a little tighter than the one before.',
        spot(
          'Rising half steps',
          '21-24',
          'The sharps come and go inside one bar. Read each group of three as one small shape and it stops looking crowded.',
          'slow right 21-24',
          'loop both 21-24'
        ),
        spot(
          'An octave down',
          '25-28',
          'In bar 26 the tune drops a whole octave from E to E. Keep the thumb close while the upper note sounds.',
          'loop right 25-27'
        )
      ),
    ],
  },
  {
    id: 'mutopia-2080',
    level: 4,
    listed: true,
    role: 'later',
    era: 'Romantic',
    tempo: 70,
    intro:
      'A sad, simple song from Tchaikovsky’s Album for the Young. The tune is easy. The left hand has to be two players at once.',
    order:
      'Start with the left hand in bars 1 to 4. Once that is easy, the rest falls into place.',
    keyboard:
      'The tune should sing over a quiet left hand. The Casio plays both equally loud, so sing the tune as you play to keep it in charge.',
    sections: [
      section(
        'song',
        'The song',
        '1-8',
        2,
        'A held low note under a moving line.',
        'The left hand holds a low G while its other fingers move above. Nothing should break when they do.',
        spot(
          'Hold and move',
          '1-4',
          'The little finger wants to lift whenever its neighbours move. Learn the held notes first, then add the moving ones on top.',
          'low left 1-4 | Only the held notes | Hold each one for its full length. Feel the arm rest on the little finger.',
          'slow left 1-4'
        ),
        spot(
          'The small turn',
          '6-8',
          'D, E♭, D, C, B♭ goes by twice as fast as the rest. It rushes because it sits so comfortably under the hand.',
          'long-short right 6',
          'loop both 6-8'
        )
      ),
      again('verse', 'Second verse', '9-16', 'song', 'The same song again.'),
      section(
        'plucked',
        'The plucked middle',
        '17-24',
        3,
        'Smooth on top, short and wide below.',
        'The left hand now plucks like the bass player in a band, one short note at a time, over more than an octave. The right hand stays smooth.',
        spot(
          'Wide and short',
          '17-21',
          'Low note, up a fifth, up again to the top. The hand can’t cover it all, so the arm carries it sideways like a slow wave.',
          'slow left 17-21',
          'loop left 17-21'
        ),
        spot(
          'Smooth over short',
          '17-24',
          'Hands copy each other. When the left is short, the right goes short too. Listen only to the right hand while both play.',
          'loop both 17-20 | Ear on the tune | Listen only to the right hand. Are its notes still joined?',
          'loop both 21-24'
        )
      ),
      again(
        'return',
        'The song comes back',
        '25-32',
        'song',
        'Only the last two bars are new.'
      ),
    ],
  },
  {
    id: 'mutopia-227',
    level: 4,
    listed: true,
    role: 'study',
    era: 'Romantic',
    tempo: 168,
    intro:
      'A ghost story. The left hand mutters quick notes under tapping chords, a kind song interrupts, then the ghost is back.',
    order:
      'Begin with the left hand of bars 3 to 6 and play it a little every day. It comes back all through the piece.',
    keyboard:
      'The ending should fade to nothing. The Casio can’t fade, so make it feel far away with short, light notes.',
    sections: [
      section(
        'ghost',
        'The ghost',
        '1-18',
        3,
        'A quick left hand under tapping chords.',
        'The right hand taps the same C minor chord. All the story is in the left hand, C B C G A B, six even notes to a bar.',
        spot(
          'The muttering left hand',
          '3-6, 11-14',
          'It starts on the thumb and crosses back, so one note always bumps. Uneven practice finds the bump and smooths it.',
          'long-short left 3-4',
          'short-long left 3-4',
          'loop left 3-6'
        ),
        spot(
          'Chords like a light tap',
          '1-2, 7-10, 15-18',
          'Repeated chords get heavy and late. Stay close to the keys and let the wrist do the bouncing.',
          'loop right 1-4 | Same height every time | Three light taps to a bar. All three notes sound together.',
          'loop both 3-6'
        )
      ),
      section(
        'chase',
        'The chase',
        '19-30',
        2,
        'Both hands jump together, then stop.',
        'Chords in both hands on the first two beats, then silence. The silence is part of the story, so count it.',
        spot(
          'Land together',
          '19-26',
          'The chords change shape while both hands move. Go to the next pair during the rest, then wait there.',
          'shapes right 19-26',
          'loop both 19-26'
        )
      ),
      section(
        'kind',
        'The kind song',
        '31-45',
        2,
        'C major. A long tune with soft chords after the beat.',
        'The key turns to C major and the tune moves in long notes. The left hand leaves the first beat empty in every bar.',
        spot(
          'Chords after the beat',
          '31-45',
          'With nothing on beat one, the left hand tends to come in early. Say one aloud, and play on two and three.',
          'loop left 31-38',
          'loop both 31-34'
        )
      ),
      section(
        'doubt',
        'Something moves',
        '46-56',
        2,
        'Falling half steps, and the lights go out.',
        'Short notes slide down by half steps. Then both hands play the same low line, an octave apart, back into the dark.',
        spot(
          'The falling steps',
          '46-52',
          'B♭, A, A♭ are three neighbours. Use three different fingers so none of them blurs.',
          'slow right 45-49'
        ),
        spot(
          'Hands in step',
          '53-56',
          'Two hands on the same tune show up every small delay. Listen for one sound, not two.',
          'slow both 53-56'
        )
      ),
      again('ghost-2', 'The ghost returns', '57-86', 'ghost', 'The same as the opening.'),
      section(
        'vanish',
        'Vanishing',
        '87-96',
        3,
        'The left hand’s run in both hands at once.',
        'Both hands play the opening run together, an octave apart. Then two last chords, and it’s gone.',
        spot(
          'Same notes, different fingers',
          '87-90',
          'The thumbs come at different moments in each hand, so the hands bump in different places. Get each one even before you join them.',
          'long-short right 87-88',
          'long-short left 87-88',
          'loop both 87-91'
        )
      ),
    ],
  },
  {
    id: 'mutopia-98',
    level: 5,
    listed: true,
    role: 'older',
    era: 'Baroque',
    tempo: 100,
    intro:
      'One page of Handel that never stops moving. The right hand dances and the left hand walks.',
    order:
      'Learn the left hand’s walk first. If it stays steady, the right hand has a floor to dance on.',
    keyboard:
      'Nothing here needs touch or pedal. Keep the notes light and slightly apart.',
    sections: [
      section(
        'walk',
        'Dance and walk',
        '1-4',
        2,
        'Quick eighths over an even bass.',
        'The left hand jumps an octave in bar 1, then walks. Keep it even, like steady footsteps.',
        spot(
          'The octave step',
          '1-2',
          'Little finger to thumb, B♭ to B♭. Open the hand while the first note is still down.',
          'loop left 1-4'
        ),
        spot(
          'The trill on A',
          '3',
          'A trill is a decoration, not a race. Start on the note above, play four quick notes and arrive in time for the next beat.',
          'loop right 3-4 | Leave the trill out | Play plain notes first. Add the trill only when the beat doesn’t change.'
        )
      ),
      section(
        'rocking',
        'The rocking F',
        '5-10',
        3,
        'One note stays put while the others move around it.',
        'In bars 5 and 6 a high F keeps coming back while the notes under it step down. Hear the moving line, not the F.',
        spot(
          'One finger stays',
          '5-6',
          'It looks like big jumps. It is really a slow scale with the same F after every note. The little finger waits while the thumb side moves.',
          'shapes right 5-6',
          'loop right 5-6'
        ),
        spot(
          'The left hand helps',
          '8-9',
          'A few notes on the top staff are too far away for the right hand. The left hand takes them. The finger numbers show which.',
          'slow left 8-9',
          'slow both 8-9'
        )
      ),
      section(
        'ladder',
        'The ladder',
        '11-14',
        2,
        'One pattern, a step higher each bar.',
        'Bars 11 to 14 are the same idea moved up one step at a time. Learn the shape once and carry it up.',
        spot(
          'Up one step',
          '11-14',
          'The pattern stays the same but the black keys change place. Say the first note of each bar before you play it.',
          'loop right 11-12',
          'loop both 11-14'
        )
      ),
      section(
        'finish',
        'The finish',
        '15-19',
        3,
        'A leap of an octave, and a firm landing on B♭.',
        'The right hand drops an octave in bar 16 and the left hand leaps in bars 16 to 18. Know both landings before you start.',
        spot(
          'Two leaps',
          '16-18',
          'The hands jump at different moments. Find each landing slowly and it will be there at speed.',
          'loop left 16-18',
          'loop right 15-17',
          'beats both 16-19'
        )
      ),
    ],
  },
  {
    id: 'gymnopedie',
    level: 5,
    listed: false,
    role: 'later',
    era: 'Around 1900',
    tempo: 66,
    intro:
      'Slow, bare and famous. Your right hand has almost nothing to do. Your left hand jumps in every single bar, and nobody should notice.',
    order:
      'Spend the first day on bars 1 to 4 with the left hand alone. It is the whole piece in four bars.',
    keyboard:
      'On a real piano the pedal holds the bass note under each chord. The Casio has none, and its long sound does some of that for you. Leave the pedal for a piano that has one.',
    pedal: true,
    unfolded: true,
    sections: [
      section(
        'float',
        'The tune that floats',
        '1-16',
        2,
        'Bass note, chord, wait.',
        'Low note on one, chord on two, and three is empty. The tune comes in over that at bar 5 and never hurries.',
        spot(
          'The quiet jump',
          '1-4, 9-12',
          'The jump is wide but there is plenty of time. Leave the bass note early, travel low over the keys, and touch the chord before you press it.',
          'slow left 1-4',
          'loop left 1-4 | Touch, then press | Rest on the chord’s keys before beat two arrives.'
        ),
        spot(
          'Eight bars in one breath',
          '5-8, 13-16',
          'The tune is one long line with no place to stop. Each note leans into the next.',
          'top right 5-8',
          'loop both 5-8'
        )
      ),
      section(
        'drift',
        'Drifting',
        '17-31',
        2,
        'The chords change colour under a slow tune.',
        'From bar 21 a low D keeps coming back while the chords above it change. Listen for the colour of each new chord.',
        spot(
          'New chord, same jump',
          '17-24',
          'The hands know the jump by now. The chords are what change. Learn them as a row of shapes.',
          'slow left 17-24'
        ),
        spot(
          'Low D and four notes',
          '25-31',
          'The chord has four notes here and is wider than an octave. If your hand can’t cover it, roll it quickly from the bottom.',
          'slow left 25-31',
          'loop both 25-28'
        )
      ),
      section(
        'rest',
        'Coming to rest',
        '32-39',
        3,
        'The right hand takes the chords.',
        'For four bars both hands play full chords. They should land like one hand.',
        spot(
          'Full chords, both hands',
          '36-39',
          'Up to seven notes at once, spread across two hands. Press them silently first and check that every finger is down.',
          'slow both 36-39',
          'loop both 36-39'
        )
      ),
      again('again', 'All of it again', '40-71', 'float', 'The same music, bar for bar.'),
      section(
        'dark',
        'The darker ending',
        '72-78',
        2,
        'Two notes change, and the mood with them.',
        'It is the same ending with F natural and C natural instead of sharps. That is enough to turn it to minor.',
        spot(
          'Naturals, not sharps',
          '73-78',
          'Your hands will want to play the ending you already know. Name the notes that change before you play.',
          'slow both 72-78'
        )
      ),
    ],
  },
  {
    id: 'mutopia-230',
    level: 5,
    listed: false,
    role: 'study',
    era: 'Romantic',
    tempo: 112,
    intro:
      'The title means restlessness. The left hand marks the beat and the right hand answers late, three quick notes at a time.',
    order:
      'It is one idea all the way through. Get four bars truly even and the rest is only new notes.',
    keyboard: 'Everything here is timing, so the Casio is a fair test of it.',
    sections: [
      section(
        'restless',
        'Restless',
        '1-8',
        3,
        'Three quick notes, always after the beat.',
        'The beat belongs to the left hand. The right hand comes in just after it, every time.',
        spot(
          'In after the beat',
          '1-4',
          'The right hand wants to land with the left. Hear the short gap on the beat as if it were a note of its own.',
          'bursts right 1-2',
          'loop both 1-4'
        ),
        spot(
          'Shapes in the left hand',
          '5-8',
          'The left hand opens to an octave in bar 7, then drops to a low B. Move during the gap, not after it.',
          'shapes left 5-8',
          'loop left 5-8'
        )
      ),
      section(
        'bright',
        'A brighter place',
        '9-16',
        3,
        'G major, higher up, then wide leaps.',
        'The same pattern in G major. From bar 13 each group starts with a reach of a seventh.',
        spot(
          'Thumb to little finger',
          '13-16',
          'C up to B is a wide reach for a quick note. Let the wrist lean towards the little finger so the hand doesn’t have to stretch.',
          'shapes right 13-16',
          'bursts right 13-14',
          'loop both 13-16'
        )
      ),
      again(
        'restless-2',
        'Restless again',
        '17-22',
        'restless',
        'The opening comes back.'
      ),
      section(
        'calm',
        'Running out of breath',
        '23-31',
        2,
        'It sinks, then climbs away to the top.',
        'The pattern drops lower and lower. Then it rises through three octaves of E and stops.',
        spot(
          'Sinking',
          '23-28',
          'The notes sit close together down here and blur easily. Lift each finger cleanly.',
          'loop right 23-28'
        ),
        spot(
          'Up and away',
          '29-31',
          'The hand moves up an octave between groups. Look at the next E as soon as you leave the last one.',
          'slow both 29-31'
        )
      ),
    ],
  },
];
