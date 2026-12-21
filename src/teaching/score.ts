import { performanceClip, type Passage } from '../song/course/music.ts';
import { guidance } from '../song/course/guidance.ts';
import { courses, type CourseId } from '../song/course/plan.ts';
import { piece } from '../song/catalog.ts';
import { names } from '../curriculum/patterns.ts';
import type { Lesson } from './lesson.ts';

const digits: Record<number, string> = {
  76: 'Little · 5',
  75: 'Ring · 4',
  71: 'Index · 2',
  74: 'Ring · 4',
  72: 'Middle · 3',
};
export function scoreLesson(
  id: CourseId,
  music: Passage,
  bpm: number,
  focus?: number
): Lesson {
  const { steps } = music;
  const course = courses[id];
  function forGroup(start: number, end: number) {
    const at = steps[start]!;
    const group = steps.slice(start, end);
    const chapter =
      course.chapters.findLast((c) => c.start <= at.bar) ?? course.chapters[0]!;
    const action = chapter.cue;
    const next = steps[end];
    const apply = next
      ? 'Connect the last sound to ' +
        names(next.keys) +
        ' in bar ' +
        next.bar +
        '. Keep the space between them just as you heard it.'
      : 'Start a little earlier and play through the ending. Give the final sound its full length.';
    if (id === 'fur-elise' && at.bar === 1 && at.right.length) {
      if (group.some((s) => s.right.includes(71)))
        return {
          why: 'After the last E, the tune drops to B. Look for B just to the left of C before you move.',
          action: 'Try B, D, C with right fingers 2, 4, 3. Let the thumb land on A.',
          listen: 'Hum the drop from E to B. Listen for the melody to come to rest on A.',
          apply:
            'Connect the rocking E and D♯ to the drop into B without adding a pause.',
        };
      return {
        why: 'E and D♯ are neighbours. Keeping both fingers close makes the opening sound like a single rocking motion.',
        action: guidance(id, at, action),
        listen:
          'Use your little finger on E and ring finger on D♯. Listen for even spaces between them.',
        apply: next?.right.includes(71)
          ? 'Play the turn, then land on B with finger 2 without waiting.'
          : apply,
      };
    }
    const handoff = group.find(
      (s, i) =>
        i > 0 &&
        ((s.left.length && !s.right.length && group[i - 1]!.right.length) ||
          (s.right.length && !s.left.length && group[i - 1]!.left.length))
    );
    const together = group.find((s) => s.left.length && s.right.length);
    const held = group.find((s) => s.held.length);
    const listen = handoff
      ? 'The ' +
        (handoff.left.length ? 'left' : 'right') +
        ' hand takes over at ' +
        names(handoff.keys) +
        '. Listen for one continuous line as you switch hands.'
      : together
        ? 'Listen for both hands starting together on ' +
          names(together.keys) +
          '. Touch the keys silently before you sound them.'
        : held
          ? 'Listen for ' +
            names(held.held) +
            ' continuing under the next attack. Let the written note ring.'
          : 'Sing from ' +
            names(at.keys) +
            ' to ' +
            names(group.at(-1)!.keys) +
            '. Hear the ending before the first note.';
    return {
      why: guidance(id, at, action),
      action:
        'Start on the final shape of this group. Add one change before it, then another. Keep each landing easy.',
      listen,
      apply,
    };
  }
  return {
    title: piece(id).title,
    ...forGroup(0, Math.min(steps.length, 5)),
    forGroup,
    focus,
    notes: performanceClip(music, bpm),
    details: steps.map((s) => ({
      held: s.held,
      label: s.beat < 0 ? 'Pickup' : 'Bar ' + s.bar,
      finger:
        id === 'fur-elise' && s.bar === 1 && s.right.length === 1
          ? digits[s.right[0]!]
          : id === 'fur-elise' && s.bar === 2 && s.beat === 0 && s.right[0] === 69
            ? s.left.length
              ? 'Both · R1'
              : 'Thumb · 1'
            : s.right.length
              ? s.left.length
                ? 'Both hands'
                : 'Right hand'
              : 'Left hand',
    })),
  };
}
