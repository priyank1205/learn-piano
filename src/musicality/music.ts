import type { ClipNote } from '../audio/index.ts';
import { Note } from 'tonal';
import { names, type Study } from '../curriculum/patterns.ts';
import type { Take } from '../daily/music.ts';
import { choices, type Lesson } from './course.ts';

export function scoreFor(l: Lesson, variant: number): Study {
  if (!variant) return l.music;
  const transpose = (pitch: number) =>
    Note.midi(Note.transpose(Note.fromMidi(pitch), variant === 1 ? '2M' : '-3m'))!;
  return {
    ...l.music,
    spelling: {},
    steps: l.music.steps.map((s) => ({ ...s, keys: s.keys.map(transpose) })),
  };
}
const gain = [0.135, 0.25, 0.42, 0.66, 0.94];
const lengths = [0.36, 0.48, 0.8, 1.04, 1.31, 0.65];
export function spacing(l: Lesson, value: number) {
  return l.skill === 'Phrasing' ? (value === 4 ? 1.3 : value === 5 ? 0.7 : 1) : 1;
}
export function leader(keys: number[], value: number) {
  if (value === 0) return keys[0];
  if (value === 2) return keys.at(-1);
  if (value === 3) return keys[Math.floor(keys.length / 2)];
}
export function label(l: Lesson, value: number) {
  return choices[l.skill][value]!;
}
export function short(l: Lesson, v: number) {
  return label(l, v).split(' · ')[0]!;
}
export function options(l: Lesson) {
  return choices[l.skill].slice(
    0,
    l.skill === 'Voicing' && l.music.steps.some((s) => s.keys.length < 3) ? 3 : undefined
  );
}
export function initialShape(l: Lesson) {
  const values = l.target.slice();
  const changed = values
    .map((v, i) => (v === l.contrast[i] ? -1 : i))
    .filter((i) => i >= 0);
  // Start with a single missing detail. Later studies ask for a longer gesture.
  for (const i of changed.slice(-1 - Math.floor(l.stage / 2))) values[i] = l.contrast[i]!;
  return values;
}
export function focus(l: Lesson, values: number[]) {
  return l.target.findIndex((v, i) => v !== values[i]);
}
export function suggestion(l: Lesson, shape: number[], variant: number) {
  const i = focus(l, shape);
  if (i < 0) return l.listen;
  const music = scoreFor(l, variant);
  return (
    'Try ' +
    label(l, l.target[i]!) +
    ' on ' +
    names(music.steps[i]!.keys, music) +
    ' (group ' +
    (i + 1) +
    '). Listen to the two versions again.'
  );
}
export function reading(l: Lesson, shape: number[], variant = 0, solo = false) {
  const s = scoreFor(l, variant);
  const unit = 60 / s.bpm!;
  let t = 0;
  const clip: ClipNote[] = [];
  for (const [i, { keys }] of s.steps.entries()) {
    const value = shape[i]!;
    for (const pitch of keys) {
      let strength = 0.68,
        duration = 0.76;
      switch (l.skill) {
        case 'Dynamics':
          strength = gain[value]!;
          break;
        case 'Phrasing':
          duration = lengths[value]!;
          break;
        case 'Voicing': {
          const voice = leader(keys, value);
          if (solo && voice !== undefined && pitch !== voice) continue;
          strength = voice === undefined ? 0.46 : pitch === voice ? 0.94 : 0.15;
          break;
        }
        case 'Pedalling': {
          // A duration model for comparison, not a physical damper measurement.
          duration = 0.29;
          if (value === 3) duration = 0.69;
          if (value === 4) duration = 0.45;
          if (value === 1 || value === 2) {
            let end = i + 1;
            while (shape[end] === 2) end++;
            duration =
              end - i + (shape[end] === 4 ? 0.45 : shape[end] === 0 ? -0.04 : 0.04);
          }
          break;
        }
      }
      // Avoid an old sample damping a later strike of the same key.
      const prior = clip.findLast((n) => n.pitch === pitch);
      if (prior && prior.at + prior.duration >= t) prior.duration = t - prior.at - 0.025;
      clip.push({ pitch, at: t, duration: duration * unit, gain: strength });
    }
    t += unit * spacing(l, value);
  }
  return clip;
}

export function pair(l: Lesson, modelFirst: boolean, variant: number) {
  const model = reading(l, l.target, variant),
    other = reading(l, l.contrast, variant);
  const [first, second] = modelFirst ? [model, other] : [other, model];
  const split = Math.max(...first.map((n) => n.at + n.duration)) + 0.76;
  return { notes: [...first, ...second.map((n) => ({ ...n, at: n.at + split }))], split };
}
// Keep the pianist's actual attack times. Never infer loudness or pedal from MIDI.
export function interpret(
  l: Lesson,
  shape: number[],
  variant: number,
  take: Take,
  targets: number[]
) {
  const model = reading(l, shape, variant);
  const guide = scoreFor(l, variant).steps;
  let offset = 0;
  const groups = guide.map(({ keys }) => {
    const start = offset;
    offset += keys.length;
    return model.slice(start, offset);
  });
  const first = guide.map((_, i) => take.notes[targets.indexOf(i)]?.at);
  return take.notes.map((n, k) => {
    const i = targets[k]!;
    const match = groups[i]?.find((m) => m.pitch === n.pitch);
    if (!match || l.skill === 'Phrasing') return n;
    if (l.skill !== 'Pedalling') return { ...n, gain: match.gain };
    const value = shape[i]!;
    let end = i + 1;
    if (value === 1 || value === 2) while (shape[end] === 2) end++;
    const until = first[end] ?? (first.at(-1) ?? 0) + 60 / l.music.bpm!;
    const release =
      value === 0
        ? 0
        : value === 3 || value === 4
          ? match.duration
          : until - n.at + (shape[end] === 4 ? (0.45 * 60) / l.music.bpm! : 0);
    const next = take.notes.slice(k + 1).find((a) => a.pitch === n.pitch);
    return {
      ...n,
      duration: Math.max(
        0.045,
        Math.min(next ? next.at - n.at - 0.02 : Infinity, Math.max(n.duration, release))
      ),
    };
  });
}
export function listeningNote(l: Lesson, take: Take, shape: number[]) {
  if (take.corrections)
    return 'Try the notes again slowly. Listen for the change after the extra note.';
  if (l.skill !== 'Phrasing')
    return {
      Dynamics: 'Listen to the loudness you chose for each note.',
      Voicing: 'Hum the line you brought forward.',
      Pedalling: 'Listen to how long the earlier notes ring.',
    }[l.skill];
  const i = shape.findIndex(
    (v, j) => j < shape.length - 1 && (v === 0 || v === 1 || v === 4 || v === 5)
  );
  if (i < 0)
    return 'Listen to the spaces between notes. Did any unintended gap break the line?';
  const a = take.notes[i],
    b = take.notes[i + 1];
  if (!a || !b) return l.listen;
  const ms = Math.round((b.at - a.at - a.duration) * 1000);
  if (shape[i] === 4 || shape[i] === 5)
    return (
      'After note ' +
      (i + 1) +
      ' the next attack came ' +
      Math.round((b.at - a.at) * 1000) +
      ' ms later. Compare that space with the model.'
    );
  return (
    'After note ' +
    (i + 1) +
    ' there was ' +
    (ms < 0 ? -ms + ' ms of overlap.' : ms + ' ms of space.') +
    ' Listen for a clear breath.'
  );
}
