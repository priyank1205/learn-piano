import type { Id } from './course.ts';
import { cell, example, lesson, line, up, pc, type Cell } from './music.ts';

export function keys(id: Id, v: number) {
  const n = v % 3;
  const single = (note: string) => [cell([note], note, 1.6)];
  const middle = example(
    'Middle C',
    single('C4'),
    'Find a pair of black keys near the middle. The white key just to their left is middle C, also called C4.'
  );
  switch (id) {
    case 'middle':
      return lesson(
        v,
        middle,
        example(
          'Higher C',
          single('C5'),
          'Move right to the next pair of black keys. The same spot gives you another C. The number tells you which C.'
        ),
        [
          'Which group helps you find a C?',
          'Where does C sit next to a pair of black keys?',
          'Which C sounds higher?',
        ][n]!,
        [
          ['Two black keys', 'Three black keys', 'One black key'],
          ['Just left', 'Between them', 'Just right'],
          ['C5', 'C4', 'They sound the same'],
        ][n] as [string, string, string],
        'C is the white key just left of a pair. The farther right you go, the higher it sounds.',
        [
          'Play middle C, then the next C to the right.',
          'Play C5, then middle C.',
          'Play middle C, the next C up, then middle C again.',
        ][n]!,
        line(
          [
            ['C4', 'C5'],
            ['C5', 'C4'],
            ['C4', 'C5', 'C4'],
          ][n]!
        ),
        'Look just left of two black keys. C4 is middle C and C5 is one group of two farther right.'
      );
    case 'letters': {
      const letters = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'];
      const first = [3, 4, 5][n]!;
      const run = letters.slice(first, first + 3);
      return lesson(
        v,
        example(
          'Start at C',
          line(letters.slice(0, 5)),
          'White keys follow the letters A through G. Starting at C gives C, D, E, F, G.'
        ),
        example(
          'Past G',
          line(letters.slice(4)),
          'After G the names wrap to A, then B. The octave number changes at C.'
        ),
        'Which white key is just right of ' + letters[first + 1] + '?',
        [run[2]!, run[0]!, letters[first - 1]!],
        'Follow the white keys in order. This part goes ' + run.join(', ') + '.',
        'Start on ' +
          run[0] +
          '. Play three white keys in a row going right, including the starting key.',
        line(run),
        'Ignore the black keys for this turn. After G comes A.'
      );
    }
    case 'half':
    case 'whole': {
      const half = id === 'half';
      const start = (half ? ['B3', 'E4', 'G4'] : ['E4', 'B3', 'F4'])[n]!;
      const h = up(start, '1A');
      const w = up(start, '2M');
      const small = start === 'B3' ? 'C4' : start === 'E4' ? 'F4' : h;
      return lesson(
        v,
        example(
          'Half step',
          line(['C4', 'C#4']),
          'A half step, or semitone, takes you to the very next key of either colour. ♯ means one half step higher.'
        ),
        half
          ? example(
              'Two white keys',
              line(['E4', 'F4']),
              'There is no black key between E and F, or between B and C. Each pair is a half step apart.'
            )
          : example(
              'Whole step',
              line(['C4', 'D4']),
              'A whole step is two half steps. Count the black key on the way, even if you do not play it.'
            ),
        'From ' +
          start +
          ', which key is ' +
          (half ? 'a half' : 'a whole') +
          ' step higher?',
        [half ? small : w, half ? w : small, start],
        'One key up takes you to ' + small + '. Two keys up takes you to ' + w + '.',
        'Play ' +
          start +
          ', then move up ' +
          (half ? 'one half step.' : 'one whole step.'),
        line([start, half ? small : w]),
        half
          ? 'Find the very next key, black or white.'
          : 'Skip exactly one key, counting both colours.'
      );
    }
    case 'names': {
      const from = ['D4', 'A4', 'G4'][n]!;
      const sharp = up(from, '1A');
      const flat = up(from, '2m');
      return lesson(
        v,
        example(
          'Raise C',
          line(['C4', 'C#4']),
          'A sharp raises a note one half step. C sharp is the black key immediately above C.'
        ),
        example(
          'Lower D',
          line(['D4', 'Db4']),
          'A flat lowers a note one half step. D flat and C sharp are two spellings for the same piano key.'
        ),
        'Which note shares a key with ' + sharp + '?',
        [flat, from, up(from, '2M')],
        'Start on ' +
          up(from, '2M') +
          ' and go down one half step. You land on ' +
          flat +
          ', the same sound as ' +
          sharp +
          '.',
        'Play ' + from + ', then ' + flat + ', then ' + up(from, '2M') + '.',
        line([from, flat, up(from, '2M')]),
        'Use the black key between the two white keys.'
      );
    }
    case 'octave': {
      const from = ['D4', 'F4', 'G4'][n]!;
      const end = up(from, '8P');
      return lesson(
        v,
        example(
          'One at a time',
          line(['C4', 'C5']),
          'From one C to the next is an octave. Count eight white keys including both Cs, or twelve half steps.'
        ),
        example(
          'Together',
          [cell(['C4', 'C5'], 'Octave', 2)],
          'Both notes have the same letter. Play them together for a fuller melody. You can use a finger from each hand.'
        ),
        'Which note sits an octave above ' + from + '?',
        [end, up(from, '5P'), up(from, '4P')],
        'Keep the letter ' +
          pc(from) +
          ' and move to the next matching key on the right.',
        'Play ' + from + ' and its upper octave together.',
        [cell([from, end])],
        'Find the same letter in the next group. Use both hands if that’s easier.'
      );
    }
    default:
      throw new Error('Unknown keyboard topic');
  }
}

type Rhythm = {
  a: [string, string, string];
  b: [string, string, string];
  q: string;
  choices: [string, string, string];
  why: string;
  patterns: [string, string, string];
  tip: string;
};
// One character per grid division. A dash prolongs a note, a dot is silence.
const patterns: Record<string, Rhythm> = {
  pulse: {
    a: [
      'A bar of four',
      'xxxx',
      'The low sound marks a steady beat. Four beats form one bar in 4/4. Count 1, 2, 3, 4.',
    ],
    b: [
      'Two bars',
      'xxxxxxxx',
      'The count starts again at each bar line. Keep the space between beats the same.',
    ],
    q: 'How many beats are in two bars of 4/4?',
    choices: ['8', '4', '6'],
    why: 'Each bar holds four beats. Two bars give 4 + 4.',
    patterns: ['xxxx', 'xxxxxxxx', 'xxxx'],
    tip: 'Put one note on every number.',
  },
  length: {
    a: [
      'Quarter notes',
      'xxxx',
      'In 4/4 a quarter note lasts one beat. Four fill the bar.',
    ],
    b: [
      'Half notes',
      'x-x-',
      'A half note lasts two beats. Hold through the second count. One whole note lasts all four beats.',
    ],
    q: 'How many half notes fill one bar of 4/4?',
    choices: ['2', '4', '1'],
    why: 'Two half notes last two beats each, making four beats in total.',
    patterns: ['x-x-', 'x-xx', 'xxx-'],
    tip: 'Tap only the starts. A half note fills the next count too.',
  },
  space: {
    a: [
      'Hold',
      'x-xx',
      'A held sound continues. Count through the second beat without playing again.',
    ],
    b: [
      'Rest',
      'x.xx',
      'A rest has a length too. The piano falls silent on beat 2 while the low pulse continues.',
    ],
    q: 'What happens to the beat during a rest?',
    choices: ['It continues', 'It starts over', 'It pauses'],
    why: 'The rest takes up time. Keep counting so you come back in on the right beat.',
    patterns: ['xx.x', 'x..x', '.xxx'],
    tip: 'Leave each rest empty. Listen for the low pulse underneath.',
  },
  divide: {
    a: [
      'Quarters',
      'x-x-x-x-',
      'Say “one and two and three and four and”. Each numbered beat has an “and” halfway to the next beat.',
    ],
    b: [
      'Eighth notes',
      'xxxxxxxx',
      'Two eighth notes take the same time as one quarter note. Each takes half a beat in 4/4.',
    ],
    q: 'Two eighth notes and a quarter note take how many beats in 4/4?',
    choices: ['2', '3', '1'],
    why: 'Two halves make one beat. Add a quarter note for one more beat.',
    patterns: ['xxx-x-x-', 'x-xxx-x-', 'x-x-xxx-'],
    tip: 'Split just one beat into two. Leave the other “ands” empty.',
  },
  sync: {
    a: [
      'On the beat',
      'x-x-x-x-',
      'The low pulse marks each number. First, let each higher note start right on that pulse.',
    ],
    b: [
      'Syncopated',
      'xx--x-x-',
      'Move the second attack to the “and” of 1 and hold across beat 2. That shift in emphasis is syncopation.',
    ],
    q: 'A note starts on the “and” of 2 and holds through 3. When do you play it?',
    choices: ['Between 2 and 3', 'On 3', 'On 2 and 3'],
    why: 'Start halfway between the numbered beats. The note keeps sounding across 3 without a new attack.',
    patterns: ['x-xx--x-', 'xx--x-x-', 'x-x-xx--'],
    tip: 'Move the chosen attack half a beat earlier. Keep the total bar length unchanged.',
  },
  compound: {
    a: [
      '3/4',
      'x-x-x-',
      'In 3/4, six eighth-note slots fit into three groups of two. Feel three quarter-note beats.',
    ],
    b: [
      '6/8',
      'x--x--',
      'In 6/8 the same six slots usually form two groups of three. Each big beat lasts a dotted quarter, three eighth notes.',
    ],
    q: 'In a typical 6/8 bar, where does the second big beat start?',
    choices: ['Slot 4', 'Slot 3', 'Slot 5'],
    why: 'Count 1 2 3, 4 5 6. The second group starts at 4.',
    patterns: ['x--x--', 'xxxx--', 'x--xxx'],
    tip: 'Group slots 1 to 3 together and slots 4 to 6 together.',
  },
};
export function rhythmCells(pattern: string, group: number) {
  const cells: Cell[] = [];
  for (let i = 0; i < pattern.length; i++) {
    const label =
      i % group === 0 ? String((Math.floor(i / group) % 4) + 1) : group === 2 ? '&' : '·';
    const c = cell(pattern[i] === 'x' ? ['C4'] : [], label, 1 / group);
    let end = i + 1;
    while (pattern[end] === '-') end++;
    c.sustain = (end - i) / group;
    cells.push(c);
  }
  return cells;
}
export const beatTopics = Object.keys(patterns);
export function rhythm(id: Id, v: number) {
  const r = patterns[id]!;
  const group = id === 'compound' ? 3 : ['divide', 'sync'].includes(id) ? 2 : 1;
  const show = ([title, pattern, detail]: Rhythm['a']) =>
    example(
      title,
      rhythmCells(pattern, id === 'compound' && title === '3/4' ? 2 : group),
      detail
    );
  const n = v % 3;
  const pattern = r.patterns[n]!;
  const instructions: Record<string, string> = {
    pulse:
      'Place a note on every beat of ' +
      (pattern.length === 8 ? 'two bars.' : 'one bar.'),
    length: [
      'Make two half notes.',
      'Start with a half note, then two quarters.',
      'Start with two quarters, then a half note.',
    ][n]!,
    space:
      ['Rest on beat 3.', 'Rest on beats 2 and 3.', 'Rest on beat 1.'][n] +
      ' Play every other beat.',
    divide: 'Use quarter notes, but split beat ' + (n + 1) + ' into two eighths.',
    sync:
      'Start with four quarters. Move the attack on beat ' +
      [3, 2, 4][n] +
      ' to the “and” just before it.',
    compound: [
      'Mark the start of each big beat in 6/8.',
      'Split the first big beat into three. Keep the second as one note.',
      'Keep the first big beat as one note. Split the second into three.',
    ][n]!,
  };
  return lesson(
    v,
    show(r.a),
    show(r.b),
    r.q,
    r.choices,
    r.why,
    instructions[id]!,
    rhythmCells(pattern, group),
    r.tip,
    [...pattern]
  );
}
