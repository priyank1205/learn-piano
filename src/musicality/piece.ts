import { courses } from '../song/course/plan.ts';
import { passage, type Passage } from '../song/course/music.ts';
import { projectFor, type Lesson, type Skill } from './course.ts';
import type { ClipNote } from '../audio/index.ts';

export const controls = {
  Dynamics: ['Even', 'Rise and fall', 'Quieter reply'],
  Phrasing: ['Steady', 'Short releases', 'Broaden at the end'],
  Voicing: ['Balanced', 'Right hand leads', 'Left hand leads'],
  Pedalling: ['Dry', 'Clear each beat', 'Clear each bar'],
} as const;
export type Mix = Record<Skill, 0 | 1 | 2>;
export const plain: Mix = { Dynamics: 0, Phrasing: 0, Voicing: 0, Pedalling: 0 };
export function pieceFor(l: Lesson, compact = true) {
  const project = projectFor(l.id, compact)!;
  const song = project.place.song;
  const { from, to } = project.selection;
  // Include the first bass entry when shaping the opening pickup.
  const span = { from, to: song === 'fur-elise' && from === 1 ? Math.max(2, to) : to };
  const music = passage(song, span, 'together', compact);
  return { music, song, span, bpm: Math.round(0.82 * courses[song].tempo), project };
}
// Render playback choices on the published score, leaving the source and
// the learner's captured note events untouched.
export function render(music: Passage, bpm: number, mix: Mix): ClipNote[] {
  const { steps, notes, beats, pickup, meter } = music;
  const byTime = new Map(steps.map((s) => [s.at, s]));
  const clock = (beat: number) => {
    const tail = Math.max(0, beat - beats * 0.65);
    const stretch = mix.Phrasing === 2 ? (0.68 * tail * tail) / (beats * 0.7) : 0;
    return ((beat + stretch) * 60) / bpm;
  };
  const period = mix.Pedalling === 2 ? meter : 1;
  const finish = steps.at(-1)!.at || 1;
  return notes.map((n, i) => {
    const step = byTime.get(n.at)!;
    const x = n.at / finish;
    const volume =
      mix.Dynamics === 0
        ? 0.72
        : mix.Dynamics === 1
          ? 0.33 + 0.63 * Math.sin(x * Math.PI)
          : x >= 0.5
            ? 0.28
            : 0.83;
    const right = step.right.includes(n.pitch);
    const balance = !mix.Voicing ? 1 : right === (mix.Voicing === 1) ? 1 : 0.32;
    const end = n.at + n.duration * (mix.Phrasing === 1 ? 0.53 : 0.93);
    let damp = end;
    if (mix.Pedalling) {
      // A key held over a change is caught again. A repeated pitch
      // ends the previous note even if the pedal is still down.
      const next = pickup + (Math.floor((end - pickup) / period) + 1) * period;
      damp = Math.min(beats, Math.max(end, next));
    }
    const again = notes.slice(i + 1).find((k) => k.pitch === n.pitch);
    return {
      at: clock(n.at),
      duration: Math.max(
        0.04,
        Math.min(clock(damp), again ? clock(again.at) - 0.02 : Infinity) - clock(n.at)
      ),
      gain: volume * balance,
      pitch: n.pitch,
    };
  });
}
