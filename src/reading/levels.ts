import { nextFrom, relevant, type Entry } from '../curriculum/entry.ts';
import type { SessionRow } from '../store/types.ts';
import { daysBetween } from '../store/weeks.ts';

export const bands = ['Find the notes', 'Feel the pulse', 'Read in groups', 'Read ahead'];

function level<T extends string>(
  id: T,
  title: string,
  bars: number,
  bpm: number,
  cue: string,
  tip: string
) {
  return { id, title, bars, bpm, cue, tip };
}

export const levels = [
  level(
    'middle',
    'Meet middle C',
    2,
    0,
    'Middle C sits on the little line below the staff. Play the white key just left of two black keys near the middle.',
    'Read left to right. Each move from a line to a space, or a space to a line, takes you one white key up or down.'
  ),
  level(
    'steps',
    'Walk up and down',
    2,
    0,
    'The curl of the treble clef wraps around G. Find it on the second line from the bottom.',
    'Rest your right thumb on middle C and your little finger on G. Follow the shape with one finger per white key.'
  ),
  level(
    'skips',
    'Spot a skip',
    3,
    0,
    'Line to the next line? Skip one white key. Space to the next space works the same way.',
    'Look at the distance before naming the note. A step changes between line and space. A skip stays on the same kind.'
  ),
  level(
    'bass',
    'Find bass F',
    2,
    0,
    'The two dots of the bass clef frame F. Find the white key just before the three black keys below middle C.',
    'Use your left hand. From this F, G is one white key higher and E is one lower.'
  ),
  level(
    'low',
    'Read the lower staff',
    3,
    0,
    'Find C below middle C in the second space from the bottom. Read the next shape from there.',
    'Bass lines go G B D F A from the bottom. The spaces go A C E G. Use F and C as landmarks.'
  ),
  level(
    'switch',
    'Trade hands',
    4,
    0,
    'Read the top staff with your right hand and the bottom with your left. They share one timeline.',
    'A block hanging from a line means rest for the whole bar here. Check which hand takes the next bar.'
  ),
  level(
    'pulse',
    'One note per beat',
    2,
    52,
    'Each filled oval with a stem is a quarter note. Play one per click, counting 1 2 3 4.',
    'The vertical lines divide bars. In 4/4 each bar gets four quarter-note beats. Keep counting through a slip.'
  ),
  level(
    'hold',
    'Hold the sound',
    4,
    56,
    'An open oval with a stem lasts two beats. Without a stem it lasts four.',
    'Count out loud through the long notes. Only the start of each note gets a new press.'
  ),
  level(
    'rest',
    'Count the silence',
    4,
    60,
    'The zigzag is a quarter rest. Lift your finger and keep counting for one beat.',
    'Speak the beat number during the silence. Aim your eyes at the note just after it.'
  ),
  level(
    'waltz',
    'Three to a bar',
    4,
    66,
    'In 3/4 count 1 2 3. A dot adds half the note’s length, so a dotted half fills the bar.',
    'Feel the first beat a little more strongly. Keep beats two and three light and evenly spaced.'
  ),
  level(
    'pairs',
    'Split the beat',
    4,
    60,
    'Two notes joined by a beam share a beat. Count “one and two and” evenly.',
    'The number falls on the click. The “and” lands exactly halfway to the next click.'
  ),
  level(
    'alter',
    'Sharps and naturals',
    4,
    64,
    'A sharp ♯ raises a note by one piano key. A natural ♮ cancels it.',
    'An accidental applies to that note in that octave until the bar ends or a new sign replaces it.'
  ),
  level(
    'flat',
    'Follow a key signature',
    4,
    66,
    'A flat ♭ lowers a note by one piano key. In F major the flat by the clef makes every B a B♭.',
    'A sign beside the clef lasts across bars and octaves. Check for it again at the start of every line.'
  ),
  level(
    'keys',
    'Switch keys',
    4,
    72,
    'Scan the signs by the clef first. Locate those black keys before you start.',
    'Sharps appear in order F, C, G, D. Flats start B, E, A, D. Remember just the letters shown.'
  ),
  level(
    'ledger',
    'Reach beyond the staff',
    4,
    72,
    'Short lines extend the staff. Keep alternating lines and spaces beyond the five long lines.',
    'High C is the second short line above treble. Low C is the second short line below bass.'
  ),
  level(
    'stack',
    'Read a chord at a glance',
    4,
    60,
    'Notes stacked vertically sound together. Find the lowest note and read the shape above it.',
    'A stack on three consecutive lines or three consecutive spaces is a triad. Set the whole hand before playing.'
  ),
  level(
    'together',
    'Join both hands',
    4,
    56,
    'Line up the first notes vertically. Hold the bass while the melody moves.',
    'Look between the staves. Read one vertical slice at a time, watching for where the lower note changes.'
  ),
  level(
    'broken',
    'See a broken chord',
    6,
    68,
    'The bass outlines a chord one note at a time. Set that shape before you read the melody.',
    'Find the repeated pattern in the lower line. Let your eyes lead the upper one by a beat.'
  ),
  level(
    'dotted',
    'Long then short',
    6,
    72,
    'A dotted quarter lasts a beat and a half. The flagged eighth takes the last half beat.',
    'Count “one and two AND”. Hold the long note through two, then play the short note on AND.'
  ),
  level(
    'tie',
    'Play across the beat',
    6,
    76,
    'A curve joins two identical notes. Hold for both values with one press.',
    'Count across the tie. The other hand can still move while this note rings.'
  ),
  level(
    'compound',
    'Feel two groups of three',
    8,
    58,
    'In 6/8 each click here covers three eighths. Count “ONE two three FOUR five six”.',
    'Each group lasts a dotted quarter. Scan the first note of each group before filling in the inside notes.'
  ),
  level(
    'minor',
    'Read in minor',
    8,
    78,
    'Look for a raised seventh pulling into the home note. Its sign can cancel a flat or add a sharp.',
    'Trace each melody separately. Let the bass keep going as the upper line changes rhythm.'
  ),
  level(
    'runs',
    'Read a run as one shape',
    8,
    82,
    'A double beam joins sixteenths. Fit four into one beat, counting “one e and a”.',
    'Read the first and last notes of a run, then notice any change of direction inside it.'
  ),
  level(
    'concert',
    'First take',
    12,
    96,
    'Scan the key, pulse and ending. Keep your eyes a beat ahead and land on the next downbeat after a slip.',
    'Read through without stopping. Try a new score in a contrasting key next, then use the same routine with unfamiliar printed music.'
  ),
];

export type Level = (typeof levels)[number];
export type ReadingEvidence = {
  id: Level['id'];
  seed: number;
  phrase: string;
  accuracy: number;
  pulse?: number;
  bar?: number;
  focus?: 'notes' | 'pulse' | 'holds';
};

export const goal = 3;
export function readingPlan(rows: readonly SessionRow[], now: number, from: Entry = 0) {
  const records = rows
    .flatMap((r) => r.studies ?? [])
    .filter((a) => a.reading && a.ts <= now)
    .sort((a, b) => a.ts - b.ts);
  const progress = levels.map((level, index) => {
    const attempts = records.filter((a) => a.reading!.id === level.id);
    const checks = attempts.filter((a) => a.mode !== 'guided');
    const passes = checks.filter((a) => a.result === 'pass');
    const count = new Set(passes.map((a) => a.reading!.phrase)).size;
    const last = checks.at(-1);
    const done = count >= goal;
    const days = new Set(passes.map((a) => new Date(a.ts).toDateString())).size;
    const interval =
      last?.result === 'retry'
        ? 1
        : [1, 3, 7, 14, 30][Math.min(4, Math.max(0, days - 1))]!;
    const overdue = done && last ? daysBetween(last.ts, now) - interval : -1;
    return { level, index, count, done, last, overdue, attempts, checks };
  });
  // Resume an unfinished level the pianist actually chose. Revisiting
  // a completed level does not displace the next lesson.
  const pending = progress.filter((p) => !p.done);
  const next =
    pending
      .filter((p) => p.attempts.length && relevant(from, p.attempts.at(-1)?.ts))
      .sort((a, b) => b.attempts.at(-1)!.ts - a.attempts.at(-1)!.ts)[0] ??
    nextFrom(progress, from, (p) => !p.done);
  const due = progress
    .filter((p) => p.overdue >= 0 && relevant(from, p.last?.ts))
    .sort((a, b) => b.overdue - a.overdue)[0];
  return { progress, next: next ?? progress.at(-1)!, finished: !next, due };
}
