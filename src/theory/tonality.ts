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
  type Lesson,
} from './music.ts';
import type { Id } from './course.ts';

const major = (root: string) => [...scale(root), up(root, '8P')];
export function tonality(id: Id, v: number): Lesson {
  const k = ['G4', 'D4', 'F4', 'A3', 'Bb3', 'E4'][v % 6]!;
  const a = pc(k);
  const s = major(k);
  const info = Key.majorKey(a);
  const minor = ['A3', 'E4', 'D4', 'G4', 'B3', 'C4'][v % 6]!;
  const m = scale(minor, 'minor');
  const h = scale(minor, 'harmonic minor');
  const rise = scale(minor, 'melodic minor');
  const high = up(minor, '8P');
  const tonic = pc(minor);
  const notes = (root: string, type: string) =>
    line([...scale(root, type), up(root, '8P')]);
  const reference = example(
    'C major',
    line(major('C4')),
    'A scale is a path of notes. The first note feels like home. C major uses only white keys, from C up to the next C.'
  );
  const natural = example(
    'Natural minor',
    notes('A3', 'minor'),
    'A natural minor uses the white keys from A to A. Notice how far the seventh note, G, sits below home.'
  );
  const spelling = example(
    'Half steps',
    line(['E4', 'F4', 'B4', 'C5'], ['3', '4', '7', '8']),
    'Every major scale goes whole, whole, half, whole, whole, whole, half. The close pairs are 3 to 4 and 7 to 8.'
  );
  switch (id) {
    case 'major':
      return lesson(
        v,
        reference,
        spelling,
        'Which note belongs just below the top ' + s[7] + ' in ' + a + ' major?',
        [s[6]!, up(s[7]!, '-2M'), s[5]!],
        'The final step is a half step. From ' +
          s[6] +
          ' move to the very next key, ' +
          s[7] +
          '.',
        'Play one octave of ' + a + ' major, starting on ' + k + '.',
        line(s),
        'Count whole, whole, half, whole, whole, whole, half. Keep one letter per step.'
      );
    case 'degrees':
      return lesson(
        v,
        example(
          'Step numbers',
          line(['C4', 'D4', 'E4', 'F4', 'G4']),
          'Number each note in a scale from 1. These numbers are scale degrees. The first is the tonic, your home note.'
        ),
        example(
          'Same pattern',
          line(['F4', 'G4', 'A4', 'Bb4', 'C5']),
          'Move home to F and the letters change. The third degree is now A. The fifth is C.'
        ),
        'Which is degree 5 of ' + a + ' major?',
        [pc(s[4]!), pc(s[3]!), pc(s[5]!)],
        'Count the tonic as 1. The first five notes are ' +
          s.slice(0, 5).map(pc).join(', ') +
          '.',
        'From ' + k + ' in ' + a + ' major, play degrees 1, 3, 5, 3, 1.',
        line([k, s[2]!, s[4]!, s[2]!, k]),
        'Skip every other scale note on the way up. Retrace the same steps on the way down.'
      );
    case 'fifths': {
      const from = up(k, '-5P');
      const changes = info.scale.filter((n) => !Key.majorKey(pc(from)).scale.includes(n));
      return lesson(
        v,
        example(
          'C → G',
          [cell(chord('C4'), 'C'), cell(chord('G4'), 'G')],
          'Count five letters up from C, including C. G major keeps six of C major’s notes and raises F to F sharp.'
        ),
        example(
          'G → D',
          [cell(chord('G3'), 'G'), cell(chord('D4'), 'D')],
          'Another perfect fifth adds C sharp. These key signatures follow a circle. Going backwards adds a flat or removes a sharp.'
        ),
        'Go clockwise one fifth from ' + pc(from) + ' major. Where do you land?',
        [a, pc(from), pc(s[1]!)],
        a +
          ' is five letter names from ' +
          pc(from) +
          '. The new key uses ' +
          changes.join(', ') +
          ' where the old key used a different accidental.',
        'Play ' + from + ', then a perfect fifth up, then another fifth up.',
        line([from, k, up(k, '5P')]),
        'Count seven half steps per perfect fifth. Follow adjacent names clockwise on the circle.'
      );
    }
    case 'relative': {
      const parent = Key.minorKey(tonic).relativeMajor;
      return lesson(
        v,
        reference,
        example(
          'A minor',
          notes('A3', 'minor'),
          'Relative keys share their notes and key signature. Start on degree 6 of a major scale and treat it as home to get its relative natural minor.'
        ),
        'The ' +
          parent +
          ' major scale is ' +
          Key.majorKey(parent).scale.join(' ') +
          '. Which is its relative minor?',
        [tonic + ' minor', parent + ' minor', pc(m[4]!) + ' minor'],
        tonic +
          ' is degree 6 of ' +
          parent +
          ' major. The notes stay the same while home changes.',
        'Play the relative natural minor of ' +
          parent +
          ' major from ' +
          minor +
          ' up one octave.',
        notes(minor, 'minor'),
        'Keep the same key signature. Start and finish on ' + tonic + '.'
      );
    }
    case 'harmonic':
      return lesson(
        v,
        natural,
        example(
          'Harmonic minor',
          notes('A3', 'harmonic minor'),
          'Raise degree 7 by one half step. The new leading note is just below home. Hear G sharp move to A.'
        ),
        'In ' +
          tonic +
          ' natural minor, 7 is ' +
          pc(m[6]!) +
          '. Which note leads to home in harmonic minor?',
        [pc(h[6]!), pc(m[6]!), pc(m[5]!)],
        'Raise ' +
          pc(m[6]!) +
          ' to ' +
          pc(h[6]!) +
          ' so it sits a half step below ' +
          tonic +
          '.',
        'Play degrees 5, 6, 7, 8 of ' + tonic + ' harmonic minor from ' + h[4] + '.',
        line([...h.slice(4), high]),
        'Keep degree 6 from natural minor, then jump three half steps to the raised 7.'
      );
    case 'melodic':
      return lesson(
        v,
        example(
          'Going up',
          notes('A3', 'melodic minor'),
          'In a common classical form, raise 6 and 7 on the way up. That smooths out the large gap in harmonic minor.'
        ),
        example(
          'Coming down',
          line(['A4', 'G4', 'F4', 'E4', 'D4', 'C4', 'B3', 'A3']),
          'On the way down, return to natural minor. Jazz players often use the ascending form in both directions.'
        ),
        'Which degrees change from natural minor when going up in classical melodic minor?',
        ['6 and 7', 'Only 7', '3 and 5'],
        'In ' +
          tonic +
          ' minor, go up through ' +
          rise.slice(5).join(', ') +
          ' and return through ' +
          [m[6], m[5]].join(', ') +
          '.',
        'In ' +
          tonic +
          ' melodic minor, go from ' +
          rise[4] +
          ' up to ' +
          high +
          ' and back down to ' +
          m[4] +
          '.',
        line([...rise.slice(4), high, ...m.slice(4).reverse()]),
        'Raise 6 and 7 going up. Lower both again as you descend.'
      );
    default:
      throw new Error('Unknown scale topic');
  }
}

export const circle = ['C', 'G', 'D', 'A', 'E', 'B', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F'];
export function chords(id: Id, v: number): Lesson {
  const k = ['C4', 'F4', 'G4', 'D4', 'A3', 'E4', 'Bb3', 'Eb4'][v % 8]!;
  const a = pc(k);
  const major = chord(k);
  const minor = chord(k, 'm');
  const [root, third, fifth] = major as [string, string, string];
  const note = (i: string) => up(k, i);
  const stack = (notes: string[]) => [cell(notes, 'Together', 1.8)];
  const triad = example(
    'C major',
    stack(chord('C4')),
    'A triad is a three-note chord. A major triad stacks a major third and a minor third. The bottom note in this position is the root.'
  );
  const darker = example(
    'C minor',
    stack(chord('C4', 'm')),
    'Lower only the middle note by one half step. The lower gap is now a minor third. Keep the same root and fifth.'
  );
  const wide = example(
    'Major third',
    line(['C4', 'E4']),
    'From C through D to E is a third. Its exact size is four half steps. That makes it a major third.'
  );
  switch (id) {
    case 'interval':
      return lesson(
        v,
        example(
          'A second',
          line(['C4', 'D4']),
          'An interval measures the distance between notes. Count letter names including both ends. C to D is a second.'
        ),
        example(
          'A fifth',
          line(['C4', 'G4']),
          'C, D, E, F, G makes a fifth. A perfect fifth spans seven half steps. You can play an interval together or in sequence.'
        ),
        'What is the interval number from ' + k + ' up to ' + note('4P') + '?',
        ['Fourth', 'Third', 'Fifth'],
        'Count both ends. The letters are ' +
          scale(k).slice(0, 4).map(pc).join(', ') +
          '.',
        'Play ' + k + ' and then a perfect fifth above it.',
        line([root, fifth]),
        'Climb seven half steps. Count the first key as zero.'
      );
    case 'third':
      return lesson(
        v,
        wide,
        example(
          'Minor third',
          line(['C4', 'Eb4']),
          'C to E flat still spans three letters. It is one half step narrower, so a minor third spans three half steps.'
        ),
        'Which note is a minor third above ' + k + '?',
        [minor[1]!, third, fifth],
        'Count three half steps above ' +
          k +
          ' to reach ' +
          minor[1] +
          '. The major third is one key farther right.',
        'From ' +
          k +
          ', play a minor third up. Return to ' +
          k +
          ' and play a major third up.',
        line([root, minor[1]!, root, third]),
        'Use the same starting key twice. Raise only the last note by a half step compared with the second.'
      );
    case 'triad':
      return lesson(
        v,
        example(
          'One by one',
          line(chord('C4'), ['1', '3', '5']),
          'Take degrees 1, 3 and 5 of a major scale. Playing the chord tones one after another makes an arpeggio.'
        ),
        triad,
        'Which note completes the ' + a + ' major triad ' + root + ', ' + third + ', …?',
        [fifth, note('4P'), note('6M')],
        'Scale degrees 1, 3, 5 give ' +
          major.join(', ') +
          '. Count three half steps above ' +
          third +
          '.',
        'Build a ' + a + ' major triad with ' + root + ' at the bottom.',
        stack(major),
        'Use four half steps, then three. Put all three notes within one octave.'
      );
    case 'minor':
      return lesson(
        v,
        triad,
        darker,
        'Which note in ' +
          major.join(', ') +
          ' moves to turn ' +
          a +
          ' major into minor?',
        [third, root, fifth],
        'Lower the third from ' +
          third +
          ' to ' +
          minor[1] +
          '. The other two notes stay put.',
        'Build ' + a + ' minor starting on ' + root + '.',
        stack(minor),
        'Stack a minor third, then a major third. Think three half steps, then four.'
      );
    case 'outer': {
      const dim = v % 2 === 0;
      const target = chord(k, dim ? 'dim' : 'aug');
      return lesson(
        v,
        example(
          'Diminished',
          stack(chord('C4', 'dim')),
          'Stack two minor thirds. The fifth of a minor triad moves down a half step. The outer notes span six half steps.'
        ),
        example(
          'Augmented',
          stack(chord('C4', 'aug')),
          'Stack two major thirds. Raise the fifth of a major triad a half step for a span of eight half steps.'
        ),
        'Which triad stacks two ' + (dim ? 'minor' : 'major') + ' thirds?',
        [dim ? 'Diminished' : 'Augmented', 'Major', dim ? 'Augmented' : 'Diminished'],
        'The outer notes are ' + (dim ? 'six' : 'eight') + ' half steps apart.',
        'Build a' + (dim ? ' diminished' : 'n augmented') + ' triad from ' + k + '.',
        stack(target),
        dim ? 'Use two gaps of three half steps.' : 'Use two gaps of four half steps.'
      );
    }
    case 'invert': {
      const inv = 1 + (v % 2);
      const bass = major[inv]!;
      return lesson(
        v,
        example(
          'C/E',
          stack(chord('C4', 'M', 1)),
          'An inversion keeps the same chord tones with a new lowest note. C/E means C major with E at the bottom. This puts the third in the bass.'
        ),
        example(
          'C/G',
          stack(chord('C4', 'M', 2)),
          'Move the lowest note up an octave again. The fifth is now the bass. This is second inversion.'
        ),
        'Which bass note does ' + a + '/' + pc(bass) + ' ask for?',
        [pc(bass), a, pc(major[3 - inv]!)],
        'Read the letter after the slash. It is the ' +
          (inv === 1 ? 'third' : 'fifth') +
          ' of ' +
          a +
          ' major.',
        'Build ' + a + '/' + pc(bass) + ' in close position, starting at ' + bass + '.',
        stack(chord(k, 'M', inv)),
        'Use ' +
          major.map(pc).join(', ') +
          '. Stack the nearest chord tones above the requested bass.'
      );
    }
    default:
      throw new Error('Unknown chord topic');
  }
}
