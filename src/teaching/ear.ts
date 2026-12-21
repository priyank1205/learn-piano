import { clip, excerpt, generate, type Challenge } from '../ear/music.ts';
import { line, demonstration } from '../curriculum/patterns.ts';
import type { Lesson } from './lesson.ts';

// Never turn the active listening test into a labelled answer.
export function earLesson(item: Challenge): Lesson {
  const { lesson: l } = item;
  const base = {
    title: l.title,
    why: l.tip,
    action: l.cue,
    separate: true,
    apply:
      'Back in the lesson, listen with your hands in your lap. Hum what you need to play before finding the keys.',
  };
  for (let i = 1; i <= 24 && l.id !== 'song'; i++) {
    const other = generate(l, (item.seed + Math.imul(i, 2654435761)) >>> 0);
    if (other.fingerprint === item.fingerprint) continue;
    const e = excerpt(other);
    const single = e.answer.length === 1;
    const notes = clip(single ? e.prompt : e.answer, other.bpm);
    return {
      ...base,
      notes,
      study: e.study,
      listen: other.anchor + ' · ' + other.reveal,
      details: single ? undefined : e.steps.map((s) => ({ held: s.continuing })),
      compare:
        single || other.prompt === other.answer
          ? undefined
          : {
              title: 'In context',
              notes: clip(other.prompt, other.bpm),
              cue: 'Pick out your part inside the whole sound. Sing along once.',
            },
    };
  }
  const study = line('A different tune', 'G4 E4 E4 F4 D4 D4');
  return {
    ...base,
    study,
    notes: demonstration(study, 70),
    listen:
      'The two groups end with a repeated note. Sing the second group before you play it.',
  };
}
