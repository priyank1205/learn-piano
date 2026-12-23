import { section, spot, type TaughtPiece } from '../plan.ts';

// Stage 9. RCM Level 10, the last one before diploma study.
export const virtuoso: TaughtPiece[] = [
  {
    id: 'prelude-in-c',
    level: 10,
    listed: true,
    role: 'older',
    era: 'Baroque',
    tempo: 68,
    intro:
      'The notes are easy, which is the point. The syllabus sets it with the fugue that follows, and the fugue is not.',
    order:
      'Learn it as thirty chords, not five hundred notes. A week is enough. Then start the fugue.',
    keyboard:
      'Bach had no pedal, and the two lowest notes in each bar are meant to be held by the left hand. The Casio is fine for this.',
    sections: [
      section(
        'open',
        'One shape, many colours',
        '1-11',
        1,
        'The same pattern, a new chord in every bar.',
        'Each bar is one chord, broken the same way twice. The left hand holds its two notes while the right hand plays the rest.',
        spot(
          'Bars as chords',
          '1-11',
          'If you learn it note by note you will forget it. Learn the chords, and the piece is a story with a few surprises.',
          'shapes right 1-11',
          'loop both 1-4'
        )
      ),
      section(
        'middle',
        'The low road',
        '12-23',
        2,
        'Stranger chords, sinking.',
        'The chords tighten and sink towards the bottom. Some of them clash on purpose. Let them.',
        spot(
          'Strange chords',
          '12-15, 20-23',
          'These don’t sit under the hand like the others. Find the one note that has changed since the last bar.',
          'shapes right 12-15',
          'shapes right 19-23',
          'loop both 20-23'
        )
      ),
      section(
        'end',
        'Over a held bass',
        '24-35',
        2,
        'Eight bars on G, then the pattern lets go.',
        'The bass stays on G from bar 24 to 31, and the tension builds without getting faster. Then it falls to C.',
        spot(
          'The pattern breaks',
          '33-35',
          'After thirty-two bars the hand is on autopilot, and here the pattern changes. Learn these two bars first of all.',
          'slow right 33-35',
          'loop both 32-35'
        )
      ),
    ],
  },
  {
    id: 'mutopia-4',
    level: 10,
    listed: true,
    role: 'older',
    era: 'Baroque',
    tempo: 66,
    intro:
      'Four voices, two hands, one tune. The tune comes in twenty-four times in twenty-seven bars, often before the last one has finished.',
    order:
      'Take two bars a week. Know every voice by itself first. There is no quicker way that works.',
    keyboard:
      'You can’t make one voice louder on the Casio, so bring the tune out by joining it and lifting the others slightly.',
    sections: [
      section(
        'four',
        'Four voices arrive',
        '1-6',
        3,
        'Alto, soprano, tenor, bass, one after another.',
        'One voice alone, then a second, a third, a fourth. By bar 6 each hand is playing two people.',
        spot(
          'The tune by itself',
          '1-2',
          'This tune is all there is, so its fingering and its breath have to be settled before anything is added.',
          'slow right 1-2',
          'loop right 1-2'
        ),
        spot(
          'Two voices in one hand',
          '2-4',
          'One voice holds while the other moves, inside the same hand. Play each alone, then both, and listen for held notes that let go too soon.',
          'top right 2-4',
          'low right 2-4',
          'slow right 2-4'
        ),
        spot(
          'All four',
          '5-6',
          'The left hand has two voices now as well. Follow the finger numbers exactly. A wrong finger here has no way out.',
          'slow left 5-6',
          'slow both 5-6',
          'loop both 5-6'
        )
      ),
      section(
        'overlap',
        'Treading on each other’s heels',
        '7-13',
        3,
        'The tune comes in before the last one ends.',
        'Entries overlap from bar 7. Mark each one in your score. You should be able to say who has the tune at any moment.',
        spot(
          'Who has the tune',
          '7-10',
          'With two entries at once, the second is the one to follow. The first is already known to the listener.',
          'slow right 7-10',
          'slow left 7-10',
          'loop both 7-8'
        ),
        spot(
          'To the first landing',
          '11-13',
          'It gathers itself and lands in A minor in bars 13 and 14. All four voices need to arrive together.',
          'outer both 11-13',
          'slow both 11-13'
        )
      ),
      section(
        'crowd',
        'The crowded middle',
        '14-19',
        3,
        'Entries only a beat apart.',
        'After the landing, the tune enters four times almost at once. This is the hardest page of the fugue.',
        spot(
          'Four in two bars',
          '14-17',
          'Notes change hands here. The finger numbers show which thumb takes them.',
          'slow right 14-16',
          'slow left 14-16',
          'loop both 14-15',
          'loop both 16-17'
        ),
        spot(
          'Wide voices',
          '18-19',
          'The voices spread so far that both hands stretch at once. Let go only of notes that have finished.',
          'slow both 18-19'
        )
      ),
      section(
        'home',
        'The last entries',
        '20-27',
        3,
        'Home to C, with the bass holding on.',
        'The last entries come over a low C that is held to the end. The voices thin out and rise.',
        spot(
          'Four more entries',
          '20-23',
          'It is as thick as before, but you are tired now. Practise from here as often as from the start.',
          'slow right 20-23',
          'slow left 20-23',
          'loop both 20-21'
        ),
        spot(
          'Over the long C',
          '24-27',
          'The little finger holds C while the rest of the left hand still plays a voice. The last bar floats up and away.',
          'slow left 24-27',
          'slow both 24-27',
          'loop both 26-27'
        )
      ),
    ],
  },
  {
    id: 'mutopia-1778',
    level: 10,
    listed: true,
    role: 'later',
    era: 'Around 1900',
    tempo: 48,
    intro:
      'Moonlight. Most of the notes are gentle. Keeping them gentle, in time, in five flats, takes years.',
    order:
      'Learn bars 27 to 42 first. The left hand waves there are where the practice goes.',
    keyboard:
      'This is the piece that needs a real piano most. The pedal and the softest touches are half the music. Learn it here, but plan to finish it elsewhere. A few notes in bars 15 to 21 and 39 are moved an octave to fit your keys.',
    pedal: true,
    sections: [
      section(
        'moon',
        'Hanging in the air',
        '1-14',
        2,
        'Thirds that float over the bar line.',
        'Three slow beats to a bar, with three parts to each. The tune is tied across the beats so that you lose track of them. You mustn’t.',
        spot(
          'Ties over the beat',
          '1-8',
          'The tune moves between the beats and hangs over them. Count the nine small beats aloud until you can feel the long notes.',
          'slow both 1-4',
          'loop both 1-4 | Count nine | Count the small beats. Hold every tied note for all of them.'
        ),
        spot(
          'Two against three',
          '3-7',
          'Some beats are split in two instead of three. Two even notes should sound lazy, not late.',
          'slow right 3-7',
          'loop right 3-6'
        ),
        spot(
          'Low note, high chord',
          '9-14',
          'The left hand plays deep in the bass and then joins the right hand up high. Travel slowly and arrive early.',
          'slow both 9-10',
          'slow both 11-14'
        )
      ),
      section(
        'swell',
        'The chords gather',
        '15-26',
        3,
        'Full chords in both hands, pressing forward.',
        'Chords of three notes in each hand move in step, with a deep bass under them. It pushes forward, then falls back.',
        spot(
          'Chords as a tune',
          '15-18, 22-24',
          'Six notes at once, but only the top one is the tune. Learn the top alone, then hang the chords from it.',
          'top right 15-18',
          'shapes right 15-18',
          'slow both 15-18'
        ),
        spot(
          'The great arch',
          '19-24',
          'The left hand has a low octave and high chords in one bar. Drop the bass, then move without hurry.',
          'slow left 19-24',
          'loop both 23-24'
        )
      ),
      section(
        'waves',
        'The waves',
        '27-42',
        3,
        'A tune over waves that never stop.',
        'Sixteen quick notes roll up through both hands under the tune. Nobody should hear where one hand takes over from the other.',
        spot(
          'One wave, two hands',
          '27-30',
          'The left hand starts each wave and the right thumb finishes it. Block the shapes, then practise the join between the hands.',
          'shapes left 27-30',
          'loop left 27-30',
          'slow both 27-28'
        ),
        spot(
          'The tune above',
          '27-34',
          'Fingers 4 and 5 hold the tune while the thumb plays the wave. That is a lot to ask of one hand, so learn the tune alone first.',
          'top right 27-34',
          'slow right 27-30'
        ),
        spot(
          'The crest',
          '37-42',
          'The flats turn into sharps, and it reaches its highest point. The keys are nearly the same. Only the names have changed.',
          'shapes left 37-40',
          'slow both 37-39',
          'loop both 40-42'
        )
      ),
      section(
        'calm',
        'Growing calm',
        '43-50',
        2,
        'The waves shrink to a rocking third.',
        'It is quieter and lower. The left hand rocks between two notes and the tune is in the middle of the hand.',
        spot(
          'The tune inside',
          '43-46',
          'Inner notes carry the tune, under longer ones on top. Hold the top and lean on the inside.',
          'slow right 43-46',
          'loop left 43-44',
          'loop both 43-44'
        ),
        spot(
          'Climbing back',
          '47-50',
          'Broken chords pass upwards from hand to hand until the first tune is in reach.',
          'slow both 47-50'
        )
      ),
      section(
        'return',
        'The moon again',
        '51-65',
        3,
        'The opening, with the waves still moving under it.',
        'The first tune comes back over a quiet accompaniment. One chord is changed, and it is the most beautiful one in the piece.',
        spot(
          'Old tune, moving bass',
          '51-58',
          'The tune still hangs over the beat, but now something moves on every small beat. Use it to place the long notes.',
          'slow left 51-54',
          'slow both 51-54',
          'loop both 55-58'
        ),
        spot(
          'The deep notes',
          '59-65',
          'The left hand drops to the bottom and leaps back up. Look down for the bass and up for the chord.',
          'slow both 59-62',
          'slow both 63-65'
        )
      ),
      section(
        'fade',
        'Fading',
        '66-72',
        2,
        'One last wave, then two chords.',
        'The waves return for a few bars, slower each time. The last chord is spread from the bottom to the top.',
        spot(
          'The last wave',
          '66-72',
          'It fades with fewer notes, not with less care. Count the long rests.',
          'slow both 66-69',
          'slow both 70-72'
        )
      ),
    ],
  },
  {
    id: 'mutopia-1029',
    level: 10,
    listed: false,
    role: 'study',
    era: 'Romantic',
    tempo: 60,
    intro:
      'Scriabin wrote it at fifteen or so. It is a study in weight: one dark tune over chords that never stop repeating.',
    order:
      'Learn the tune with your strongest fingers first. Then learn how to play it with the weakest ones.',
    keyboard:
      'The point of this study is one line louder than ten other notes. The Casio can’t do that. Learn the notes and stretches here, then take it to a teacher and a real piano.',
    pedal: true,
    sections: [
      section(
        'dark',
        'The dark tune',
        '1-8',
        3,
        'A rising tune on top of repeated chords.',
        'The tune climbs C♯, D♯, E, F♯, G♯, C♯. Everything else repeats quietly under it, eighth after eighth.',
        spot(
          'The tune over chords',
          '1-4',
          'The top fingers carry the tune while the lower ones repeat. Play the tune alone, legato, with the fingers you will use later.',
          'top right 1-4',
          'slow right 1-4',
          'loop right 1-4'
        ),
        spot(
          'Octaves in the left',
          '1-6',
          'A deep note, then octaves with the thumb repeating. If a chord is wider than your hand, roll it from the bottom.',
          'slow left 1-4',
          'loop left 1-3'
        ),
        spot(
          'An octave higher',
          '5-8',
          'The tune starts again higher, and the bass moves down by half steps. The two outside lines pull apart.',
          'outer both 5-8',
          'slow both 5-8'
        )
      ),
      section(
        'rise',
        'It rises',
        '9-16',
        3,
        'The tune moves into flats and grows.',
        'The key changes to five flats. The tune is the same, so trust your ear to check your reading.',
        spot(
          'Into the flats',
          '9-16',
          'Double flats and naturals appear for a few bars. Write in the names of any chord you misread twice.',
          'slow both 9-12',
          'slow both 13-16',
          'loop right 13-16'
        )
      ),
      section(
        'glow',
        'A warmer place',
        '17-24',
        2,
        'E♭ major. The repeated notes turn soft.',
        'The major key at last. The left thumb repeats one note, and small sliding steps appear in the middle of the chords.',
        spot(
          'Soft repeats',
          '17-24',
          'The chords change by only a note or two. Keep the fingers on the keys and move just the one that has to.',
          'slow right 17-20',
          'shapes right 21-24',
          'loop both 17-20'
        )
      ),
      section(
        'peak',
        'The peak',
        '25-33',
        3,
        'The dark tune at full weight.',
        'The opening returns, and this time it doesn’t turn away. Bars 29 to 32 fall from the top in great steps.',
        spot(
          'The great fall',
          '29-33',
          'An octave in the right hand, a moving line in the left, and repeated chords between them. Learn the outside lines, then fill them.',
          'outer both 29-32',
          'slow right 29-32',
          'slow left 29-32',
          'loop both 31-33'
        )
      ),
      section(
        'end',
        'Going out',
        '34-45',
        2,
        'It sinks to a low C♯.',
        'The tune breaks into sighs, lower each time. The repeated chords slow down and stop.',
        spot(
          'Sighs',
          '34-45',
          'Each sigh leans on its first note. The left hand holds a low note and repeats above it, so check that nothing lets go early.',
          'slow both 34-37',
          'loop both 41-45'
        )
      ),
    ],
  },
];
