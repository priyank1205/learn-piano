import { isSong } from '../song/catalog.ts';
import type { Tone } from '../song/skills/bar.ts';
import { barUrl, linkedBar, type Place } from '../song/skills/progress.ts';
import { byId, lessons, url, type Lesson } from './course.ts';

// Use the written attacks within one hand. A big distance between hands
// isn't a leap and two hands playing together don't imply a double note.
function movement(notes: Tone[], side: 'left' | 'right') {
  const times = new Map<number, number[]>();
  for (const n of notes) {
    if (n.side !== side) continue;
    const keys = times.get(n.at) ?? [];
    keys.push(n.pitch);
    times.set(n.at, keys);
  }
  const shapes = Array.from(times)
    .sort((a, b) => a[0] - b[0])
    .map(([, keys]) => keys.sort((a, b) => a - b));
  let repeated = 1,
    octaves = 0,
    thirds = 0,
    sixths = 0,
    chords = 0,
    leaps = 0;
  for (const [i, keys] of shapes.entries()) {
    const last = shapes[i - 1];
    if (keys.length === 1 && last?.length === 1 && keys[0] === last[0]) {
      if (++repeated >= 4) return 'relay';
    } else repeated = 1;
    if (keys.length === 2) {
      const width = keys[1]! - keys[0]!;
      if (width === 12 && ++octaves >= 3) return 'octave-line';
      if ((width === 3 || width === 4) && ++thirds >= 3) return 'third-shift';
      if ((width === 8 || width === 9) && ++sixths >= 3) return 'sixth-chain';
    }
    if (side === 'left' && last && Math.abs(keys[0]! - last[0]!) >= 12) {
      if (keys.length >= 3) return 'stride-shell';
      if (++leaps >= 2) return 'sight-land';
    }
    if (keys.length >= 3 && ++chords >= 3) return 'chord-return';
  }
}

// The curated examples have a specific musical goal, even if several
// other patterns are also present in that bar.
export function studyForBar(place: Place, notes: Tone[]) {
  if (!place.full || !notes.length) return;
  const match = lessons.find(
    (l) =>
      l.studio?.stage === 2 &&
      l.studio.unit.project.song === place.song &&
      l.studio.unit.project.bar === place.bar
  );
  if (match)
    return { lesson: match, place: { ...place, side: match.studio!.unit.project.side } };
  const sides: Tone['side'][] =
    place.side === 'left' ? ['left', 'right'] : ['right', 'left'];
  for (const side of sides) {
    const lesson = byId(movement(notes, side));
    if (lesson) return { lesson, place: { ...place, side } };
  }
}

export function fromBar(lesson: Lesson, place?: Place) {
  return url(lesson) + (place ? '&' + barUrl(place).split('?')[1] : '');
}
export function sourceBar(query: URLSearchParams) {
  const id = query.get('piece');
  if (!isSong(id)) return;
  const place = linkedBar(id, query);
  return place?.full ? place : undefined;
}

export function prepReturn(lesson: Lesson, query: URLSearchParams) {
  const target = byId(query.get('prepareFor'));
  if (target?.studio?.unit.prepare !== lesson.id) return;
  return { title: target.title, href: fromBar(target, sourceBar(query)) };
}
