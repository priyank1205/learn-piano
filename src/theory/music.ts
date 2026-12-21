import { Chord, Note, Scale } from 'tonal';
import { pitch, type Study } from '../curriculum/patterns.ts';
import type { ClipNote } from '../audio/index.ts';
import type { Id } from './course.ts';

export const up = (n: string, by: string) => Note.transpose(n, by);
export const pc = (n: string) => Note.get(n).pc;
export const pretty = (name: string) =>
  name.replace(
    /([A-G])([#b]+)/g,
    (_, n: string, acc: string) => n + acc.replaceAll('#', '♯').replaceAll('b', '♭')
  );
export const scale = (root: string, mode = 'major') => Scale.get(root + ' ' + mode).notes;
export function chord(root: string, type = 'M', inversion = 0) {
  const keys = Chord.get(type).intervals.map((interval) => up(root, interval));
  if (!keys.length) throw new RangeError(type);
  for (let i = 0; i < inversion; i++) keys.push(up(keys.shift()!, '8P'));
  return keys;
}
export interface Cell {
  notes: string[];
  label: string;
  beats: number;
  sustain?: number;
}
export const cell = (notes: string[], label = '', beats = 1): Cell => ({
  notes,
  label,
  beats,
});
export const line = (notes: string[], labels?: string[]) =>
  notes.map((n, i) => cell([n], labels?.[i] ?? String(i + 1)));
export type Example = { name: string; cells: Cell[]; detail: string };
export const example = (name: string, cells: Cell[], detail: string): Example => ({
  name,
  cells,
  detail,
});

export interface Lesson {
  pair: [Example, Example];
  question: string;
  choices: string[];
  correct: string;
  why: string;
  task: string;
  target: Cell[];
  hint: string;
  rhythm?: string[];
}

export function lesson(
  variant: number,
  a: Example,
  b: Example,
  question: string,
  answers: [string, string, string],
  why: string,
  task: string,
  target: Cell[],
  hint: string,
  rhythm?: string[]
): Lesson {
  const choices = [...answers];
  // Keep option order stable during a retry but vary it across checks.
  const shift = (variant + question.length) % 3;
  choices.push(...choices.splice(0, shift));
  if (variant % 2) choices.reverse();
  return {
    pair: [a, b],
    question,
    choices,
    correct: answers[0],
    why,
    task,
    target,
    hint,
    rhythm,
  };
}

export function notesOf(cells: Cell[], tempo = 83, click = false) {
  let beat = 0;
  const unit = 60 / tempo;
  const notes: ClipNote[] = [];
  const starts: number[] = [];
  for (const c of cells) {
    starts.push(beat * unit);
    if (click && !c.label.startsWith('&') && !c.label.startsWith('·'))
      notes.push({ pitch: 43, at: beat * unit, duration: 0.1, gain: 0.35 });
    for (const name of c.notes)
      notes.push({
        pitch: pitch(name),
        at: beat * unit,
        duration: Math.max(0.1, (c.sustain ?? c.beats) * unit * 0.92),
        gain: c.notes.length > 2 ? 0.64 : 0.85,
      });
    beat += c.beats;
  }
  return { notes, starts, length: beat * unit };
}
export function studyOf(cells: Cell[]): Study {
  const spelling: Record<number, string> = {};
  const steps = cells.map((c, i) => ({
    at: i,
    keys: c.notes
      .map((n) => {
        const k = pitch(n);
        spelling[k] = n;
        return k;
      })
      .sort((a, b) => a - b),
  }));
  return { title: 'Music theory', meter: 4, beats: steps.length, steps, spelling };
}

export function bounds(id: Id, l: Lesson): [number, number] {
  if (id === 'middle' || id === 'octave') return [53, 79];
  const keys = [...l.pair[0].cells, ...l.pair[1].cells, ...l.target].flatMap((c) =>
    c.notes.map(pitch)
  );
  return [Math.min(55, ...keys), Math.max(72, ...keys)];
}
