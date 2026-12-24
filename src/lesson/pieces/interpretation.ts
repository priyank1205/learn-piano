import { again, section, spot, type TaughtPiece } from '../plan.ts';

// Stage 8. RCM Levels 8 and 9.
export const interpretation: TaughtPiece[] = [
  {
    id: 'mutopia-776',
    level: 8,
    listed: true,
    role: 'older',
    era: 'Classical',
    tempo: 132,
    intro:
      'Beethoven at his friendliest. It is bright and open, so every uneven triplet shows.',
    order:
      'Work on the triplets in bars 15 to 20 every day. The same hand shapes return six times.',
    keyboard:
      'Much of its charm is sudden loud and soft. The Casio can’t show that, so mark in the score where you would change.',
    sections: [
      section(
        'call',
        'The call',
        '1-14',
        2,
        'A chord, a flourish, and a polite answer.',
        'A full chord, then triplets that climb. The answer is a smooth line over quiet chords. Count in two, not four.',
        spot(
          'Chord, then triplets',
          '1-2, 5-6',
          'Everyone rushes from the long chord into the triplets. Count the chord’s full value aloud.',
          'loop right 1-2',
          'loop both 5-8'
        ),
        spot(
          'Leaning notes',
          '9-14',
          'D♯ leans into E. The first is the important one, the second lets go.',
          'loop both 9-14'
        )
      ),
      section(
        'bridge',
        'Rolling triplets',
        '15-20',
        3,
        'Both hands in triplets, in opposite directions.',
        'The left hand rolls up while the right hand rolls down, three notes to a beat. This is the technical heart of the movement.',
        spot(
          'Against each other',
          '15-18',
          'The left hand goes up as the right hand comes down, so they only agree on the beat. Fix those meeting points first.',
          'beats both 15-18',
          'shapes left 15-18',
          'shapes right 15-18',
          'loop both 15-18'
        ),
        spot(
          'The leap that follows',
          '15-20',
          'A long low note, then the hand flies up more than an octave. Leave the low note early enough to arrive calmly.',
          'loop right 15-18'
        )
      ),
      section(
        'second',
        'The second tune',
        '21-35',
        2,
        'Light and neat, over an inner line that moves.',
        'The new tune is short and tidy. Underneath, the left thumb repeats A while the fingers below it have a tune of their own.',
        spot(
          'A tune under the thumb',
          '21-24, 29-32',
          'Every second note in the left hand is the same A. The notes between them are F♯, G, F♯, C♯. Bring those out in your mind.',
          'loop left 21-24',
          'loop both 21-24'
        ),
        spot(
          'Short after smooth',
          '25-28, 33-35',
          'Two joined notes, then separate ones. The change of touch has to happen without a change of speed.',
          'loop right 25-28',
          'loop both 33-35'
        )
      ),
      section(
        'closing',
        'The closing rush',
        '36-52',
        3,
        'Long triplet runs, then the rolling comes back.',
        'The right hand runs down and up in triplets for bars on end. Then the pattern from bar 15 closes the page.',
        spot(
          'The long runs',
          '36, 43-48',
          'A run of twelve notes falls apart in the middle, where nobody practises. Start from the third group as often as from the first.',
          'bursts right 36',
          'bursts right 43-44',
          'long-short right 43-44',
          'loop right 43-46'
        ),
        spot(
          'Rolling again',
          '49-52',
          'It is the shape of bar 15 in a new place, with an even wider leap.',
          'shapes left 49-52',
          'loop both 49-52'
        )
      ),
      section(
        'storm',
        'The minor page',
        '53-66',
        3,
        'D minor, a knocking B, and a long way down.',
        'It darkens at once. Then one B knocks in the left hand under pairs of notes, until a long scale leads home.',
        spot(
          'The knocking B',
          '59-64',
          'Eight B’s to a bar in the left thumb, while the right hand plays two notes at a time. Keep the thumb light and close.',
          'loop right 59-62',
          'loop both 59-62'
        ),
        spot(
          'The way home',
          '65-66',
          'Two hands wind down together in different directions, then the opening bursts back in.',
          'slow both 65-66',
          'loop both 65-67'
        )
      ),
      section(
        'return',
        'The return',
        '67-81',
        3,
        'The opening again, then a detour through C.',
        'It starts as before and turns off at bar 73. The detour is what people forget in performance, so learn it as its own place.',
        spot(
          'Where it turns off',
          '72-78',
          'Your hands will try to follow the first page. Say out loud, this time it goes to C.',
          'loop both 72-76'
        ),
        spot(
          'Down and up again',
          '79-81',
          'Twelve notes down, through both thumbs crossings, then straight back up.',
          'bursts right 79-80',
          'long-short right 79'
        )
      ),
      again(
        'bridge-2',
        'Rolling triplets',
        '82-87',
        'bridge',
        'The same as bars 15 to 20.'
      ),
      section(
        'second-home',
        'The second tune at home',
        '88-103',
        2,
        'The tidy tune again, now in G.',
        'Everything from bar 21 has moved to the home key. Same shapes, new black keys.',
        spot(
          'Same tune, new keys',
          '88-103',
          'Your ears know it but your hands don’t. Learn the left hand here as if it were new.',
          'loop left 88-91',
          'loop both 97-102'
        )
      ),
      section(
        'end',
        'The finish',
        '104-122',
        3,
        'The runs, the rolling, and two firm chords.',
        'The closing page returns in G. It goes higher and lasts longer, so save something for it.',
        spot(
          'The last long runs',
          '105-111',
          'Count the groups, four to a bar. Knowing which group you are in stops the panic.',
          'bursts right 105-106',
          'bursts right 107',
          'loop both 105-108'
        ),
        spot(
          'Octaves of a sort',
          '112-115',
          'The hands drop through chords in short notes. Aim for the bass, and let the right hand follow.',
          'slow both 112-115'
        ),
        spot(
          'Rolling to the end',
          '116-122',
          'One last time, with a leap of an octave and a half in the right hand.',
          'loop both 116-119',
          'loop both 119-122'
        )
      ),
    ],
  },
  {
    id: 'mutopia-511',
    level: 8,
    listed: true,
    role: 'later',
    era: 'Romantic',
    tempo: 152,
    intro:
      'A waltz nobody dances to. A sad tune turns in circles, tries to be happy in the middle, and gives up.',
    order:
      'Learn the left hand until you can do it while talking. Then the tune can take its time.',
    keyboard:
      'It needs a pedal in every bar and a tune louder than its chords. Learn the notes, leaps and shape here, and finish it on a real piano.',
    pedal: true,
    sections: [
      section(
        'sad',
        'The turning tune',
        '1-16',
        3,
        'B minor. The tune falls, and climbs back to F♯.',
        'The first long F♯ hangs over the bar line. The tune falls away from it again and again.',
        spot(
          'The waltz bass',
          '1-8',
          'One low note, two light chords, in every bar for four pages. The little finger finds the bass by distance, so practise that jump without looking.',
          'loop left 1-8 | Without looking | Eyes on the right hand or on the wall. Trust the distance.'
        ),
        spot(
          'Down and back',
          '1-3, 9-11',
          'The tune drops a fifth in the middle of a run. Let the hand turn from the fifth finger towards the thumb.',
          'slow right 1-4',
          'long-short right 9-10',
          'loop both 9-12'
        ),
        spot(
          'Two voices in the bass',
          '15-16',
          'The low F♯ stays while the upper notes close in on B. It is the end of a paragraph, so hold it.',
          'slow both 15-16'
        )
      ),
      again(
        'sad-2',
        'The tune again',
        '17-31',
        'sad',
        'The same tune with a small run at the start.'
      ),
      section(
        'step',
        'The step up',
        '32-48',
        3,
        'A gentler tune that climbs over your thumb.',
        'Dotted notes over a bass that walks down: B, A, G, F♯. In bars 47 and 48 the right hand slides down through the half steps.',
        spot(
          'The walking bass',
          '33-37',
          'The first note of each bar steps down. That line holds the whole passage together.',
          'loop left 32-36',
          'loop both 32-36'
        ),
        spot(
          'The slide',
          '47-48',
          'It starts an octave up and falls by half steps through both black and white keys. The fingers are printed. Use exactly those.',
          'long-short right 48',
          'short-long right 48',
          'loop both 47-49'
        )
      ),
      section(
        'step-2',
        'Again, with more',
        '49-65',
        3,
        'The same idea, higher and more ornate.',
        'The turning tune joins in, and the second slide starts higher than the first.',
        spot(
          'The higher slide',
          '55-57',
          'Six half steps in a row with a leap of a seventh in front. Land on the top note first, then let go.',
          'long-short right 56',
          'loop both 55-58'
        )
      ),
      section(
        'happy',
        'B major',
        '66-81',
        2,
        'The sun comes out for a while.',
        'Five sharps, and the tune sways around one note. Keep your fingers close to the black keys.',
        spot(
          'Swaying round D♯',
          '66-71',
          'The tune never leaves five keys. It only needs calm fingers and an even count of three.',
          'slow right 66-69',
          'loop both 66-69'
        ),
        spot(
          'Repeated notes that dance',
          '72-81',
          'Long, short, long on one note. The short one belongs to the note after it.',
          'loop right 72-75',
          'loop both 73-76'
        )
      ),
      section(
        'thirds',
        'Two notes at a time',
        '82-97',
        3,
        'The same tune in thirds and sixths.',
        'The right hand now plays the happy tune in pairs, thirds at first, then leaps to sixths and octaves.',
        spot(
          'Thirds that sing',
          '82-85, 90-93',
          'Both notes must start together, and the top one leads. Lift every finger a little higher than seems necessary.',
          'top right 82-85',
          'slow right 82-85',
          'loop right 82-85'
        ),
        spot(
          'Leaping pairs',
          '86-89',
          'Pairs jump up to an octave. The hand stays open and the arm does the travelling.',
          'slow right 86-89',
          'loop both 86-89'
        ),
        spot(
          'Back to the dark',
          '94-97',
          'The top line falls to F♯, and a held note underneath leads back to the opening.',
          'slow both 94-97'
        )
      ),
      again(
        'sad-3',
        'The turning tune, twice',
        '98-145',
        'sad',
        'The opening and the step up again, to the end.'
      ),
    ],
  },
  {
    id: 'mutopia-2084',
    level: 8,
    listed: false,
    role: 'study',
    era: 'Romantic',
    tempo: 80,
    intro: 'Eight bars for the left hand, which almost never gets a study of its own.',
    order: 'Left hand alone for the first week. The right hand only adds chords.',
    keyboard: 'A study in evenness. The Casio shows everything that matters.',
    sections: [
      section(
        'wind',
        'Winding',
        '1-4',
        3,
        'The left hand winds around four notes.',
        'Four quick notes to each beat, all inside one small space. The right hand taps short chords above.',
        spot(
          'Weak side of the hand',
          '1-4',
          'Fingers 3, 4 and 5 do most of the turning, and they are the slow ones. Use rhythms before speed.',
          'long-short left 1',
          'short-long left 1',
          'bursts left 1-2',
          'loop both 1-4'
        )
      ),
      section(
        'unwind',
        'Unwinding',
        '5-8',
        3,
        'A longer line, and a long way down to G.',
        'In bars 7 and 8 the winding turns into a long line down to the lowest G.',
        spot(
          'The way down',
          '7-8',
          'The thumb passes under twice, close together. Practise stopping on each thumb.',
          'bursts left 7',
          'long-short left 7-8',
          'loop both 7-8'
        )
      ),
    ],
  },
  {
    id: 'mutopia-957',
    level: 9,
    listed: true,
    role: 'older',
    era: 'Classical',
    tempo: 120,
    intro:
      'A finale with a trick in it. The same small tune keeps coming back, and each time the left hand divides the beat differently.',
    order:
      'Learn the tune, then learn the three left hand versions under it: two, three and four notes to a beat.',
    keyboard:
      'In the syllabus this movement is played together with the slow one before it. A few notes in bars 12, 47, 92 and 102 are moved an octave to fit your keys.',
    sections: [
      section(
        'tune',
        'The little tune',
        '1-16',
        2,
        'One rhythm, long short short, all the way through.',
        'Long, short, short. That rhythm fills the movement. The left hand moves in quiet thirds.',
        spot(
          'Long, short, short',
          '1-8',
          'The two short notes tend to snap. They are exactly half of the long one, no quicker.',
          'loop right 1-4',
          'loop both 1-8'
        ),
        spot(
          'Same rhythm, both hands',
          '9-12',
          'Both hands play the rhythm together, an octave apart. Any difference is easy to hear.',
          'loop both 9-12'
        )
      ),
      section(
        'minor',
        'A sudden cloud',
        '17-33',
        3,
        'E minor, with the left hand in quick notes.',
        'Quick rocking in the left hand, a leap in the right, and a scale in both hands at bar 22.',
        spot(
          'Rocking under the tune',
          '18-21',
          'Two notes and one note take turns at full speed. The wrist does the rocking.',
          'loop left 18-21',
          'loop both 18-21'
        ),
        spot(
          'Both hands run',
          '22-24',
          'Sixteenths in both hands. The thumbs cross at different moments, so put each hand through the rhythms first.',
          'bursts right 22',
          'bursts left 22',
          'loop both 22-25'
        )
      ),
      section(
        'three',
        'Three under the tune',
        '34-51',
        3,
        'Triplets in the left hand against the long, short, short.',
        'The left hand plays three even notes to a beat. The right hand still plays long, short, short. They only meet on the beat.',
        spot(
          'Three against the rhythm',
          '35-43',
          'If you try to place every note by thinking, it seizes up. Get each hand to run by itself, then lean only on the beat they share.',
          'loop left 35-38',
          'beats both 35-38',
          'loop both 35-38'
        )
      ),
      section(
        'c-major',
        'The loud middle',
        '52-72',
        3,
        'Scales in both hands, then pounding chords.',
        'Full scales in both hands answer full chords. The hands are far apart, so know where each one lands.',
        spot(
          'Scales together',
          '52, 56, 60, 64',
          'It is the same scale each time, starting on another note. Match the hands on the first note of each beat.',
          'long-short right 52-53',
          'long-short left 52-53',
          'loop both 52-53'
        ),
        spot(
          'Four-note chords',
          '54-55, 58-59, 62-63',
          'The left hand repeats a chord that spans an octave. Bounce from the wrist and don’t press.',
          'loop left 54-55',
          'loop both 58-61'
        ),
        spot(
          'Falling broken chord',
          '66-68',
          'The right hand drops, leaps an octave, and drops again.',
          'bursts right 66-67',
          'loop both 66-69'
        )
      ),
      section(
        'four',
        'Four, then three over four',
        '73-88',
        3,
        'The tune comes home and the right hand breaks into triplets.',
        'Now four left hand notes to a beat. At bar 81 the right hand plays three against those four. It is the hardest thing in the movement.',
        spot(
          'Three over four',
          '81-88',
          'Three in one hand and four in the other. Don’t count it out at speed. Practise each hand until it runs, then join them and listen only for the beat.',
          'loop right 81-84',
          'loop left 81-84',
          'beats both 81-84',
          'loop both 81-84'
        ),
        spot(
          'Four under the tune',
          '73-80',
          'The left hand opens and closes twice in each bar.',
          'shapes left 73-76',
          'loop both 73-76'
        )
      ),
      section(
        'end',
        'The race to the end',
        '89-118',
        3,
        'Every version of the tune, one after another.',
        'All the earlier patterns return quickly. Then a run of broken octaves and two last chords.',
        spot(
          'Broken octaves again',
          '93-96, 113-116',
          'Thumb and little finger, three to a beat, while the left hand plays four. It is bar 81 in new keys.',
          'loop right 93-96',
          'loop both 113-116'
        ),
        spot(
          'The short tune with the small note',
          '105-112',
          'The tune turns up in short notes over C. Keep the left hand quiet and level beneath it.',
          'loop both 105-108'
        ),
        spot(
          'The last chord',
          '116-118',
          'The hands spread wide for the final chord. Find it from bar 116, not by itself.',
          'loop both 116-118'
        )
      ),
    ],
  },
  {
    id: 'mutopia-1023',
    level: 9,
    listed: true,
    role: 'later',
    era: 'Romantic',
    tempo: 80,
    intro:
      'Two minutes of perfect manners. A soft marching left hand, and a tune with a wink in it.',
    order: 'Start with the left hand, two bars a day, until it is as steady as a clock.',
    keyboard:
      'Schubert marks it soft almost throughout. Keep the notes short and light, which the Casio can do.',
    sections: [
      section(
        'march',
        'The soft march',
        '1-10',
        2,
        'Low note, chord, low note, chord.',
        'Two bars of left hand alone set the pace. The tune comes in at bar 3 with small notes in front.',
        spot(
          'Like a clock',
          '1-10',
          'The left hand jumps on every beat for two minutes. It must feel lazy. Drop on the low note and bounce up to the chord.',
          'loop left 1-4',
          'loop left 5-10'
        ),
        spot(
          'Small notes in front',
          '3-7',
          'The small notes come just before the beat and the main note lands on it. Learn the tune plain, then add them.',
          'slow right 3-6 | Without the small notes | Leave them out until the tune is exact.',
          'loop both 3-6'
        ),
        spot(
          'Two parts in one hand',
          '8-10',
          'The top holds while lower notes move, then sixths and thirds run together. Learn it slowly, with the printed fingers.',
          'slow right 8-10',
          'loop both 8-10'
        )
      ),
      again('march-2', 'The march again', '11-18', 'march', 'The same eight bars.'),
      section(
        'lift',
        'A lighter place',
        '19-26',
        2,
        'A♭ major. The same march in a better mood.',
        'The left hand keeps marching. The tune moves into the major and smiles.',
        spot(
          'New chords, same step',
          '19-26',
          'Three-note chords in the left hand now, with four black keys. Find them as shapes.',
          'shapes left 19-22',
          'loop both 19-22'
        )
      ),
      again('lift-2', 'Lighter again', '27-34', 'lift', 'The same eight bars.'),
      section(
        'proud',
        'Suddenly proud',
        '35-42',
        3,
        'Big chords, then a run in pairs.',
        'Full four-note chords, the only loud place in the piece. Then the tune answers in pairs of notes.',
        spot(
          'Full chords',
          '35-38',
          'Four notes in the right hand while the left hand still marches. Set the hand before the beat, then drop.',
          'shapes right 35-38',
          'loop both 35-38'
        ),
        spot(
          'Pairs over the march',
          '39-42',
          'Sixths move in step in the right hand. Keep one hand shape and slide it.',
          'slow right 39-42',
          'loop both 39-42'
        )
      ),
      again('proud-2', 'Proud again', '43-50', 'proud', 'The same eight bars.'),
      section(
        'last',
        'Home and away',
        '51-78',
        2,
        'The march returns, then turns to the major and fades.',
        'The tune comes home in F minor. At bar 65 it changes to F major, repeats itself, and walks off.',
        spot(
          'The way back',
          '51-64',
          'It starts like bar 3 and ends differently. Bars 56 to 64 are the new part.',
          'slow right 56-61',
          'loop both 57-62'
        ),
        spot(
          'Into the major',
          '65-78',
          'A becomes natural, and that one key changes the mood. Two voices in the right hand again, so hold the lower one.',
          'slow right 65-70',
          'loop both 65-68',
          'loop both 73-78'
        )
      ),
    ],
  },
  {
    id: 'mutopia-2085',
    level: 9,
    listed: false,
    role: 'study',
    era: 'Romantic',
    tempo: 84,
    intro:
      'Double notes. Two fingers at a time, three times to a beat, first right then left.',
    order: 'A few minutes a day, and stop at the first sign of a tight forearm.',
    keyboard: 'Two notes that don’t start together are easy to hear on the Casio.',
    sections: [
      section(
        'right',
        'The right hand’s turn',
        '1-4',
        3,
        'Thirds that repeat, then walk.',
        'Pairs of notes in triplets. Repeated ones bounce from the wrist, and moving ones walk from the fingers.',
        spot(
          'Both at once',
          '1-4',
          'The two notes drift apart when the hand tires. Play each pair as one drop.',
          'top right 1-2',
          'slow right 3-4',
          'bursts right 1-2',
          'loop right 1-4'
        ),
        spot(
          'Climbing by half steps',
          '4',
          'The pairs climb through the black keys, so the shape changes under your fingers each time. Learn it as nine small chords.',
          'slow right 4-5',
          'loop both 3-4'
        )
      ),
      section(
        'left',
        'The left hand answers',
        '5-8',
        3,
        'The same thing on the weaker side, then a broken chord.',
        'The left hand gets its share in bars 5 and 6. The right hand finishes, higher up.',
        spot(
          'Left hand pairs',
          '5-6',
          'It is written high, so your left hand sits in front of you. Bring the elbow in a little.',
          'slow left 5-6',
          'loop left 5-6'
        ),
        spot(
          'The top of the hand',
          '7-8',
          'Fingers 4 and 5 lead while the thirds climb, then everything falls down one chord of D.',
          'slow right 7-8',
          'bursts right 7',
          'loop both 7-8'
        )
      ),
    ],
  },
];
