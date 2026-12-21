import { noteNameOf } from '../theory.ts';
import type { Cue } from './music.ts';

// Always ask about the actual phrase. The alternate shape and the change
// after an unsuccessful recall can both change the answer.
export function discovery(cues: Cue[]) {
  const first = cues[0]!.keys;
  const second = cues[1]!.keys;
  if (first.length > 1) {
    const same = first.filter((p) => second.includes(p));
    const notes = same.map((p) => noteNameOf(p)).join(' and ');
    return {
      question: 'How many keys can stay down for the first change?',
      choices: ['None', 'One', 'Two', 'Three'],
      answer: same.length,
      tryNext: same.length
        ? 'Keep ' + notes + ' down while you move the other fingers.'
        : 'Move the whole chord together, starting slowly.',
      why: same.length
        ? notes + ' can stay down. Listen for those notes ringing through the change.'
        : 'Each note moves. Try moving your hand as one shape.',
    };
  }
  if (cues.every((c) => c.keys[0] === first[0]))
    return {
      question: 'When the piano plays underneath, what changes?',
      choices: ['Your note', 'The backing chords', 'Both'],
      answer: 1,
      tryNext: 'Repeat one note and listen for each change in the bass.',
      why:
        'You repeat ' +
        noteNameOf(first[0]!) +
        ' over different chords. One note can feel different as the bass moves.',
    };
  const start = first[0]!,
    end = second[0]!;
  const delta = end - start;
  const distance = Math.abs(delta);
  return {
    question: 'What do the first two notes do?',
    choices: ['Rise', 'Repeat', 'Fall'],
    answer: delta > 0 ? 0 : delta === 0 ? 1 : 2,
    tryNext:
      'Sing ' +
      noteNameOf(start) +
      ' to ' +
      noteNameOf(end) +
      ' before you play. Listen for the ' +
      (delta > 0 ? 'rise.' : delta < 0 ? 'fall.' : 'repeat.'),
    why:
      noteNameOf(start) +
      ' to ' +
      noteNameOf(end) +
      (distance > 2
        ? ' is a skip or leap. You pass at least one white key.'
        : distance
          ? ' is a step. The two white keys are neighbours.'
          : ' stays in the same place.'),
  };
}
