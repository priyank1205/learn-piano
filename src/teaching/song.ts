import { clip, fingerFor, type Step } from '../song/score.ts';
import type { SongFlow } from '../song/flow.ts';
import type { Lesson } from './lesson.ts';
export function songLesson(flow: SongFlow): Lesson {
  const { steps, piece, phrase, hand, bpm } = flow;
  const together = steps.some((s) => s.keys.length > 1);
  const cue = piece.cues?.[phrase];
  return {
    title: piece.title,
    why:
      cue ??
      (together
        ? 'Use the notes that land together as meeting points for your hands.'
        : 'Knowing the shape of the phrase helps you look ahead.'),
    action:
      'Try each change silently on the surface of the keys. Play once you know where you’re going.',
    listen: together
      ? 'Listen for where the bass arrives under the tune.'
      : 'Hum the group and trace the direction with one finger.',
    apply: 'Go back one note before the join. Play through it without adding a pause.',
    notes: clip(steps, bpm),
    focus: hand.cursor || flow.wrong !== undefined ? hand.cursor : undefined,
    details: steps.map((s: Step) => ({
      finger: s.keys.map((k) => fingerFor(s, k)).join(' · '),
    })),
  };
}
