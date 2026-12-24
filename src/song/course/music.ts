import type { ClipNote } from '../../audio/index.ts';
import { DEFAULT_TOLERANCES, type DrillInstance } from '../../grade/types.ts';
import { noteNameOf } from '../../theory.ts';
import {
  chapterSpan,
  courses,
  lessons,
  type Chapter,
  type CourseId,
  type Part,
  type Span,
} from './plan.ts';
import scores from './scores.json';
import { rowsFor, isEdition } from '../editions/index.ts';
export const barsFor = (id: CourseId) => (isEdition(id) ? rowsFor(id) : scores[id]);

export type Task = Span & {
  key: string;
  chapter: Chapter;
  part: Part;
  kind: 'learn' | 'join' | 'run';
};
export interface Attack {
  at: number;
  bar: number;
  beat: number;
  right: number[];
  left: number[];
  keys: number[];
  held: number[];
}
export const hands: Record<Part, string> = {
  right: 'Right hand',
  left: 'Left hand',
  together: 'Together',
};
export function barLabel({ from, to }: Span) {
  return from === to ? 'Bar ' + from : 'Bars ' + from + '–' + to;
}
export function label(task: Task) {
  return task.kind === 'run'
    ? 'Full performance'
    : task.kind === 'join'
      ? 'Join the section'
      : hands[task.part];
}
export function pathFor(id: CourseId): Task[] {
  const course = courses[id];
  const path: Task[] = [];
  for (const chapter of course.chapters) {
    for (const span of lessons(course, chapter)) {
      const data = barsFor(id).slice(span.from - 1, span.to);
      const has = (sign: number) =>
        data.some((row) => row.some((p, i) => i % 3 === 2 && sign * p > 0));
      const right = has(1),
        left = has(-1);
      for (const part of ['right', 'left', 'together'] as const) {
        if (!(part === 'right' ? right : part === 'left' ? left : right && left))
          continue;
        path.push({ ...span, chapter, kind: 'learn', part, key: span.from + '-' + part });
      }
    }
    path.push({
      ...chapterSpan(course, chapter),
      chapter,
      kind: 'join',
      part: 'together',
      key: 'join-' + chapter.start,
    });
  }
  path.push({
    from: 1,
    to: course.bars,
    chapter: course.chapters[0]!,
    part: 'together',
    kind: 'run',
    key: 'run',
  });
  return path;
}

export function nextTask(path: Task[], done: Set<string>, last?: string) {
  const run = path.at(-1)!;
  if (done.has('run')) return run;
  const index = path.findIndex((t) => t.key === last);
  const missing = (task: Task) =>
    !done.has(task.key) &&
    (task.kind !== 'learn' || !done.has('join-' + task.chapter.start));
  return path.slice(index + 1, -1).find(missing) ?? path.find(missing) ?? run;
}

// Each bar stores triples of tick offset, sounding ticks, signed MIDI pitch.
// The sign is the written hand, independent of MIDI channel or middle C.
// Repeats are unfolded so a join and a full run always use the same attacks.
export function passage(id: CourseId, span: Span, part: Part, compact: boolean) {
  const { meter, bars } = courses[id];
  const ticks = id === 'fur-elise' ? 192 : 384;
  const source = barsFor(id);
  const row = source[span.from - 1]!;
  const pickup = part === 'left' ? 0 : Math.max(0, -row[0]! / ticks);
  const offset = (bar: number) => (bar - span.from) * meter + pickup;
  const end =
    offset(span.to + 1) +
    (span.to === bars && id === 'prelude-in-e-minor'
      ? 2
      : span.to === bars && id === 'fur-elise'
        ? -1
        : Math.min(0, (source[span.to]?.[0] ?? 0) / ticks));
  const changes = new Map<number, Attack>();
  const notes: ClipNote[] = [];
  let adapted = false;
  for (let bar = span.from; bar <= span.to; bar++) {
    const data = source[bar - 1]!;
    for (let i = 0; i < data.length; i += 3) {
      const beat = data[i]! / ticks;
      const at = offset(bar) + beat;
      const hand = data[i + 2]! < 0 ? 'left' : 'right';
      if (part !== 'together' && part !== hand) continue;
      const raw = Math.abs(data[i + 2]!);
      // Repeat the previous right-hand pattern one octave below the peak.
      // Keep the left chord in place. Bass octaves that collapse
      // to one key have one physical attack and one audio voice.
      const highGroup = id === 'fur-elise' && bar === 101 && hand === 'right';
      const pitch = !compact
        ? raw
        : raw < 36
          ? raw + (raw < 24 ? 24 : 12)
          : raw > 96 || highGroup
            ? raw - 12
            : raw;
      if (raw !== pitch) adapted = true;
      const event: Attack = changes.get(at) ?? {
        at,
        bar,
        beat,
        left: [],
        right: [],
        keys: [],
        held: [],
      };
      if (event.keys.includes(pitch)) continue;
      event[hand].push(pitch);
      event.keys.push(pitch);
      changes.set(at, event);
      notes.push({
        at,
        pitch,
        duration: Math.min(data[i + 1]! / ticks, end - at),
        gain: hand === 'right' ? 0.9 : 0.65,
      });
    }
  }
  const steps = [...changes.values()];
  let ringing: ClipNote[] = [];
  let pos = 0;
  for (const step of steps) {
    step.left.sort((a, b) => a - b);
    step.right.sort((a, b) => a - b);
    step.keys.sort((a, b) => a - b);
    ringing = ringing.filter(
      (n) => n.at + n.duration > step.at + 1e-5 && !step.keys.includes(n.pitch)
    );
    step.held = ringing.map((n) => n.pitch);
    while (notes[pos]?.at === step.at) ringing.push(notes[pos++]!);
  }
  return { notes, steps, adapted, pickup, beats: end, meter };
}
export type Passage = ReturnType<typeof passage>;
export function performanceClip(music: Passage, bpm: number): ClipNote[] {
  const sec = 60 / bpm;
  return music.notes.map((n) => ({
    ...n,
    at: n.at * sec,
    duration: n.duration * sec * 0.95,
  }));
}
export function timedScore(
  id: import('../catalog.ts').SongId,
  music: { steps: Pick<Attack, 'at' | 'keys'>[] },
  bpm: number,
  start: number,
  splitPoint: number
): DrillInstance {
  const events = music.steps.map((s) => ({ atBeat: s.at, pitches: s.keys }));
  const shortest = music.steps.reduce(
    (min, step, i, all) => Math.min(min, i ? step.at - all[i - 1]!.at : Infinity),
    Infinity
  );
  // Grace notes and turns can be closer together than the usual 80ms chord window.
  const chordClusterMs = Math.min(
    DEFAULT_TOLERANCES.chordClusterMs,
    ((shortest * 60000) / bpm) * 0.75
  );
  return {
    itemId: id,
    drillId: 'song',
    nodeIds: [],
    promptReadyAt: start,
    gridStartMs: start,
    expected: { tempoBpm: bpm, events },
    constraints: { splitPoint },
    grading: {
      graderId: 'sequence',
      pass: { noteAccuracy: 1 },
      tolerances: { chordClusterMs },
    },
  };
}
export function keyboard(music: Passage) {
  const keys = [...new Set(music.notes.map((n) => n.pitch))].sort((a, b) => a - b);
  const range: [number, number] = [keys[0]!, keys.at(-1)!];
  while (range[1] - range[0] < 16) {
    range[0]--;
    range[1]++;
  }
  if (noteNameOf(range[0]).includes('#')) range[0]--;
  if (noteNameOf(range[1]).includes('#')) range[1]++;
  const letters = "asdfghjkl;qwertyuiopzxcvbnm,./1234567890-=[]'\\";
  const bindings: Record<number, string> = {};
  keys.forEach((k, i) => {
    if (letters[i]) bindings[k] = letters[i]!;
  });
  // Keep the keyboard still for a whole mini lesson. Long performances
  // follow the current bar, without changing the computer key bindings.
  const windows = new Map<number, [number, number]>();
  if (range[1] - range[0] > 32) {
    for (const step of music.steps) {
      const [lo, hi] = windows.get(step.bar) ?? [Infinity, -Infinity];
      windows.set(step.bar, [Math.min(lo, ...step.keys), Math.max(hi, ...step.keys)]);
    }
    for (const bounds of windows.values()) {
      while (bounds[1] - bounds[0] < 24) {
        bounds[0] = Math.max(21, bounds[0] - 1);
        bounds[1] = Math.min(108, bounds[1] + 1);
      }
      if (noteNameOf(bounds[0]).includes('#')) bounds[0]--;
      if (noteNameOf(bounds[1]).includes('#')) bounds[1]++;
    }
  }
  return { range, bindings, windows };
}
