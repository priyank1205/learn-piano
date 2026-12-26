import { tempo, type Passage, type Take } from './music.ts';

// A single melodic line can overlap at releases, but two keys struck
// together cannot stand in for two successive changes.
export function usable(take: Take, end = Infinity) {
  if (typeof take?.screen !== 'boolean' || !Array.isArray(take.notes)) return false;
  if (
    [take.timed, take.unreliable, take.matched].some(
      (flag) => flag !== undefined && typeof flag !== 'boolean'
    )
  )
    return false;
  if (!take.notes.length || take.notes.length > 96) return false;
  if (take.rhythm !== undefined && (!Number.isFinite(take.rhythm) || take.rhythm < 0))
    return false;
  if (
    take.change !== undefined &&
    (!Number.isInteger(take.change) || take.change < 1 || take.change > take.notes.length)
  )
    return false;
  let last = -1;
  for (const n of take.notes) {
    if (
      !n ||
      !Number.isInteger(n.pitch) ||
      n.pitch < 21 ||
      n.pitch > 108 ||
      (n.gain !== undefined && (!Number.isFinite(n.gain) || n.gain <= 0 || n.gain > 1)) ||
      !Number.isFinite(n.at) ||
      n.at < 0 ||
      n.at <= last ||
      n.at >= end ||
      !Number.isFinite(n.duration) ||
      n.duration <= 0 ||
      !Number.isFinite(n.at + n.duration) ||
      n.at + n.duration > end + 1e-8
    )
      return false;
    last = n.at;
  }
  return true;
}

const retry = {
  ok: false,
  text: 'I couldn’t separate the notes. Try one key at a time in a fresh take.',
};

// Pitch practice is also available on screen. Independent evidence and
// expressive timing are checked separately by the project.
export function exact(p: Passage, take: Take) {
  if (!usable(take) || take.timed) return retry;
  if (take.notes.length !== p.target.length)
    return {
      ok: false,
      text: 'Play exactly ' + p.target.length + ' notes, one per change.',
    };
  const i = take.notes.findIndex((n, j) => n.pitch !== p.target[j]);
  if (i >= 0) {
    const octave = (take.notes[i]!.pitch - p.target[i]!) % 12 === 0;
    return {
      ok: false,
      text:
        'Change ' +
        (i + 1) +
        ' · ' +
        (octave
          ? 'Right note name. Check the octave.'
          : 'Sing the line up to this note, then find it on the keyboard.'),
    };
  }
  if (take.matched === false) return retry;
  return { ok: true, text: 'Every note is in the right octave and order.' };
}

// Use the same 0.18-beat anticipation as outline() so the creative task
// checks the very notes that landed on the changes. Keep passing notes
// between clear arrivals and leave the last arrival as the actual ending.
export function pulseCheck(p: Passage, take: Take) {
  if (take?.timed !== true)
    return { ok: false, text: 'Try your line live with the backing.' };
  if (take.unreliable)
    return {
      ok: false,
      text: 'Timing was unavailable. Reconnect your keyboard and play again.',
    };
  if (!usable(take, (p.length * 60) / tempo)) return retry;
  const beats = take.notes.map((n) => (n.at * tempo) / 60);
  let cursor = 0;
  for (const [i, start] of p.starts.entries()) {
    while (cursor < beats.length && beats[cursor]! < start - 0.18) cursor++;
    const limit = start + 0.18;
    if (cursor === beats.length || beats[cursor]! > limit)
      return {
        ok: false,
        text: 'Tap with the backing at change ' + (i + 1) + ', then add the note.',
      };
    cursor++;
    if (cursor < beats.length && beats[cursor]! <= limit)
      return {
        ok: false,
        text: 'Give change ' + (i + 1) + ' one clear note. Add fills between changes.',
      };
  }
  if (cursor < beats.length)
    return { ok: false, text: 'Let the final change be your last note.' };
  return { ok: true, text: 'You landed on every change with the backing.' };
}
