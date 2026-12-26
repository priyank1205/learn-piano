import { entryFor } from '../curriculum/entry.ts';
import { familiar } from '../exam/draw.ts';
import { pageOf, type Engraved } from '../lesson/score.ts';
import { levels, readingPlan } from '../reading/levels.ts';
import { arrangement, compose, newPage, type Page } from '../reading/music.ts';
import { isSong, piece, songIds } from '../song/catalog.ts';
import { isCourse, type CourseId } from '../song/course/plan.ts';
import type { SessionRow, Settings } from '../store/types.ts';
import { attempts, key, phrases, type Source } from './plan.ts';

export function sources(settings: Settings, rows: readonly SessionRow[], now: number) {
  const used = familiar(rows, settings);
  const titles = new Set(attempts(settings.independent).map((x) => key(x.source.title)));
  for (const id of used) if (isSong(id)) titles.add(key(work(id)));
  const works = songIds
    .filter(isCourse)
    .filter((id) => !used.has(id) && !titles.has(key(work(id))))
    .sort(
      (a, b) =>
        (piece(a).stage ?? 0) - (piece(b).stage ?? 0) ||
        piece(a).title.localeCompare(piece(b).title)
    );
  const seen = new Set(phrases(settings.independent));
  for (const row of rows)
    for (const a of row.studies ?? []) {
      if (a.reading) seen.add(a.reading.phrase);
      if (a.exam?.paper === 'reading') seen.add(a.exam.item);
    }
  const next = readingPlan(rows, now, entryFor(settings, 'reading')).next.index;
  return { works, titles, seen, next };
}
export function work(id: Parameters<typeof piece>[0]) {
  const song = piece(id);
  return [song.composer, song.title].filter(Boolean).join(' · ');
}
export function drawPage(index: number, seen: Set<string>): Source | undefined {
  const level = levels[index]!;
  const { seed, phrase, key } = newPage(level, seen);
  if (seen.has(phrase)) return;
  return {
    kind: 'page',
    seed,
    phrase,
    level: level.id,
    title: key + ' · ' + level.bars + ' bars',
  };
}
export function plain(page: Page) {
  return arrangement({
    ...page,
    marks: page.marks.map((m) => ({ ...m, hint: undefined, fingers: undefined })),
  });
}
export function study(source: Extract<Source, { kind: 'page' }>) {
  const level = levels.find((l) => l.id === source.level);
  if (!level) return;
  const page = compose(level, source.seed);
  if (page.phrase === source.phrase) return plain(page);
}
// A sheet has one key signature. Start a new system at each key change.
export function systems(id: CourseId, score: Engraved, bars?: [number, number]) {
  const max = score.first + score.bars;
  const excerpt = bars && bars[0] >= score.first && bars[1] < max ? bars : undefined;
  const first = excerpt?.[0] ?? score.first;
  const end = excerpt ? excerpt[1] + 1 : max;
  const cuts = [
    first,
    ...new Set(score.keys.map((k) => k[0]).filter((n) => n > first && n < end)),
    end,
  ];
  return cuts
    .slice(0, -1)
    .map((start, i) => plain(pageOf(id, start, cuts[i + 1]! - 1, work(id), score)));
}
