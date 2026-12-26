import { piece, type SongId } from '../song/catalog.ts';
import { courses, isCourse } from '../song/course/plan.ts';
import { taughtPiece } from '../lesson/pieces/index.ts';
import { isStageSong, piecePlan } from '../curriculum/stagePiece.ts';
import { speedOf } from '../lesson/plan.ts';
import type { Selection } from '../portfolio/capture.ts';

// Each programme is a performing selection from the path plus complete library
// editions. The first three themes are performed in their short arrangements.
function work(id: SongId, role: string, restart: number, cue: string, bpm?: number) {
  const set = taughtPiece(id);
  const song = piece(id);
  const bars = isCourse(id) ? courses[id].bars : song.bars.length;
  const target =
    bpm ??
    (isStageSong(id)
      ? piecePlan(id).target
      : set
        ? speedOf(set.tempo, 2)
        : Math.round(song.tempo * 0.8));
  return {
    id,
    role,
    restart,
    cue,
    target,
    bars,
    title: song.title,
    composer: song.composer,
    independent: id === 'mutopia-1744',
    pedal: !!set?.pedal || id === 'mutopia-1744' || id === 'mutopia-484',
  };
}
export type Work = ReturnType<typeof work>;
export const programmes = [
  {
    title: 'Your first ending',
    aim: 'Play the entire tune with your right hand. Let the last sound fade before you lift.',
    works: [
      work(
        'first-snow',
        'Right hand · complete melody',
        5,
        'Let the returning tune sound like a quiet echo. Hold the last C for its full length.'
      ),
    ],
  },
  {
    title: 'Two hands, one beat',
    aim: 'Bring both hands in together. If you slip, find the next strong beat.',
    works: [
      work(
        'ode-to-joy',
        'Theme in C',
        5,
        'Give the second statement a warmer sound. Keep the repeated notes even.'
      ),
      work(
        'lantern-lake',
        'Waltz',
        5,
        'Feel one gentle sway in each bar. Let the melody float over the bass.'
      ),
    ],
  },
  {
    title: 'Two kinds of dance',
    aim: 'Make the dances feel different. Hear the new pulse before starting each one.',
    works: [
      work(
        'minuet-in-g',
        'First dance theme',
        5,
        'Lead each group of three from the first beat. Make the last two beats lighter.'
      ),
      work(
        'mutopia-79',
        'Musette',
        9,
        'Keep the bass springy. Let the tune answer without rushing the short notes.',
        72
      ),
    ],
  },
  {
    title: 'A change of colour',
    aim: 'Give each piece its own character. Ask a listener which one sounded gentler.',
    works: [
      work(
        'mutopia-76',
        'Minor-key dance',
        17,
        'Keep the dance moving beneath the darker melody. Let each phrase settle.'
      ),
      work(
        'mutopia-214',
        'Lyrical study',
        9,
        'Join the tune across the hand changes. Save your softest sound for the ending.',
        74
      ),
    ],
  },
  {
    title: 'Spark and stillness',
    aim: 'Switch from light, quick playing to a sustained sound without carrying tension across.',
    works: [
      work(
        'arabesque',
        'Agility',
        11,
        'Let the left hand set a steady pulse. Aim the fast groups towards their landing notes.'
      ),
      work(
        'mutopia-2032',
        'Chorale',
        13,
        'Sing the top of each chord. Keep the other notes quiet enough to hear that line.',
        50
      ),
    ],
  },
  {
    title: 'Three characters',
    aim: 'Make the style clear from the opening. Choose your tempo from the hardest change.',
    works: [
      work(
        'mutopia-98',
        'Baroque sonatina',
        10,
        'Separate the short answers with a little space while keeping the bass moving.'
      ),
      work(
        'gymnopedie',
        'Slow dance',
        17,
        'Keep the bass arrival quiet. Clear the old harmony as the new chord sounds.'
      ),
      work(
        'mutopia-230',
        'Étude',
        17,
        'Shape each flurry towards a destination. Keep the small notes even as the phrase grows.'
      ),
    ],
  },
  {
    title: 'Carry a story',
    aim: 'Recover from a middle entry. Keep the listener with you through a return or a surprise.',
    works: [
      work(
        'mutopia-61',
        'Counterpoint',
        13,
        'Follow the idea into the other hand. Make each new entry audible without a sudden accent.'
      ),
      work(
        'fur-elise',
        'Rondo',
        17,
        'Give each return a different shade. Keep the opening pulse in mind through both episodes.'
      ),
      work(
        'mutopia-2081',
        'Étude',
        5,
        'Let each group lead to the next beat. Finish at the tempo you started.'
      ),
    ],
  },
  {
    title: 'Shape a movement',
    aim: 'Plan a single high point in each work. Ask a teacher about movement and sound at the hardest join.',
    works: [
      work(
        'mutopia-957',
        'Complete sonata finale',
        41,
        'Let the returning theme reset the character immediately. Keep its tempo recognisable.'
      ),
      work(
        'mutopia-511',
        'Romantic waltz',
        33,
        'Give the melody room above a steady dance. Clear the pedal before the harmony clouds.'
      ),
      work(
        'mutopia-2085',
        'Étude',
        5,
        'Listen for equal spacing through the shift. Release the hand after each group.'
      ),
    ],
  },
  {
    title: 'Your Level 10 programme',
    aim: 'Prepare contrasting complete works and movements, two études and an independent interpretation. Ask a teacher to review each on a suitable piano.',
    works: [
      work(
        'prelude-in-c',
        'Prelude',
        24,
        'Shape the changing harmonies towards the long bass pedal. Keep the broken chords even.'
      ),
      work(
        'mutopia-4',
        'Fugue',
        12,
        'Decide which entry to follow in the middle. Keep the other voices alive beneath it.'
      ),
      work(
        'mutopia-1379',
        'Classical sonata movement',
        65,
        'Contrast the bold opening with the lighter replies. Rehearse the return at the original pulse.',
        96
      ),
      work(
        'mutopia-1778',
        'Colour and resonance',
        27,
        'Carry one singing line through the flowing texture. Clear the pedal with each change of colour.'
      ),
      work(
        'mutopia-1029',
        'Étude 1 · Voicing',
        17,
        'Carry the melody through each chord. Release the hand between shapes without breaking the line.'
      ),
      work(
        'mutopia-484',
        'Étude 2 · Left-hand motion',
        25,
        'Move the forearm with the bass pattern. Keep the right hand singing above it without forcing the stretch.',
        60
      ),
      work(
        'mutopia-1744',
        'Independent study',
        25,
        'Choose your own phrase direction, fingering and recovery points. Learn from the score before asking for feedback.',
        48
      ),
    ],
  },
];
export function findWork(id?: string | null) {
  return programmes.flatMap((p) => p.works).find((w) => w.id === id);
}
export const stageFor = (work: Work) =>
  programmes.findIndex((p) => p.works.some((w) => w.id === work.id));
export const programmeUrl = (index: number) => '#/path?perform=' + (index + 1);
export const workUrl = (work: Work) => programmeUrl(stageFor(work)) + '&work=' + work.id;
export function completeScore(w: Work, compact = true): Selection {
  return {
    song: w.id,
    full: isCourse(w.id),
    compact: !isCourse(w.id) || compact,
    part: w.id === 'first-snow' ? 'right' : 'together',
    from: 1,
    to: w.bars,
  };
}
export function recallScore(w: Work, compact = true): Selection {
  return { ...completeScore(w, compact), from: w.restart, to: w.restart + 1 };
}
