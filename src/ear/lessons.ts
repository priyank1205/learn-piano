import { nextFrom, relevant, type Entry } from '../curriculum/entry.ts';
import type { SessionRow } from '../store/types.ts';
import { daysBetween } from '../store/weeks.ts';

export const chapters = [
  'Find the sound',
  'Remember a tune',
  'Hear inside chords',
  'Pull music apart',
  'Play whole songs',
  'Play unfamiliar music',
];
function lesson<T extends string>(
  id: T,
  title: string,
  cue: string,
  tip: string,
  options: { bpm?: number; listens?: number; goal?: number } = {}
) {
  return {
    id,
    title,
    cue,
    tip,
    bpm: options.bpm,
    limit: options.listens ?? 2,
    goal: options.goal ?? 3,
  };
}
export const lessons = [
  lesson(
    'direction',
    'Higher or lower?',
    'The purple key plays first. Hum the second note, then find it on the piano.',
    'Higher sounds are to the right. Lower sounds are to the left. Move one white key from the starting note.'
  ),
  lesson(
    'skip',
    'Step or skip?',
    'Play just the second note. Listen for a small step or a wider jump.',
    'A step moves to the next white key. A skip leaves one white key in between. Sing the gap slowly.'
  ),
  lesson(
    'echo',
    'Copy three notes',
    'Sing the whole shape once, then play all three notes in order.',
    'Hold the first sound in your head. Does the next sound climb, fall or stay still?'
  ),
  lesson(
    'pulse',
    'Copy a rhythm',
    'Tap the rhythm on middle C. Count four steady beats even in the gaps.',
    'Tap your knee on the beat. Fit short pairs between taps, then move the rhythm to one key.',
    { bpm: 64, listens: 3 }
  ),
  lesson(
    'distance',
    'Hear a leap',
    'Play the second note. Try singing the distance before you move.',
    'Compare the leap with the sound of a scale. An octave feels like the first note returning higher.'
  ),
  lesson(
    'home',
    'Find home',
    'The chords settle on home. Play the single note that follows.',
    'Hum the home note through the chords. Sing up the scale from home to the last sound.'
  ),
  lesson(
    'pentatonic',
    'Catch a five-note tune',
    'Listen for where the line turns. Sing it in two little groups, then play it.',
    'Only scale steps 1, 2, 3, 5 and 6 appear. In C these are C, D, E, G and A.'
  ),
  lesson(
    'interval',
    'Leaps both ways',
    'Find the second note. It could be any key within one octave.',
    'Decide up or down first. Picture the size of the gap, including the black keys.'
  ),
  lesson(
    'pair',
    'Separate two sounds',
    'Two notes sound together. Keep the lower one in mind and play just the higher one.',
    'Hum the brighter, upper voice. Imagine lifting it away from the lower note.'
  ),
  lesson(
    'line',
    'Hold a longer melody',
    'Hear home, then copy the tune after the pause. Follow its high point and its return.',
    'Sing the first three notes as a word. Join the rest into a second word.'
  ),
  lesson(
    'third',
    'Major or minor?',
    'Listen to a three-note chord. Play only its middle note.',
    'The bottom and top stay in place. The middle of a minor chord is one key lower than in major.'
  ),
  lesson(
    'triad',
    'Rebuild a triad',
    'Copy all three notes together. Listen for a change in the outer notes too.',
    'Start with the bottom note. A diminished chord narrows the fifth. An augmented chord widens it.'
  ),
  lesson(
    'inversion',
    'Find the lowest voice',
    'Copy the exact chord you hear. The root may be in the middle or at the top.',
    'An inversion moves the bottom note up an octave. Sing the bass first, then fill in the notes above.'
  ),
  lesson(
    'seventh',
    'Hear the seventh',
    'Find all four notes. Start with the triad and listen for the extra sound on top.',
    'Compare the top note with the octave above the root. Major sevenths land one key below it, minor sevenths two.'
  ),
  lesson(
    'melody',
    'Keep the rhythm',
    'Echo a two-bar tune with its rhythm. Sing it while tapping the pulse.',
    'Only start after the four clicks. If a note slips, land on the next beat.',
    { bpm: 68, listens: 3 }
  ),
  lesson(
    'bass',
    'Follow the bass',
    'Hear a full arrangement. Play only the lowest note of each bar.',
    'Hum a low, steady line under the tune. Feel one change every four beats.',
    { listens: 2 }
  ),
  lesson(
    'top',
    'Lift out the tune',
    'Pick out the high melody above the accompaniment and play it alone.',
    'Ignore the lower chord changes. Follow the voice you would sing.'
  ),
  lesson(
    'loop',
    'Find four chords',
    'Rebuild the four block chords under the tune, one per bar.',
    'Find the bass first. Use the home scale to build thirds above it. Here I means home, IV and V start on steps four and five.',
    { listens: 3 }
  ),
  lesson(
    'colour',
    'Hear a surprise chord',
    'Play the four chords. Listen for a note outside the key that pulls into the next chord.',
    'A secondary dominant makes another chord feel like home for a moment. Trace the changing note into its neighbour.',
    { listens: 3 }
  ),
  lesson(
    'move',
    'Move a melody',
    'Hear the original melody. Keep its shape and play it from a new starting note.',
    'Sing the steps as numbers starting at 1. Move 1 to the new home key and follow the same scale steps.'
  ),
  lesson(
    'duet',
    'Join two hands',
    'Copy the melody and the low note that starts each bar.',
    'Sing the tune first, then hum the bass. Join them at the start of each bar.',
    { listens: 3 }
  ),
  lesson(
    'ensemble',
    'Four bars together',
    'Keep the melody moving over a changing bass. Play both lines in time.',
    'Listen once for the melody and again for the bass. Use the third listen to hear where they line up.',
    { bpm: 72, listens: 3 }
  ),
  lesson(
    'snow',
    'Eight bars by ear',
    'Play the melody over a left-hand triad at the start of each bar.',
    'First Snow uses just two chords here. Notice where the bass comes back to home.',
    { listens: 3 }
  ),
  lesson(
    'song',
    'An entire song',
    'Learn Twinkle by ear with a moving left hand. Work in two-bar phrases before the full take.',
    'The opening returns at the end. Play root, fifth, third, fifth under each bar. The middle section repeats.',
    { listens: 5, goal: 1 }
  ),
  lesson(
    'transpose',
    'Three new keys',
    'Play the whole arrangement of Twinkle from memory in the new key.',
    'Recall the melody and bass as steps from home. Rebuild the same chords around the new home note. Hearing the answer makes this a practice take.',
    { listens: 0 }
  ),
  lesson(
    'minor',
    'The pull of minor',
    'Listen to the opening chords, then copy the tune after the pause.',
    'A minor third gives this scale its colour. Listen for the raised seventh just below home. Sing that last step back to home.',
    { listens: 3 }
  ),
  lesson(
    'inside',
    'Follow the middle voice',
    'Three voices move together. Play the middle line, two notes per bar.',
    'Hum the highest note once and let it go. The middle moves between the third and fifth of each chord.',
    { listens: 3 }
  ),
  lesson(
    'changes',
    'Hear seventh chords move',
    'Play four chords under the tune. Use the root, third and seventh of each chord.',
    'Find the bass first. Leave out the fifth so you can hear how each third and seventh leads into the next chord.',
    { listens: 4 }
  ),
  lesson(
    'offbeat',
    'Catch the offbeats',
    'Play the top line in time over four bars. Listen for notes that come between beats.',
    'Count “one and two and” aloud. Tap on the numbers and sing the notes that start on “and”.',
    { bpm: 76, listens: 3 }
  ),
  lesson(
    'arrange',
    'A new tune, both hands',
    'Copy four bars in time. Play root, third and seventh on each downbeat, with the tune above.',
    'Use one listen for the bass, one for the chords and two for the tune. Try an unfamiliar recording after this.',
    { bpm: 80, listens: 4 }
  ),
];
export type Lesson = (typeof lessons)[number];
export interface EarEvidence {
  id: Lesson['id'];
  seed: number;
  fingerprint: string;
  listens: number;
  accuracy: number;
  timing?: number;
  reactionMs?: number;
  bar?: number;
  focus?: 'pitch' | 'chord' | 'rhythm';
}

export function earPlan(rows: readonly SessionRow[], now: number, from: Entry = 0) {
  const history = rows
    .flatMap((r) => r.studies ?? [])
    .filter((a) => a.ear && a.ts <= now)
    .sort((a, b) => a.ts - b.ts);
  const progress = lessons.map((lesson, index) => {
    const attempts = history.filter((a) => a.ear!.id === lesson.id);
    const checks = attempts.filter((a) => a.mode !== 'guided');
    const passes = checks.filter((a) => a.result === 'pass');
    const heard = new Set(passes.map((a) => a.ear!.fingerprint));
    const count = heard.size;
    const done = count >= lesson.goal;
    const last = attempts.at(-1);
    const check = checks.at(-1);
    const days = new Set(passes.map((a) => new Date(a.ts).toDateString())).size;
    const delay =
      check?.result === 'retry'
        ? 1
        : [1, 3, 7, 14, 30][Math.max(0, Math.min(4, days - 1))]!;
    const due = done && check ? daysBetween(check.ts, now) - delay : -1;
    return { lesson, index, attempts, heard, count, done, last, check, due };
  });
  const open = progress.filter((p) => !p.done);
  const next =
    open
      .filter((p) => p.last && relevant(from, p.last.ts))
      .sort((a, b) => b.last!.ts - a.last!.ts)[0] ??
    nextFrom(progress, from, (p) => !p.done) ??
    progress.at(-1)!;
  const review = progress
    .filter((p) => p.due >= 0 && relevant(from, p.check?.ts))
    .sort((a, b) => b.due - a.due)[0];
  return { progress, next, review, finished: !open.length };
}
export type EarPlan = ReturnType<typeof earPlan>;
