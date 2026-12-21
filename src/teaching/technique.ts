import { movementFor, type Lesson as Technique } from '../technique/course.ts';
import { fingerCue, sample, turnCue, type Exercise } from '../technique/music.ts';
import { contrast, type Lesson } from './lesson.ts';

const reasons = [
  'Feel the key rise under your fingertip. Letting it come back up prepares the next sound.',
  'A stable starting position lets each finger know where its note lives.',
  'The space between release and the next attack shapes the line.',
  'Moving the hand with the thumb keeps the turn from sounding like an accent.',
  'Planning the landing lets you move between positions without holding a stretch.',
  'The hands can move differently and still share a beat.',
  'Short groups give you time to release between bursts of motion.',
  'Two lines are easier to coordinate when you can hear each one separately.',
  'Practising across the joins helps a long passage feel like one gesture.',
];
export function techniqueLesson(
  l: Technique,
  study: Exercise,
  bpm: number,
  focus?: number
): Lesson {
  const notes = sample(study, bpm);
  return {
    title: l.title,
    study,
    notes,
    joined: study.touch === 'joined',
    compare: contrast(notes, study.touch === 'joined'),
    focus,
    why:
      l.studio?.unit.why ??
      reasons[l.options ? (l.options.family.endsWith('arpeggio') ? 4 : 3) : l.chapter]!,
    action: movementFor(l),
    forGroup: l.studio
      ? (start, end) => ({
          why: l.studio!.unit.why,
          action: movementFor(l),
          listen: l.focus,
          apply:
            end === study.steps.length
              ? l.check
              : start === 0
                ? 'Join the last note of this group to the first note of the next.'
                : l.studio!.unit.reset,
        })
      : undefined,
    listen: l.focus,
    apply: l.check,
    details: study.fingers.map((g, i) => ({
      finger: fingerCue(g),
      hint: turnCue(study, i),
    })),
  };
}
