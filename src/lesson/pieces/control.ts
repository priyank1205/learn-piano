import { again, inKey, section, spot, type TaughtPiece } from '../plan.ts';

// Stage 7. RCM Levels 6 and 7.
export const control: TaughtPiece[] = [
  {
    id: 'mutopia-232',
    level: 6,
    listed: true,
    role: 'older',
    era: 'Classical',
    tempo: 100,
    intro:
      'A cheerful first movement with everything a classical sonata has, in small size: a tune, a second tune, a storm and a way home.',
    order:
      'Learn the scale runs in bars 24 to 30 first. They set the speed for everything else.',
    keyboard:
      'It wants a light left hand under a clear tune. The Casio can’t do that balance, so work on evenness and save the rest.',
    sections: [
      section(
        'first',
        'The first tune',
        '1-16',
        2,
        'A singing tune over a rocking left hand.',
        'The left hand rocks between three notes of each chord. It runs under nearly every bar, so it has to feel like nothing.',
        spot(
          'The rocking left hand',
          '1-7',
          'It gets stiff because the thumb hits G again and again. Turn the forearm like a door handle and let the thumb fall.',
          'shapes left 1-7',
          'loop left 1-7'
        ),
        spot(
          'The thumb keeps knocking',
          '9-14',
          'The right hand answers a knocking G with two notes at a time. Keep the thumb light so the upper notes lead.',
          'shapes right 9-14',
          'loop right 9-12'
        )
      ),
      section(
        'second',
        'Runs and sparkle',
        '17-31',
        3,
        'G major, then scales at full speed.',
        'The second tune lasts seven bars. Then the right hand runs, four notes to a beat. This is the hardest page of the piece.',
        spot(
          'Runs like beads on a string',
          '24-28',
          'Runs break where the thumb passes under. The rhythms below move that weak spot around until it disappears.',
          'bursts right 24-25',
          'long-short right 24-25',
          'short-long right 24-25'
        ),
        spot(
          'Two climbs',
          '29-30',
          'The hand jumps from the top of one scale to the start of the next. Practise the jump by itself, then the scales on both sides.',
          'bursts right 29-30',
          'loop both 29-31'
        ),
        spot(
          'The second tune',
          '17-23',
          'An octave leap up to B opens it. The left hand must not notice.',
          'loop both 17-20'
        )
      ),
      section(
        'storm',
        'Clouds',
        '32-49',
        3,
        'It darkens, and the left hand gets the scales.',
        'The bass holds onto G while the harmony turns cloudy. Then both hands trade jobs: chords above, scales below.',
        spot(
          'The left hand runs',
          '41-47',
          'Most people have practised right hand scales far more. Slow this down more than you think you need to.',
          'long-short left 41-42',
          'loop left 41-44',
          'loop both 45-47'
        ),
        spot(
          'One long slide',
          '49',
          'Sixteen notes down from high F with one small turn near the top, and nothing to hide behind. It has to arrive exactly when the tune returns.',
          'bursts right 49',
          'long-short right 49'
        ),
        spot(
          'Stuck on G',
          '32-40',
          'Only the inner notes change. Find the note that moves in each new shape.',
          'shapes left 32-39'
        )
      ),
      again('first-2', 'The first tune again', '50-63', 'first', 'Bar for bar the same.'),
      section(
        'home',
        'Home in C',
        '64-80',
        3,
        'Triplets, runs, and a last leap from the top key.',
        'The runs come back in the home key. Bar 79 starts on the highest C on your keyboard, then drops to a full chord.',
        spot(
          'Waves of three',
          '64-65',
          'Three notes to a beat after so many fours. Feel the beat in your body first, then fit the notes in.',
          'bursts right 64-65',
          'loop right 64-65'
        ),
        spot(
          'The last runs',
          '73-78',
          'These are the runs from the second tune in C major. The fingers change because the keys do.',
          'bursts right 73-74',
          'bursts right 77-78',
          'loop both 73-76'
        ),
        spot(
          'The final leap',
          '79-80',
          'Top C, then more than two octaves down for a chord, with the left hand moving too. Look at the chord, not the C. You can find the last key without looking.',
          'slow both 79-80'
        )
      ),
    ],
  },
  {
    id: 'mutopia-354',
    level: 6,
    listed: true,
    role: 'later',
    era: 'Romantic',
    tempo: 72,
    intro:
      'The first of Schumann’s Scenes from Childhood. A small tune floats on top while the two hands share the notes underneath.',
    order:
      'Play only the tune and the bass for a day. Add the middle notes when those two sing by themselves.',
    keyboard:
      'The tune should be the loudest of three layers. The Casio plays them alike, so sing the tune while you play.',
    pedal: true,
    sections: [
      section(
        'tale',
        'The tale begins',
        '1-8',
        2,
        'Three layers, two hands.',
        'The tune is on top and the bass is below. The middle notes start in the left hand and finish in the right thumb.',
        spot(
          'A shared triplet',
          '1, 3, 5',
          'Two notes in the left, one in the right thumb. The join should be impossible to hear.',
          'outer both 1-4',
          'slow both 1-4'
        ),
        spot(
          'Dotted over triplets',
          '2, 4, 6-7',
          'The short note in the tune comes just after the last middle note, not with it. It is close, but it is not the same.',
          'loop both 2-3 | Middle note, then tune | Say long, long, long and. The short note is the and.'
        )
      ),
      section(
        'turning',
        'The bass leads',
        '9-14',
        3,
        'The same idea steps down four times, then waits.',
        'Bars 9 to 12 are one pattern moving down a step each time. The bass has as much to say as the top.',
        spot(
          'Down one step',
          '9-12',
          'The shape stays the same but the hands keep moving. Learn the two outside lines and the rest will fit between.',
          'outer both 9-12',
          'loop both 9-12'
        ),
        spot(
          'The long wait',
          '13-14',
          'It slows and stops on one held chord. The dots, thumb notes and bass all meet there, so learn it note by note.',
          'slow both 13-14'
        )
      ),
      again(
        'tale-2',
        'Once more',
        '15-22',
        'tale',
        'The opening again, as if remembered.'
      ),
    ],
  },
  {
    id: 'mutopia-2068',
    level: 6,
    listed: false,
    role: 'study',
    era: 'Romantic',
    tempo: 60,
    intro:
      'Eight bars by Czerny on one skill: playing every key in a row, black and white, without a bump.',
    order: 'A short daily study. Two minutes a day beats twenty minutes once a week.',
    keyboard: 'Evenness is all it asks for, and the Casio shows that well.',
    sections: [
      section(
        'up',
        'Up and over',
        '1-4',
        2,
        'Every key in a row, up and then down.',
        'Third finger on the black keys, thumb on the white ones. Where two white keys touch, the second finger helps.',
        spot(
          'Thumb and three',
          '1-3',
          'The hand is narrow here, so fingers trip over each other. Keep the wrist level and the third finger curved.',
          'long-short right 1',
          'short-long right 1',
          'loop right 1-4'
        )
      ),
      section(
        'down',
        'And home',
        '5-8',
        3,
        'Once more up, then a scale comes tumbling down.',
        'Bar 7 leaves the black keys for a falling scale with a jump in the middle. It ends with two leaps.',
        spot(
          'The tumble',
          '7',
          'Halfway through, the hand jumps back up to A and starts again. Plan the jump before the first note.',
          'bursts right 7',
          'long-short right 7',
          'loop both 7-8'
        )
      ),
    ],
  },
  {
    id: 'fur-elise',
    level: 7,
    listed: true,
    role: 'later',
    era: 'Classical',
    tempo: 108,
    intro:
      'One famous tune that keeps coming home, with two surprises in between. Learn the tune well and more than half the piece is done.',
    order:
      'Start with the opening. Then begin the quick runs straight away, long before you reach them. They need the most weeks.',
    keyboard:
      'On a real piano a light pedal joins the rolling left hand, and most of the piece is very quiet. The Casio can do neither, so work on evenness now. A few notes in bars 89, 99, 101 and 125 lie outside its keys and are printed an octave closer in.',
    pedal: true,
    unfolded: true,
    sections: [
      section(
        'opening',
        'The opening',
        '1-16',
        1,
        'One line of even notes, passed from hand to hand.',
        'Six even notes to a bar, and only one hand plays at a time. The ear should never hear where one hand stops and the other starts.',
        spot(
          'The first five notes',
          '0-1, 5, 9, 13',
          'It starts on your two weakest fingers, so nearly everyone rushes. Uneven practice is the cure. Lean on one note, then on the other, and the plain version comes out level.',
          'long-short right 1',
          'short-long right 1'
        ),
        spot(
          'Passing the line between hands',
          '2-3, 6-7, 10-11, 14-15',
          'Six even notes, three in each hand. The gap you hear is the right hand arriving late, because it waits for the left to finish. Have it on its keys before it is needed.',
          'shapes right 2-3 | Find both shapes | Press each group as one chord. This is where your hand needs to be before the notes start.',
          'loop both 2-3 | One line, two hands | Play the left hand while the right is already resting on its keys.'
        ),
        spot(
          'The reach up to E',
          '4, 12',
          'Thumb to little finger, a whole octave, with no time to look. Open the hand while the thumb is still down. The little finger then falls onto E by itself.',
          'slow right 4-5 | Thumb, open, land | Go slowly enough to feel the hand open before you play the high E.'
        )
      ),
      section(
        'reply',
        'The singing reply',
        '17-22',
        2,
        'A longer melody over the rolling left hand, then an echo on E.',
        'The right hand sings for four bars. Then one note, E, bounces up through three octaves between the hands.',
        spot(
          'Open and close',
          '17-19',
          'The tune drops to the thumb and springs back up in every bar. The same move happens three times, one step lower each time.',
          'shapes right 17-19',
          'loop both 17-19'
        ),
        spot(
          'E, E, E',
          '20-22',
          'Five E’s across three octaves, and the hands take turns. Count through it. It is the easiest place in the piece to lose the beat.',
          'slow both 20-22',
          'loop both 20-23'
        )
      ),
      again(
        'home-1',
        'Home again',
        '23-43',
        'opening',
        'The opening and the reply once more.'
      ),
      inKey(
        'F major',
        'major',
        'Into F major',
        '44-51',
        2,
        'A warmer tune with ornaments. The left hand starts to rock.',
        'The mood lifts. The left hand rocks in sixteenths and the right hand decorates a simple tune.',
        spot(
          'Small notes',
          '45-48',
          'The small notes don’t get any time of their own. They borrow it from the note before. Leave them out until the tune is steady, then drop them in.',
          'loop both 45-48 | Without the small notes | Skip the small notes for now. Keep the tune exactly on the beat.'
        ),
        spot(
          'The rocking left hand',
          '46-51',
          'The left hand has to keep rocking while its bottom note moves. Learn each bar as a shape first.',
          'shapes left 46-51',
          'loop left 46-51'
        )
      ),
      inKey(
        'C major',
        'runs',
        'The quick runs',
        '52-56',
        3,
        'Twice as many notes to each beat. This is where most people stop.',
        'You are in C major now, with four notes to every beat instead of two. The beat itself doesn’t change, so practise the whole piece at the speed you can manage here.',
        spot(
          'The thumb walks, the little finger stays',
          '52, 54',
          'It looks like twelve different notes. It is really one slow tune in the thumb, C G A B C D, with the same high G after every note.',
          {
            name: 'Only the thumb’s tune',
            how: 'Learn the tune first. Finger 2 takes the D so the thumb is free for the next bar.',
            meter: '3/8',
            bpm: 60,
            right: 'C5s^1 G4s^1 A4s^1 B4s^1 C5s^1 D5s^2 | E5q.^1',
          },
          'bursts right 52 | Add the high G | Rock from the forearm, like turning a key. The little finger hardly moves.'
        ),
        spot(
          'Up, over and down',
          '53, 55',
          'The hand changes place twice inside one bar. Finger 3 crosses over the thumb onto E, then the hand reaches back up to G. Slips here are nearly always the wrong finger, not the wrong note.',
          'slow right 53 | Half speed, right fingers | Say the finger numbers aloud. Don’t speed up until they are the same every time.',
          'bursts right 53'
        ),
        spot(
          'The left hand hardly moves',
          '52-56',
          'The left hand marks the beat for the runs above it. If you have to look at it, the runs will stumble.',
          'loop left 52-55 | By feel | Play it without looking down. It has to run by itself.'
        )
      ),
      section(
        'bridge',
        'The way back',
        '57-59',
        2,
        'The runs slow down until only E and D♯ are left.',
        'E and D♯ rock back and forth until you can’t tell where the tune begins. You have to count, or it never ends.',
        spot(
          'How many times',
          '57-59',
          'Everyone loses count here. Feel three beats to a bar and lean on the first one.',
          'loop right 56-60 | Count the rocking | Count one, two, three aloud. The tune starts again on the third beat of bar 59.'
        )
      ),
      again('home-2', 'Home again', '60-81', 'opening', 'The same music as before.'),
      section(
        'storm',
        'The dark middle',
        '82-98',
        3,
        'Thick chords over a low note that keeps drumming.',
        'The left hand repeats one low note, six to a bar. Above it the right hand moves in thick, slow chords.',
        spot(
          'Six on one key',
          '82-90',
          'One finger tires in seconds. Change fingers, 3, 2, 1, and stay close to the key so it has time to come back up.',
          'loop left 82-85'
        ),
        spot(
          'Thick chords',
          '82-83, 86-91, 94-95',
          'Up to four notes, and the chord often changes on the last beat of the bar. Find each shape silently before it is due.',
          'shapes right 82-87',
          'loop both 82-87'
        )
      ),
      section(
        'climb',
        'The climb and the slide',
        '99-103',
        3,
        'Up through three octaves on A minor, then every key on the way down.',
        'Three notes to a half beat, all in the right hand. It climbs in broken chords, turns, and slides down the black and white keys to the tune.',
        spot(
          'Up in broken chords',
          '99-101',
          'A, C, E, three times, each an octave higher. The thumb has to be ready early, so practise the hand positions as chords first.',
          'shapes right 99-101',
          'loop right 99-101'
        ),
        spot(
          'The slide down',
          '102-103',
          'Every key in a row. Third finger on black, thumb on white, and nothing else needs thought.',
          'long-short right 102-103',
          'loop right 102-104'
        )
      ),
      again(
        'home-3',
        'Home for good',
        '104-125',
        'opening',
        'The opening a last time, and a quiet close on A.'
      ),
    ],
  },
  {
    id: 'mutopia-61',
    level: 7,
    listed: true,
    role: 'older',
    era: 'Baroque',
    tempo: 90,
    intro:
      'A chase. The left hand plays exactly what the right hand played, one bar later. Both hands are equal, and there is nowhere to hide.',
    order:
      'Learn four bars at a time, always hands apart first. The left hand needs twice as long.',
    keyboard: 'Written for a keyboard without touch or pedal. The Casio suits it.',
    sections: [
      section(
        'chase',
        'The chase starts',
        '1-11',
        3,
        'The left hand follows one bar behind.',
        'Bar 1 in the right hand is bar 2 in the left. Hear the second voice come in, as if someone had joined the game.',
        spot(
          'One bar behind',
          '1-4',
          'Your left hand has the same tune as your right, with other fingers. Learn it as well as you know the first one.',
          'loop left 2-4',
          'loop both 1-4'
        ),
        spot(
          'Both hands rolling',
          '4-6',
          'Sixteenths in both hands together. Each hand circles around one note, so think of four circles rather than twelve notes.',
          'bursts right 5',
          'bursts left 5',
          'loop both 5-6'
        ),
        spot(
          'Into the landing',
          '7-11',
          'The right hand runs while the left walks, and both must reach C together.',
          'beats both 8-11',
          'loop both 9-11'
        )
      ),
      section(
        'clouds',
        'Through the minors',
        '12-25',
        3,
        'The left hand leads now.',
        'This time the left hand starts. The music wanders through darker keys, so accidentals come and go in every bar.',
        spot(
          'The left hand leads',
          '12-15',
          'The game is turned over. Listen for the right hand copying the left.',
          'loop left 12-14',
          'loop both 12-15'
        ),
        spot(
          'Changing keys',
          '16-20',
          'E♭, F♯ and C♯ all arrive within a few bars. Name them before you play so none is a surprise.',
          'slow both 16-20'
        ),
        spot(
          'Down the ladder',
          '21-25',
          'One pattern steps down a bar at a time. Learn it once and move it.',
          'shapes right 21-25',
          'loop both 21-25'
        )
      ),
      section(
        'home',
        'The race home',
        '26-34',
        3,
        'The first chase again in a new key, and a firm close.',
        'It is the music of bars 4 to 11, moved so that it ends in F. Your hands will want to go to the old place.',
        spot(
          'Old tune, new place',
          '26-30',
          'You know the pattern, but not from here. Practise the first note of each beat to fix the new places.',
          'beats both 26-30',
          'loop both 26-28'
        ),
        spot(
          'The close',
          '31-34',
          'The last run falls through both hands to the final F. Don’t slow down until the very last beat.',
          'bursts right 31',
          'loop both 31-34'
        )
      ),
    ],
  },
  {
    id: 'prelude-in-e-minor',
    level: 7,
    listed: true,
    role: 'later',
    era: 'Romantic',
    tempo: 56,
    intro:
      'Almost no tune, just two notes sighing. Everything happens in the left hand, where one finger moves at a time.',
    order:
      'Learn the left hand as a chain of chords where one note changes. Then the right hand takes an afternoon.',
    keyboard:
      'This piece lives on quiet, even chords and a pedal. On the Casio learn the notes, the slow changes and the long line. Take it to a real piano for the rest.',
    pedal: true,
    sections: [
      section(
        'sigh',
        'The sigh',
        '1-12',
        3,
        'Eight chords to a bar, sinking a half step at a time.',
        'The chords never jump. One finger slides down a half step, then another. Watch for the finger that moves.',
        spot(
          'One finger at a time',
          '1-9',
          'If you read every chord from scratch, it never flows. Find only the note that changes and leave the rest of the hand alone.',
          'shapes left 1-4',
          'shapes left 5-9',
          'loop left 1-4 | Eight even chords | All three notes together, every time. Stay in contact with the keys.'
        ),
        spot(
          'The first bend',
          '9-12',
          'The right hand finally moves, then the left hand stops. Know exactly where the silence comes.',
          'slow both 9-12'
        )
      ),
      section(
        'cry',
        'The cry',
        '13-25',
        3,
        'The sigh again, one outburst, and three last chords.',
        'It starts the same way, then breaks open in bars 16 to 18. After that it sinks back and never recovers.',
        spot(
          'The outburst',
          '16-18',
          'The left hand leaps and the right hand turns, together, for two bars. It is most of the difficulty in the piece.',
          'slow right 16-18',
          'slow left 16-18',
          'loop both 16-18'
        ),
        spot(
          'Three last chords',
          '23-25',
          'A long silence, then three quiet chords. Some reach lower than your keyboard and are printed an octave up. Count the silence.',
          'slow both 23-25'
        )
      ),
    ],
  },
  {
    id: 'mutopia-2081',
    level: 7,
    listed: false,
    role: 'study',
    era: 'Romantic',
    tempo: 48,
    intro:
      'Eight notes to every beat, close under the hand. Czerny’s cure for lumpy fingers.',
    order:
      'Two minutes a day at a speed where every note is clear. Speed arrives by itself.',
    keyboard: 'Only evenness counts here. The Casio is enough.',
    sections: [
      section(
        'spin',
        'Spinning',
        '1-4',
        3,
        'Small circles around one place.',
        'The hand stays still and the fingers spin. Feel one beat for every eight notes.',
        spot(
          'Even circles',
          '1-4',
          'Fingers 4 and 5 are late and the thumb is loud. Changing the rhythm gives every finger a turn at being the strong one.',
          'long-short right 1',
          'short-long right 1',
          'bursts right 1-2'
        )
      ),
      section(
        'climb',
        'Climbing',
        '5-8',
        3,
        'The circles move up, then come home to G.',
        'Now the hand shifts between circles. The shift must not show.',
        spot(
          'Hidden shifts',
          '5-7',
          'The gap comes when the hand moves. Arrive in the new place on the last note of the old one.',
          'shapes right 5-7',
          'bursts right 5-6',
          'loop both 5-8'
        )
      ),
    ],
  },
];
