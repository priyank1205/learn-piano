import { isStageSong, stagePieceUrl } from '../curriculum/stagePiece.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import { lessons } from '../ear/lessons.ts';
import { pieceUrl } from '../lesson/pieces/index.ts';
import { levels } from '../reading/levels.ts';
import { piece } from '../song/catalog.ts';
import { byId } from '../technique/course.ts';
import { build, handLabel, patternId, pretty, type Hand } from '../technique/music.ts';
import { techniqueLesson } from '../teaching/technique.ts';
import { blueprintOf, patterns } from './draw.ts';
import type { Paper } from './plan.ts';

// Work from the published syllabus only. Opening a guide must never draw a paper.
export function techniquePrep(stage: string) {
  const pools = blueprintOf(stage).technique;
  if (!pools.length) {
    const first = stage === syllabus[0]!.id;
    return patterns[first ? 0 : 1]!.map(([title, exercise], index) => {
      const left = exercise.hand === 'Left';
      const lesson = byId(left ? 'five-left' : first ? 'walking' : 'five-right')!;
      const cue = left
        ? 'Find C one octave below middle C. Rest your left little finger there.'
        : 'Rest your right thumb on middle C. Let one finger cover each white key.';
      return {
        id: String(index),
        label: title + ' · ' + handLabel(exercise.hand),
        cue,
        bpm: exercise.bpm!,
        build: () => ({
          ...techniqueLesson(lesson, exercise, exercise.bpm!),
          title,
          action: cue,
          listen:
            index >= 2 && !first ? 'Notice where the fingers skip a key.' : lesson.focus,
          apply: 'Try the same motion without the lights. Count one beat per note.',
        }),
      };
    });
  }
  return pools.flatMap((pool) =>
    pool.roots.split(' ').flatMap((root) =>
      pool.hands.map((hand: Hand) => {
        const id = patternId({ ...pool, root, hand });
        return {
          id,
          label: pretty(root) + ' ' + pool.family.toLowerCase() + ' · ' + handLabel(hand),
          bpm: pool.bpm,
          cue:
            pool.octaves === 2
              ? 'Join two octaves without losing a beat at the crossing.'
              : 'Find the thumb turn before playing the whole pattern.',
          build: () =>
            techniqueLesson(
              byId(id)!,
              build({ ...pool, root, hand }, pool.bpm),
              pool.bpm
            ),
        };
      })
    )
  );
}

export function prepLinks(stage: string, kind: Exclude<Paper, 'technique'>) {
  const blueprint = blueprintOf(stage);
  if (kind === 'ear')
    return blueprint.ear.ids.map((id) => {
      const l = lessons.find((l) => l.id === id)!;
      return { title: l.title, href: '#/ear?lesson=' + id, cue: l.cue };
    });
  if (kind === 'reading')
    return blueprint.reading.map((id) => {
      const l = levels.find((l) => l.id === id)!;
      return { title: l.title, href: '#/reading?level=' + id, cue: l.tip };
    });
  const id = syllabus.find((s) => s.id === stage)!.pieces[0]!;
  return [
    {
      title: piece(id).title,
      href: isStageSong(id) ? stagePieceUrl(id) : pieceUrl(id),
      cue:
        'Use a familiar piece. Scan ' +
        blueprint.bars +
        ' bars, find the largest move and count in. Play through once without stopping.',
    },
  ];
}
