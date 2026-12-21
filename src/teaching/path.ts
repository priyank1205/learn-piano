import { contrast } from './lesson.ts';
import { build, defaults, fingerCue, turnCue } from '../technique/music.ts';
import { beatLabel, demonstration, line } from '../curriculum/patterns.ts';
import type { Lesson as PathLesson } from '../curriculum/syllabus.ts';
import type { Lesson } from './lesson.ts';

// A reason to listen and a concrete experiment to carry back to the study.
export const coaching: Record<string, [string, string]> = {
  'middle-c': [
    'The pairs of black keys are your map. C is always just to their left.',
    'Close your eyes after finding C. Can you play C, D and E without moving your hand sideways?',
  ],
  'four-beats': [
    'The space between taps is the beat. Keeping it equal lets other players join you.',
    'Say four numbers evenly. Take your hand away for one beat and come back on time.',
  ],
  treble: [
    'A note’s height tells you which way to move. Each line or space is one step in this pattern.',
    'Point to the first change on the staff and say “up”, “down” or “same” before playing.',
  ],
  direction: [
    'A second note makes more sense when the first is still in your ear.',
    'Keep humming the first sound and slide to the second. Which way did your voice go?',
  ],
  'first-phrase': [
    'A phrase is one musical thought. A clear ending makes it sound complete.',
    'Hum the line in one breath. Let your hand come away where you take the next breath.',
  ],
  'five-fingers': [
    'One key per finger lets you change direction without searching for the next note.',
    'Pause at the top. Can you come back down without shifting the whole hand?',
  ],
  bass: [
    'The two dots of the bass clef frame F. Use that one landmark to find nearby notes.',
    'Find F with your eyes. Count lines and spaces from there to your first note.',
  ],
  legato: [
    'The moment you release the first key decides whether two notes sound joined.',
    'Play the pair with a gap, then join it. Listen for one continuous sound with no lingering pair.',
  ],
  'echo-four': [
    'A repeated note is a new sound in the same place. Your voice can find it before your fingers do.',
    'Hum the phrase and tap once per sound. Keep the taps even where the pitch repeats.',
  ],
  landings: [
    'Two hands can make one clear attack when both are ready before the beat.',
    'Touch both keys silently. Play together and listen for a single start.',
  ],
  triads: [
    'Three alternate white keys make a stack of thirds. Moving the middle note changes the chord’s colour.',
    'Sound the outside pair first. Add the middle note and listen to what it changes.',
  ],
  'first-scale': [
    'The thumb takes over so a five-finger hand can play eight notes without a break.',
    'Start one note before the turn. Does the thumb arrive as quietly and evenly as its neighbours?',
  ],
  waltz: [
    'A waltz walks in threes. The bass gives each group a floor.',
    'Say “ONE two three”. Make the two chords lighter and keep the distance to the next bass steady.',
  ],
  'paired-clefs': [
    'Vertically aligned notes share a moment, even across two staves.',
    'Point to one vertical slice. Say the bottom note, then the top, and sound them together.',
  ],
  'hear-triads': [
    'Changing only the third can turn major into minor. The outside notes give you a reference.',
    'Sing the middle note across the change. Then check that line on its own.',
  ],
  'sharp-scales': [
    'A sharp belongs to a place in the scale. Planning it early keeps the beat steady.',
    'Find each black key silently, then practise the white key just before it and the note just after.',
  ],
  inversions: [
    'An inversion puts a new note underneath while keeping the chord’s pitch classes.',
    'Say the departing bass note. Listen for it at the top of the next inversion.',
  ],
  'arp-one': [
    'A broken chord needs a changing hand position. You can let each note go as you travel.',
    'Find the octave first. Play back towards the start, then aim for the octave again.',
  ],
  offbeat: [
    'Silent beats still take time. The “and” lands halfway between two numbers.',
    'Tap the numbers with one hand. Speak the notes against the taps before playing them.',
  ],
  broken: [
    'A change of hands can sound like a single flowing line.',
    'Play just the last left note and first right note. Can you hear the seam?',
  ],
  'flat-scales': [
    'Groups of black keys tell you where a position ends and a thumb can take over.',
    'Name the two keys either side of a turn. Travel between those positions without stopping.',
  ],
  parallel: [
    'The hands share a pulse even when their thumbs turn at different times.',
    'Play one hand and mime the other. Swap roles, then listen for one attack on each beat.',
  ],
  'bass-pattern': [
    'A repeated bass shape frees your attention for the tune above.',
    'Whisper “low, high, middle, high” as you play the left part. Hum above it.',
  ],
  'bass-by-ear': [
    'The lowest line can take the harmony somewhere new while the top barely moves.',
    'Follow only the bottom sound. Sing it again while the upper notes play.',
  ],
  'read-sharps': [
    'A key signature changes a letter wherever it appears on the staff.',
    'Name the altered letters. Find them in the next group before playing the first note.',
  ],
  minor: [
    'Raising the seventh in harmonic minor puts it a half step from home.',
    'Alternate the last three notes of both scales. Which version pulls more strongly home?',
  ],
  'in-motion': [
    'Common tones connect chords. Keep them in view so you only have to plan what changes.',
    'Play just the notes that move, then rebuild each chord around them.',
  ],
  contrary: [
    'When the hands travel in opposite directions, their distance tells you the shape.',
    'Say “closer” or “wider” for each change before reading both lines together.',
  ],
  'hearing-changes': [
    'The bass gives a progression its route. The upper notes tell you the colour at each stop.',
    'Hum the bass from memory. Pause before the last chord and imagine its sound.',
  ],
  bursts: [
    'A fast group is easier to aim when you know its landing in advance.',
    'Play a group and stop on the next downbeat. Move the stop forward one group.',
  ],
  'last-majors': [
    'When most notes are black, the white keys become useful landmarks.',
    'Find the white keys first. Cross between them and listen for any accent on a thumb.',
  ],
  'long-arp': [
    'An arpeggio repeats its shape in a new register. Prepare the next position before the old one ends.',
    'Practise across one octave boundary. Keep the space between notes unchanged.',
  ],
  'three-two': [
    'Three against two shares a start and an end. The middle attacks interlock.',
    'Count six equal slots. Tap both on 1, then the three-part on 3 and 5 and the two-part on 4.',
  ],
  seventh: [
    'A dominant seventh creates tension between two of its notes that can resolve by step.',
    'In G7, play B and F alone. Move to C and E and listen for release.',
  ],
  jumps: [
    'A leap has a departure and a landing. Your eyes can travel while the first sound lasts.',
    'Play the departure. Touch the landing silently twice before adding its sound.',
  ],
  diminished: [
    'Equal gaps of three semitones make a diminished seventh repeat its pattern in every inversion.',
    'Play the four notes separately. Sing the next note before completing the octave.',
  ],
  'inner-lines': [
    'An inside voice can have a melody of its own. Hearing it first helps you keep it in focus.',
    'Play the middle line by itself. Sing it as you add just one outer voice.',
  ],
  'four-three': [
    'Four and three fit into twelve equal slots. Hearing the two pulses separately keeps each line even.',
    'Tap four on 1, 4, 7, 10 and three on 1, 5, 9. Meet again on the next 1.',
  ],
  'harmonic-ear': [
    'A single half step can redirect a whole chord. The other notes help your ear measure the change.',
    'Sing the changing line alone. Put back one steady note at a time.',
  ],
  'triplet-turn': [
    'A turn at the top can interrupt the flow of threes if the first downward note arrives late.',
    'Begin at the peak. Add the three notes before it and listen across the change of direction.',
  ],
  'double-notes': [
    'Two moving lines need two clear destinations. The upper line can guide the lower one.',
    'Sing the upper voice. Land both notes and check that neither arrives late.',
  ],
  'concert-scales': [
    'An even run depends on the least comfortable crossing. That pair sets your tempo.',
    'Move the accent one note later on each pass, then remove it. Listen through the crossings.',
  ],
  'chord-reading': [
    'The outside interval gives a chord its span. Reading it first leaves fewer details to decode.',
    'Read two outside pairs ahead. Add the inside notes while keeping that outline in mind.',
  ],
  memory: [
    'Shape and harmony give you places to restart when finger memory fails.',
    'Start in the middle and sing the next change before you play. Then connect from the beginning.',
  ],
  'recital-study': [
    'A performance flows when you hear the next texture before you reach it.',
    'Join the last two sounds of one section to the first two of the next. Keep going after a slip.',
  ],
};
const parallels: Record<string, string> = {
  direction: 'D4 E4',
  'echo-four': 'G4 E4 E4 D4',
  'hear-triads': 'F3+A3+C4 F3+Ab3+C4',
  'bass-by-ear': 'F3+A4 C3+A4 D3+F4',
  'hearing-changes': 'F3+A3+C4 F3+Bb3+D4 F3+A3+C4',
  'harmonic-ear': 'F3+A3+D4 F3+A3+Db4 F3+A3+C4',
  memory: 'E4 B4 G4 F#4 E4 D#4 E4',
};
export function pathLesson(
  l: PathLesson,
  index: number,
  bpm: number,
  guided: boolean,
  focus?: number,
  prior = false
): Lesson {
  const separate = l.kind === 'ear' && !guided;
  const study = separate
    ? line('Listening example', parallels[l.id]!)
    : l.studies[index]!;
  const [why, apply] = coaching[l.id]!;
  const basic = ['middle-c', 'first-phrase', 'five-fingers'].includes(l.id);
  const scale =
    l.id === 'first-scale'
      ? build({ ...defaults, hand: index ? 'Left' : 'Right' })
      : undefined;
  const notes = demonstration(study, bpm, l.kind === 'legato');
  return {
    title: l.title,
    showStaff: l.kind === 'read',
    joined: l.kind === 'legato',
    compare: contrast(notes, l.kind === 'legato'),
    why,
    action: l.cue,
    listen: apply,
    apply,
    study,
    prior: !separate && prior,
    focus: separate ? undefined : focus,
    separate,
    notes,
    details: scale
      ? scale.fingers.map((g, i) => ({ finger: fingerCue(g), hint: turnCue(scale, i) }))
      : l.kind === 'time'
        ? study.steps.map((s) => ({ label: beatLabel(s.at, study.meter) }))
        : basic
          ? study.steps.map(({ keys }) => {
              const left = keys[0]! < 60;
              const i = (left ? [55, 53, 52, 50, 48] : [60, 62, 64, 65, 67]).indexOf(
                keys[0]!
              );
              return i < 0
                ? {}
                : {
                    finger:
                      (left ? 'Left ' : 'Right ') +
                      ['thumb', 'index', 'middle', 'ring', 'little finger'][i] +
                      ' · ' +
                      (i + 1),
                  };
            })
          : undefined,
  };
}
