import type { SessionRow, Settings, SavedPiece } from '../store/types.ts';
import { counts } from '../store/weeks.ts';
import { nodeName } from '../tree.ts';
import { pieceFor } from '../journey/plan.ts';
import { original, isSong, songUrl } from '../song/catalog.ts';
import { isCourse, type CourseId } from '../song/course/plan.ts';
import { pathFor, barLabel, label } from '../song/course/music.ts';
import { barUrl } from '../song/skills/progress.ts';
import { lessonUrl } from '../mastery/skills.ts';
import { outcomeText } from '../daily/coach.ts';
import { areas, parts, bar, type Item, type Visit } from './model.ts';
import { studyItem, titleOf, performanceItem, rehearsalItem } from './studies.ts';
import { observations } from './records.ts';
import { proofHistory } from '../mastery/proof.ts';
import { instruction } from '../song/mastery.ts';

function songItems(
  row: SessionRow,
  ts: number,
  paths: Map<CourseId, ReturnType<typeof pathFor>>
) {
  const { song, daily } = row;
  const work = song?.work ?? daily?.mastery;
  const id = song?.id ?? work?.song ?? original;
  const title = titleOf(id);
  const href = isSong(id) ? songUrl(id) : '#/songs';
  const items: Item[] = [];
  if (song?.course && isSong(id) && isCourse(id)) {
    if (!paths.has(id)) paths.set(id, pathFor(id));
    for (const key of song.course.completed) {
      const task = paths.get(id)!.find((t) => t.key === key);
      items.push({
        ts,
        area: 'songs',
        title,
        detail: parts(
          task
            ? parts(task.chapter.title, barLabel(task), label(task))
            : 'Section completed',
          song.course.compact ? '61-key score' : 'As written'
        ),
        href,
      });
    }
  }
  if (song?.completed.length)
    items.push({
      ts,
      area: 'songs',
      title,
      detail: 'Phrases completed · ' + song.completed.map((n) => n + 1).join(', '),
      href,
    });
  const performance = song?.performance ?? work?.performance;
  if (work || performance?.take.notes.length) {
    items.push({
      ts,
      area: 'songs',
      title,
      detail: parts(
        work?.kind,
        work && 'Phrase ' + (work.phrase + 1),
        work?.helped && 'With help',
        performance?.fromMemory && 'From memory',
        work?.issue && 'Focus on ' + work.issue
      ),
      recording: performance?.take.notes.length ? 'song-' + row.id : undefined,
      href,
      cue: work && !work.passed ? instruction(work) : undefined,
      key: work && ['work', id, work.kind, work.phrase].join('/'),
      check: work && !work.helped ? (work.passed ? 'pass' : 'retry') : undefined,
    });
  }
  return items;
}

export function historyLog(
  settings: Settings,
  rows: readonly SessionRow[],
  pieces: readonly SavedPiece[],
  now: number
) {
  const saved = new Map<string, SavedPiece>(pieces.map((p) => [p.id, p]));
  const paths = new Map<CourseId, ReturnType<typeof pathFor>>();
  const kept = new Set(settings.improv?.kept);
  const visits: Visit[] = [];
  const recordings = new Map<string, Item>();
  const inside = new Set<string>();
  const applied = new Map<string, { start: number; end: number; item: Item }[]>();
  const seen = new Set<string>();
  const proofs = proofHistory(settings, rows, now);
  for (const row of rows) {
    if (row.startTs > now || !counts(row) || seen.has(row.id)) continue;
    seen.add(row.id);
    const { daily, song } = row;
    const finished = row.endTs !== null && row.endTs <= now;
    const ts = finished ? row.endTs! : row.startTs;
    const items = (row.studies ?? [])
      .filter((a) => a.ts <= now)
      .map((a) => {
        const item = studyItem(a, saved, kept);
        if (a.proof && proofs.results.get(a.proof.page.ts) !== a) {
          item.check = undefined;
          item.detail = parts('Practice only', item.detail);
        }
        return item;
      });
    for (const p of song?.recordings ?? [])
      if (p.ts <= now && p.take.notes.length) items.push(performanceItem(p));
    const work = daily?.coach;
    if (daily) {
      if (daily.phrases) {
        const e = daily.performance;
        const take = e?.latest?.notes.length
          ? 'Last'
          : e?.first?.notes.length
            ? 'First'
            : undefined;
        const title = e ? pieceFor(e.skill, e.alternate, e.etude).title : daily.focus;
        items.push({
          ts,
          area: 'daily',
          title: title || 'Daily phrase',
          detail: parts(
            daily.phrases + (daily.phrases === 1 ? ' phrase' : ' phrases'),
            work?.read && 'Read from the staff',
            work?.listened && 'By ear',
            work?.variation && 'Made a variation'
          ),
          recording: take ? 'phrase-' + take + '-' + row.id : undefined,
        });
      }
      const recall = daily.recall;
      if (recall)
        items.push({
          ts,
          area: 'daily',
          title: parts(
            'Recall',
            recall.song
              ? titleOf(recall.song)
              : pieceFor(recall.skill, recall.alternate, recall.etude).title
          ),
          detail: { guided: 'With help', independent: 'From memory', retry: 'Try again' }[
            recall.outcome
          ],
        });
      if (work?.rehearsal && !row.studies?.some((a) => a.rehearsal))
        items.push(rehearsalItem(work.rehearsal, ts));
      if (
        work?.outcome &&
        work.lesson &&
        !items.some((i) => i.area === work.lesson!.track)
      )
        items.push({
          ts,
          area: work.lesson.track,
          title: work.lesson.title,
          detail: outcomeText[work.outcome],
          href: lessonUrl(work.lesson.track, work.lesson.id),
        });
      if (
        work?.outcome &&
        work.tune &&
        !row.studies?.some((a) => a.tune || a.piece || a.stagePiece)
      )
        items.push({
          ts,
          area: work.tune.diploma ? 'diploma' : 'songs',
          title: work.tune.title,
          detail: outcomeText[work.outcome],
        });
      for (const area of ['technique', 'musicality'] as const) {
        const done = work?.[area];
        if (done && !items.some((i) => i.area === area))
          items.push({ ts, area, title: done.title, href: lessonUrl(area, done.id) });
      }
      if (work?.applied) {
        const { point, tracks } = work.applied;
        const href = barUrl(point);
        for (const track of tracks) {
          const item: Item = {
            ts,
            area: track,
            also: ['songs'],
            title: titleOf(point.song),
            detail: parts(bar(point.bar), 'Applied in a piece'),
            href,
          };
          items.push(item);
          const key = track + href;
          const ranges = applied.get(key) ?? [];
          ranges.push({
            start: row.startTs,
            end: row.endTs ?? row.studies?.at(-1)?.ts ?? row.startTs + daily.activeMs,
            item,
          });
          applied.set(key, ranges);
        }
      }
    }
    if (song || daily?.mastery) items.push(...songItems(row, ts, paths));
    if (row.reps > 0) {
      const deck = row.nodeIds[0];
      items.push({
        ts,
        area: 'drills',
        drillSession: row.id,
        title: row.nodeIds.map(nodeName).join(' · ') || 'Piano drills',
        detail: row.correct + ' of ' + row.reps + ' correct',
        href: deck ? '#/free?deck=' + encodeURIComponent(deck) : '#/free',
      });
    }
    if (!items.length) continue;
    if (daily)
      for (const i of items)
        if (i.area !== 'daily') i.also = [...(i.also ?? []), 'daily'];
    for (const i of items) {
      if (i.recording) recordings.set(i.recording, i);
      if (i.area === 'theory') inside.add(i.ts + '/' + i.key);
    }
    const title = daily
      ? parts('Daily practice', daily.focus)
      : song
        ? titleOf(song.id)
        : items[0]!.title;
    visits.push({
      id: 'session/' + row.id,
      ts: row.startTs,
      title,
      minutes: row.durationMin,
      items,
      summary: daily?.takeaway,
    });
  }
  let seq = 0;
  for (const i of observations(settings, kept, recordings)) {
    if (!Number.isFinite(i.ts) || i.ts > now) continue;
    if (
      i.area !== 'notes' &&
      !i.also?.includes('notes') &&
      i.recording &&
      recordings.has(i.recording)
    )
      continue;
    if (i.area === 'theory' && inside.has(i.ts + '/' + i.key)) continue;
    if (i.recording && !recordings.has(i.recording)) {
      if (
        i.area === 'notes' ||
        i.area === 'diploma' ||
        (i.area === 'performance' && i.also?.includes('notes'))
      )
        i.recording = undefined;
      else recordings.set(i.recording, i);
    }
    const link =
      i.href &&
      applied.get(i.area + i.href)?.find((r) => i.ts >= r.start && i.ts <= r.end);
    if (link) {
      link.item.detail = i.detail;
      continue;
    }
    visits.push({
      id: 'record/' + i.ts + '/' + seq++,
      ts: i.ts,
      title: i.title || areas[i.area],
      items: [i],
    });
  }
  return visits.sort((a, b) => b.ts - a.ts);
}
