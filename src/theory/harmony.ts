import { Key } from 'tonal';
import {
  cell,
  chord,
  example,
  lesson,
  line,
  pc,
  scale,
  up,
  type Cell,
  type Lesson,
} from './music.ts';
import type { Id } from './course.ts';

const romans = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
const triads = ['M', 'm', 'm', 'M', 'M', 'm', 'dim'];
const keys = ['G3', 'D4', 'F4', 'C4', 'A3', 'Bb3', 'Eb4', 'E4'];
function context(k: string) {
  const s = scale(k);
  const info = Key.majorKey(pc(k));
  const degree = (i: number) => s[i - 1]!;
  const symbol = (i: number) => info.triads[i - 1]!;
  const build = (i: number, inv = 0) => chord(degree(i), triads[i - 1]!, inv);
  const change = (...order: number[]) =>
    order.map((i) => cell(build(i), romans[i - 1] + ' · ' + symbol(i), 1.6));
  return { degree, symbol, build, change };
}
const C = context('C4');
const block = (notes: string[], name = 'Together') => cell(notes, name, 1.7);
const two = (a: string[], b: string[]) => [block(a, 'Start'), block(b, 'Resolve')];

export function harmony(id: Id, v: number): Lesson {
  const k = keys[v % keys.length]!;
  const a = pc(k);
  const { degree, symbol, build, change } = context(k);
  const home = example(
    'Home',
    C.change(1, 4, 5, 1),
    'I is home. IV moves away, V creates a strong pull, then I feels like a return. Listen to the last two chords.'
  );
  const way = example(
    'I → V',
    C.change(1, 5),
    'Roman numerals count roots from home. Uppercase means major, lowercase means minor. V begins on degree 5 and often sounds unfinished.'
  );
  const tonic = build(1);
  const fifth = degree(5);
  const major = chord(k, 'maj7');
  const minor = chord(k, 'm7');
  const seventh = chord(k, '7');
  const guide =
    'Use root position for each chord. Keep all the roots between ' +
    k +
    ' and ' +
    up(k, '8P') +
    '.';
  switch (id) {
    case 'family':
      return lesson(
        v,
        example(
          'I to IV',
          C.change(1, 2, 3, 4),
          'Stack alternate notes using only a major scale. The first four triads are major, minor, minor, major. These in-key chords are called diatonic.'
        ),
        example(
          'V to I',
          C.change(5, 6, 7, 1),
          'The last three are major, minor and diminished (°). This pattern works in every major key.'
        ),
        'What quality is the triad on degree 2 of ' + a + ' major?',
        ['Minor', 'Major', 'Diminished'],
        'Take degrees 2, 4 and 6. ' + build(2).join(', ') + ' spell ' + symbol(2) + '.',
        'In ' +
          a +
          ' major, build the triad on degree 2 with ' +
          degree(2) +
          ' at the bottom.',
        change(2),
        'Play every other scale note from degree 2. The first gap is three half steps.'
      );
    case 'numbers':
      return lesson(
        v,
        way,
        example(
          'I → vi',
          C.change(1, 6),
          'In C major, lowercase vi means A minor. The number gives the scale degree. The letter case gives the chord quality.'
        ),
        'In ' + a + ' major, which chord is vi?',
        [symbol(6), symbol(4), symbol(2)],
        'Degree 6 is ' + pc(degree(6)) + '. Lowercase vi asks for a minor triad.',
        'In ' + a + ' major, play I, vi, IV, V. Start on ' + k + '.',
        change(1, 6, 4, 5),
        guide
      );
    case 'cadence':
      return lesson(
        v,
        way,
        home,
        'A cadence is a phrase ending. Which pair gives a V to I ending in ' +
          a +
          ' major?',
        [symbol(5) + ' → ' + a, symbol(4) + ' → ' + a, a + ' → ' + symbol(5)],
        'The dominant starts on degree 5, ' +
          pc(fifth) +
          '. It resolves to the tonic ' +
          a +
          '.',
        'Play IV, V, I in ' + a + ' major. Finish with ' + k + ' in the bass.',
        change(4, 5, 1),
        guide
      );
    case 'deceptive':
      return lesson(
        v,
        home,
        example(
          'Unexpected turn',
          C.change(1, 4, 5, 6),
          'In a deceptive cadence V goes to vi instead of I. The leading note can still reach home inside the new chord.'
        ),
        'V goes to vi in ' + a + ' major. Which chord replaces the expected tonic?',
        [symbol(6), symbol(1), symbol(4)],
        'The new bass lies one scale step above ' +
          fifth +
          '. Its minor chord shares two notes with I.',
        'Play V to vi in ' + a + ' major. Start on ' + fifth + '.',
        change(5, 6),
        'Move the bass up one scale step, then stack a minor triad.'
      );
    case 'leading': {
      const iv = chord(up(degree(4), '-8P'), 'M', 2);
      return lesson(
        v,
        example(
          'Root position',
          C.change(1, 4),
          'Voice leading describes how each note moves between chords. Listen to the jump when both chords start on their roots.'
        ),
        example(
          'Nearest notes',
          two(C.build(1), ['C4', 'F4', 'A4']),
          'Keep C in place. E rises to F and G rises to A. The chord is still F major with C in the bass.'
        ),
        'Which note can stay put as ' + a + ' major moves to ' + symbol(4) + ' major?',
        [k, degree(3), degree(5)],
        'The tonic is also the fifth of IV. Keep it as the lowest note and move the other two notes up one scale step.',
        'Play I from ' +
          k +
          ', then IV over the same bass. Strike all three notes each time.',
        two(tonic, iv),
        'Use root position, then second inversion. Repeat the lowest key.'
      );
    }
    case 'transpose': {
      const original = a === 'C' ? 'F3' : 'C4';
      const old = context(original);
      return lesson(
        v,
        example(
          'In C',
          C.change(1, 5, 6, 4),
          'Transposing moves every note by the same interval. The pattern I, V, vi, IV keeps its shape and chord qualities.'
        ),
        example(
          'In D',
          context('D4').change(1, 5, 6, 4),
          'Change the tonic, then rebuild each chord on the same degree of the new scale.'
        ),
        'Move ' +
          old.symbol(1) +
          ' → ' +
          old.symbol(5) +
          ' into ' +
          a +
          ' major. Which chord follows ' +
          a +
          '?',
        [symbol(5), symbol(6), symbol(4)],
        'The second chord was V. The fifth degree of ' + a + ' major is ' + fifth + '.',
        'Move ' +
          [1, 5, 6, 4].map(old.symbol).join(' → ') +
          ' to ' +
          a +
          ' major starting from ' +
          k +
          '.',
        change(1, 5, 6, 4),
        'Keep I, V, vi, IV. ' + guide
      );
    }
    case 'seventh':
      return lesson(
        v,
        example(
          'Major seventh',
          [block(chord('C4', 'maj7'))],
          'Stack one more third above a major triad. A major seventh sits one half step below the next root. Lower it one key for a dominant seventh.'
        ),
        example(
          'Minor seventh',
          [block(chord('C4', 'm7'))],
          'A minor seventh chord combines a minor triad and a minor seventh. Compared with a major seventh chord, lower both the third and the seventh.'
        ),
        'Which note completes ' + a + 'maj7 above ' + tonic.join(', ') + '?',
        [major[3]!, minor[3]!, up(k, '8P')],
        major[3] +
          ' sits one key below the upper ' +
          a +
          '. A minor seventh is two keys below.',
        'Play ' + a + 'maj7, then ' + a + 'm7. Keep ' + k + ' at the bottom.',
        two(major, minor),
        'Repeat the root and fifth. Lower the third and seventh by a half step.'
      );
    case 'dominant':
      return lesson(
        v,
        example(
          'Dominant seventh',
          [block(chord('G3', '7'), 'G7')],
          'A plain 7 after the root means a major triad with a minor seventh. The third and seventh are six half steps apart, a tritone.'
        ),
        example(
          'Resolution',
          two(['B3', 'F4'], ['C4', 'E4']),
          'In G7, B rises to C and F falls to E. Listen to those two notes resolve into the tonic chord.'
        ),
        'Which chord is the dominant seventh in ' + a + ' major?',
        [pc(fifth) + '7', a + 'maj7', symbol(4) + '7'],
        'Build a major triad on degree 5 and add the note a whole step below its upper root.',
        'Resolve the third and seventh of ' +
          pc(fifth) +
          '7 to the root and third of ' +
          a +
          ' major. The first bass is ' +
          up(degree(7), '-8P') +
          '.',
        two([up(degree(7), '-8P'), degree(4)], [k, degree(3)]),
        'The lower note rises a half step to ' + k + '. The upper note falls a half step.'
      );
    case 'suspend':
      return lesson(
        v,
        example(
          'Suspended fourth',
          two(chord('C4', 'sus4'), chord('C4')),
          'In sus4, the fourth replaces the third. Let the fourth fall to the third to hear the tension relax.'
        ),
        example(
          'Added ninth',
          [block(chord('C4', 'add9'), 'Cadd9')],
          'Add9 keeps the third and adds the second an octave higher. No seventh is required. Use both hands for the wide span.'
        ),
        'Which note replaces the third in ' + a + 'sus4?',
        [degree(4), degree(2), degree(5)],
        'Use scale degrees 1, 4, 5. Only the middle note moves when you resolve to major.',
        'Play ' + a + 'sus4, then ' + a + ' major from ' + k + '.',
        two(chord(k, 'sus4'), tonic),
        'Start with a perfect fourth and fifth above the root. Drop the fourth one half step.'
      );
    case 'shell': {
      const ninth = up(k, '9M');
      return lesson(
        v,
        example(
          'Full ninth',
          [block(chord('C4', '9'), 'C9')],
          'A dominant ninth adds a ninth above a dominant seventh. The third and seventh tell you much of its quality.'
        ),
        example(
          'Without the fifth',
          [block(['C4', 'E4', 'Bb4', 'D5'], 'C9')],
          'Keep root, third and seventh as a shell. Add the ninth for colour. The fifth is often the easiest note to leave out.'
        ),
        'Which degree can you drop from ' + a + '9 to keep the shell and ninth?',
        ['Fifth', 'Third', 'Seventh'],
        'The shell uses ' +
          [k, seventh[1], seventh[3]].join(', ') +
          '. Keep the added ninth above it.',
        'Play ' +
          a +
          '9 without the fifth. Start at ' +
          k +
          ' and put the ninth in the upper octave.',
        [block([k, seventh[1]!, seventh[3]!, ninth])],
        'Use both hands. The ninth is one whole step above the octave.'
      );
    }
    case 'open':
      return lesson(
        v,
        example(
          'Close',
          [block(chord('C4'))],
          'Voicing is the way you distribute chord tones. In close position no other chord tone fits between adjacent notes.'
        ),
        example(
          'Open',
          [block(['C4', 'G4', 'E5'])],
          'Move the third up one octave. The larger gap opens the sound while the root stays in the bass.'
        ),
        'Move the middle note of ' +
          tonic.join(', ') +
          ' up one octave. What becomes the top note?',
        [up(degree(3), '8P'), degree(5), up(k, '8P')],
        'The third keeps its letter but goes up an octave. The fifth stays where it was.',
        'Play ' +
          a +
          ' major from ' +
          k +
          ' in close position, then raise just its third an octave.',
        two(tonic, [k, degree(5), up(degree(3), '8P')]),
        'Put the root and fifth in your left hand for the second chord. Reach the high third with your right.'
      );
    case 'turn': {
      const pair = (r: string, q: string, flip = false) => {
        const c = chord(r, q);
        return flip ? [up(c[3]!, '-8P'), c[1]!] : [c[1]!, c[3]!];
      };
      const guides = (root: string): Cell[] => {
        const c = context(root);
        return [
          block(pair(c.degree(2), 'm7'), 'ii7'),
          block(pair(c.degree(5), '7', true), 'V7'),
          block(pair(root, 'maj7'), 'Imaj7'),
        ];
      };
      return lesson(
        v,
        example(
          'Full chords',
          [
            block(chord('D4', 'm7'), 'Dm7'),
            block(chord('G4', '7'), 'G7'),
            block(chord('C4', 'maj7'), 'Cmaj7'),
          ],
          'ii7 prepares V7, which resolves to Imaj7. This short progression is a common jazz turnaround.'
        ),
        example(
          'Guide tones',
          guides('C4'),
          'Play just the thirds and sevenths. Hold one pitch in common at each change and let the other descend a half step.'
        ),
        'Which chord starts ii7–V7–Imaj7 in ' + a + ' major?',
        [symbol(2) + '7', symbol(5) + '7', a + 'maj7'],
        'Start a minor seventh chord on ' +
          degree(2) +
          '. Its third and seventh lead smoothly to the dominant.',
        'Play the guide tones of ii7, V7 and Imaj7 in ' +
          a +
          '. Start on ' +
          degree(4) +
          ' and ' +
          up(k, '8P') +
          '.',
        guides(k),
        'Repeat both notes at each change. Move the top down one half step, then the bottom down one half step.'
      );
    }
    case 'motif': {
      const subject = [k, degree(2), degree(3)];
      return lesson(
        v,
        example(
          'Opening idea',
          line(['E5', 'D#5', 'E5'], ['1', '2', '3']),
          'A motif is a small recognisable idea. The opening of Für Elise moves down a half step and back up. Listen to its shape.'
        ),
        example(
          'Sequence',
          line(['C4', 'D4', 'E4', 'D4', 'E4', 'F4']),
          'Repeat a motif from a new scale degree to make a sequence. In a diatonic sequence the step sizes can adjust to stay in the key.'
        ),
        'Move degrees 1, 2, 3 up one scale step. What is the new pattern?',
        ['2, 3, 4', '3, 2, 1', '1, 3, 5'],
        'Add one scale step to each note. Keep the direction and the rhythm.',
        'In ' +
          a +
          ' major play ' +
          subject.join(', ') +
          ', then repeat the motif one scale step higher.',
        line([...subject, degree(2), degree(3), degree(4)]),
        'Start the second group on ' + degree(2) + '. Keep all six notes inside the key.'
      );
    }
    case 'form': {
      const opening = [degree(3), degree(2), k];
      const contrast = [degree(4), degree(5), degree(4)];
      return lesson(
        v,
        example(
          'A then B',
          line(['E4', 'D4', 'C4', 'F4', 'G4', 'F4'], ['A', 'A', 'A', 'B', 'B', 'B']),
          'Use letters for sections of music. A introduces an idea, B brings contrast. These tiny phrases stand in for whole sections.'
        ),
        example(
          'A returns',
          line(
            ['E4', 'D4', 'C4', 'F4', 'G4', 'F4', 'E4', 'D4', 'C4'],
            ['A', 'A', 'A', 'B', 'B', 'B', 'A', 'A', 'A']
          ),
          'In ABA form the first idea returns after the contrast. Listen for that return in longer pieces too.'
        ),
        'A melody goes A, B, then the opening returns unchanged. Which form is that?',
        ['ABA', 'ABC', 'AAB'],
        'The last phrase earns the same letter as the first because it repeats the same idea.',
        'Build ABA. Use ' +
          opening.join(' ') +
          ' for A and ' +
          contrast.join(' ') +
          ' for B.',
        line([...opening, ...contrast, ...opening]),
        'Play each group of three once, then bring back the opening.'
      );
    }
    case 'passing':
      return lesson(
        v,
        example(
          'Chord tones',
          line(['C4', 'E4', 'G4']),
          'A melody can trace the notes of the chord underneath it. Start with stable notes on strong beats.'
        ),
        example(
          'Passing tone',
          [cell(['C3', 'E3', 'G3', 'C4'], 'I'), cell(['D4'], 'Pass'), cell(['E4'], '3')],
          'Hold the C chord in mind. D joins C to E by step. This passing tone gives motion between two chord tones.'
        ),
        'Over ' +
          a +
          ' major, which note connects ' +
          k +
          ' to ' +
          degree(3) +
          ' by scale step?',
        [degree(2), degree(5), degree(4)],
        'The second degree lies between the root and third. It connects two stable points.',
        'Play ' +
          a +
          ' major from ' +
          k +
          ' with its upper octave on top. Then play the next two scale notes above that octave.',
        [
          block([...tonic, up(k, '8P')]),
          ...line([up(degree(2), '8P'), up(degree(3), '8P')]),
        ],
        'Play the chord in the left hand. Start the right hand on the upper tonic and climb two scale steps.'
      );
    case 'mode': {
      const d = scale(k, 'dorian');
      const natural = scale(k, 'minor');
      return lesson(
        v,
        example(
          'Natural minor',
          line(scale('D4', 'minor')),
          'A mode is a scale with its own pattern around home. Compare two minor sounds from D. Natural minor has B flat.'
        ),
        example(
          'Dorian',
          line(scale('D4', 'dorian')),
          'Dorian has a minor third and a raised sixth compared with natural minor. In D Dorian, B natural creates that lift.'
        ),
        'Which degree of natural minor rises to make Dorian?',
        ['6', '3', '7'],
        'Raise ' +
          natural[5] +
          ' to ' +
          d[5] +
          '. Keep the minor third and minor seventh.',
        'Play ' + a + ' Dorian from ' + k + ' up one octave.',
        line([...d, up(k, '8P')]),
        'Use the major scale but lower 3 and 7 by a half step.'
      );
    }
    case 'borrow':
      return lesson(
        v,
        example(
          'Major IV',
          C.change(1, 4, 1),
          'A parallel key has the same tonic. Try borrowing one chord from parallel minor while the rest stays major.'
        ),
        example(
          'Minor iv',
          [block(C.build(1), 'I'), block(chord('F4', 'm'), 'iv'), block(C.build(1), 'I')],
          'Lower the middle of IV to turn it into iv. A becomes A flat before returning to G. This is modal mixture.'
        ),
        'Which chord can replace ' + symbol(4) + ' to borrow iv in ' + a + ' major?',
        [symbol(4) + 'm', symbol(5), symbol(2)],
        'Keep the root on ' +
          degree(4) +
          '. Lower its third by a half step to make a minor triad.',
        'In ' +
          a +
          ' major play IV, borrowed iv, then I. Start on ' +
          degree(4) +
          ' and finish with ' +
          k +
          ' at the bottom.',
        [block(build(4)), block(chord(degree(4), 'm')), block(tonic)],
        'Start in root position. Lower the middle note of IV. Resolve to a major triad on home.'
      );
    case 'secondary': {
      const target = degree(2);
      return lesson(
        v,
        example(
          'V → I',
          C.change(5, 1),
          'G major prepares C. A secondary dominant gives a different chord that same sense of arrival for a moment.'
        ),
        example(
          'V/V → V → I',
          [block(chord('D4', '7'), 'D7'), block(C.build(5), 'G'), block(C.build(1), 'C')],
          'Read V/V as “five of five”. D7 points to G because F sharp leads to G. The final G chord takes us back to C.'
        ),
        'In ' +
          a +
          ' major, V is ' +
          symbol(5) +
          '. Which dominant seventh points to that V?',
        [pc(target) + '7', pc(fifth) + '7', symbol(2) + '7'],
        'Go a perfect fifth above ' +
          fifth +
          ' to find ' +
          pc(target) +
          '. Use a major third and minor seventh to build its dominant seventh.',
        'In ' +
          a +
          ' major play V7/V, V, I. Use roots ' +
          [target, fifth, k].join(', ') +
          '.',
        [block(chord(target, '7')), block(build(5)), block(tonic)],
        'The first chord is a dominant seventh on degree 2. Raise its third outside the key, then return to two major triads.'
      );
    }
    default:
      throw new Error('Unknown harmony topic');
  }
}
