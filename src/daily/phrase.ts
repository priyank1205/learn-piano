import { noteNameOf } from '../theory.ts';
import type { Cue } from './music.ts';

// Always ask about the actual phrase. The alternate shape and the change
// after an unsuccessful recall can both change the answer.
export function discovery(cues: Cue[], level = 1) {
  const first = cues[0]!.keys;
  const second = cues[1]!.keys;
  if (level >= 5) {
    const top = cues.map((c) => Math.max(...c.keys));
    const low = cues.map((c) => Math.min(...c.keys));
    const change = cues.findIndex(
      (c, i) => i > 0 && c.keys.length > 1 && cues[i - 1]!.keys.length > 1
    );
    if (change > 0) {
      const a = Math.sign(low[change]! - low[change - 1]!);
      const b = Math.sign(top[change]! - top[change - 1]!);
      const answer = !a || !b ? 2 : a === b ? 0 : 1;
      return {
        question:
          'Between moves ' +
          change +
          ' and ' +
          (change + 1) +
          ', how do the outer voices move?',
        choices: ['Same direction', 'Opposite directions', 'At least one stays'],
        answer,
        tryNext: 'Play only those two outer voices. Add any inner notes last.',
        why:
          'The bass ' +
          ['falls', 'stays', 'rises'][a + 1] +
          ' and the top voice ' +
          ['falls', 'stays', 'rises'][b + 1] +
          '. Listen to one line at a time.',
      };
    }
    const reach = top.slice(1).map((n, i) => Math.abs(n - top[i]!));
    const widest = Math.max(...reach);
    const i = reach.indexOf(widest);
    return {
      question: 'How wide is the biggest move in the top line?',
      choices: ['Up to a whole tone', '3–6 semitones', 'A fifth or more'],
      answer: widest <= 2 ? 0 : widest <= 6 ? 1 : 2,
      tryNext: 'Aim for the far note before leaving the first one.',
      why:
        noteNameOf(top[i]!) +
        ' to ' +
        noteNameOf(top[i + 1]!) +
        ' spans ' +
        widest +
        ' semitone' +
        (widest === 1 ? '' : 's') +
        '. Prepare that move early.',
    };
  }
  if (level >= 2 && (first.length !== second.length || first.length > 1)) {
    const bass = Math.min(...first);
    const next = Math.min(...second);
    return {
      question: 'What happens to the lowest note on the first change?',
      choices: ['Rises', 'Stays', 'Falls'],
      answer: next > bass ? 0 : next === bass ? 1 : 2,
      tryNext: 'Play just the lowest note of each group, then add the others.',
      why:
        'Listen for ' +
        noteNameOf(bass) +
        ' followed by ' +
        noteNameOf(next) +
        '. Trace that line first.',
    };
  }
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
