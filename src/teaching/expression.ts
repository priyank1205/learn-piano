import type { Lesson as Music } from '../musicality/course.ts';
import { reading, label } from '../musicality/music.ts';
import type { Lesson } from './lesson.ts';
export function expressionLesson(l: Music): Lesson {
  return {
    title: l.title,
    why: l.why,
    action: l.action,
    listen: l.listen,
    apply: l.action,
    study: l.music,
    notes: reading(l, l.target),
    details: l.target.map((v) => ({ finger: label(l, v) })),
    compare: {
      title: 'Hear the contrast',
      notes: reading(l, l.contrast),
      cue:
        'Use your ears to judge ' +
        l.skill.toLowerCase() +
        '. The keys here check only note order.',
    },
  };
}
