import { passage } from '../song/course/music.ts';
import { courses } from '../song/course/plan.ts';
import type { Selection } from '../portfolio/capture.ts';
import type { ArtLesson, Shape } from './artistry.ts';
import { colours, artistry, artUrl } from './artistry.ts';

export const levers = {
  line: 'Balance',
  touch: 'Articulation',
  time: 'Timing',
  ring: 'Pedal',
};
export const axes = Object.keys(levers) as (keyof typeof levers)[];
export function difference(l: ArtLesson) {
  const axis = axes.find((k) => l.a[k] !== l.b[k]);
  return axis
    ? {
        axis,
        name: levers[axis],
        a: colours[axis][l.a[axis]],
        b: colours[axis][l.b[axis]],
      }
    : {
        axis: 'peak' as const,
        name: 'High point',
        a: 'Bar ' + l.a.peak,
        b: 'Bar ' + l.b.peak,
      };
}
export const describe = (s: Shape) =>
  ['Peak in bar ' + s.peak, ...axes.map((k) => colours[k][s[k]])].join(' · ');
export function artSelection(l: ArtLesson, compact = true): Selection {
  return {
    song: l.song,
    from: l.from,
    to: l.to,
    full: true,
    compact,
    part: 'together',
  };
}

// One time map for both hands keeps simultaneous attacks aligned. The
// borrowed time is recovered by the end of the following bar.
export function interpret(l: ArtLesson, s: Shape, slow = false, compact = true) {
  const m = passage(l.song, l, 'together', compact);
  const { pickup, meter, beats } = m;
  const bpm = Math.round(courses[l.song].tempo * (slow ? 0.58 : 0.82));
  const peak = pickup + (s.peak - l.from + 0.35) * meter;
  const seconds = (beat: number) => {
    const window = Math.min(meter, beat < peak ? peak : beats - peak);
    const x = (beat - peak) / window;
    const give =
      Math.abs(x) < 1
        ? (1 + Math.cos(Math.PI * x)) * 0.078 * Math.min(meter, peak, beats - peak)
        : 0;
    const close = Math.max(0, beat - (beats - meter * 1.35));
    const delay = s.time === 1 ? give : s.time === 2 ? (close * close * 0.19) / meter : 0;
    return ((beat + delay) * 60) / bpm;
  };
  const steps = new Map(m.steps.map((k) => [k.at, k]));
  const clip = m.notes.map((n, i) => {
    const step = steps.get(n.at)!;
    const upper = step.right.includes(n.pitch);
    const balance = s.line === 0 ? 1 : upper === (s.line === 1) ? 1 : 0.36;
    const contour = 0.45 + 0.54 * Math.exp(-(((n.at - peak) / meter) ** 2) * 0.86);
    const end = n.at + n.duration * [0.5, 0.84, 0.99][s.touch]!;
    const period = s.ring === 1 ? 1 : meter;
    // A pedal change clears all released notes together. When it falls
    // exactly on a release the note ends there, not a beat later.
    const until = s.ring
      ? pickup + Math.ceil((end - pickup) / period - 1e-8) * period
      : end;
    const repeat = m.notes.slice(i + 1).find((q) => q.pitch === n.pitch);
    const finish = Math.min(beats, until, repeat?.at ?? Infinity);
    return {
      at: seconds(n.at),
      duration: Math.max(0.015, seconds(finish) - seconds(n.at)),
      pitch: n.pitch,
      gain: balance * contour,
      bar: step.bar,
      upper,
    };
  });
  const bars = Array.from({ length: l.to - l.from + 1 }, (_, i) => ({
    bar: l.from + i,
    at: seconds(i ? pickup + i * meter : 0),
    end: seconds(i === l.to - l.from ? beats : pickup + (i + 1) * meter),
  }));
  return { clip, bars, bpm, adapted: m.adapted, span: seconds(beats) };
}

export function artProject(id: string | null, compact = true) {
  const lesson = artistry.find((l) => l.id === id);
  if (!lesson) return;
  return {
    selection: artSelection(lesson, compact),
    goal: lesson.tryIt,
    back: artUrl(lesson.id) + '&perform',
    place: {
      song: lesson.song,
      bar: lesson.from,
      side: undefined,
      full: true,
      compact,
    },
  };
}
