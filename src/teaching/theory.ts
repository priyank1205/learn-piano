import type { Topic } from '../theory/course.ts';
import {
  pretty,
  studyOf,
  notesOf,
  type Cell,
  type Lesson as Theory,
} from '../theory/music.ts';
import type { Lesson } from './lesson.ts';
export function theoryLesson(
  t: Topic,
  l: Theory,
  side: 0 | 1,
  cells: Cell[] = l.pair[side].cells
): Lesson {
  const current = l.pair[side],
    other = l.pair[side ? 0 : 1];
  const tempo = (second: boolean) =>
    t.id === 'compound' ? (second ? 60 : 90) : l.rhythm ? 84 : 86;
  return {
    title: t.title,
    why: pretty(current.detail),
    action: pretty(l.hint),
    listen: 'Listen to ' + pretty(current.name) + '. Then compare the two versions.',
    apply: pretty(l.question),
    notes: notesOf(cells, tempo(!!side)).notes,
    study: studyOf(cells),
    details: cells
      .filter((c) => c.notes.length)
      .map((c) => ({ label: c.label ? pretty(c.label) : undefined })),
    compare: {
      title: pretty(other.name),
      notes: notesOf(other.cells, tempo(!side)).notes,
      cue: pretty(other.detail),
    },
  };
}
