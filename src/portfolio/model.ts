import { byId as musicById, url as musicUrl } from '../musicality/course.ts';
import { versions, versionId } from '../musicality/plan.ts';
import { interpret, reading, listeningNote } from '../musicality/music.ts';
import {
  byId as techniqueById,
  detail as techniqueDetail,
  url as techniqueUrl,
} from '../technique/course.ts';
import { sample as techniqueSample } from '../technique/music.ts';
import { sameConditions, selectionKey } from './focus.ts';
import { clipLength, demonstration, type Take } from '../daily/music.ts';
import type { ClipNote } from '../audio/index.ts';
import { piece, original, type SongId } from '../song/catalog.ts';
import { passage as assignedMusic } from '../song/mastery.ts';
import { barOf, finale, score } from '../song/score.ts';
import { courses, isCourse } from '../song/course/plan.ts';
import { hands, barLabel, passage, performanceClip } from '../song/course/music.ts';
import { recordings, pieceFor } from '../journey/plan.ts';
import { observe } from '../improv/take.ts';
import { improvTakes } from '../improv/path.ts';
import { byId, lessonUrl } from '../improv/lessons.ts';
import { clip as improvClip, score as improvScore } from '../improv/score.ts';
import type { Settings, SessionRow } from '../store/types.ts';
import type { Selection, Performance, Trace, Change, Fault } from './capture.ts';

export type Entry = {
  id: string;
  ts: number;
  source: Performance['source'];
  group: string;
  kind: 'piece' | 'daily' | 'improv' | 'technique' | 'musicality';
  title: string;
  subtitle: string;
  take: Take;
  bpm?: number;
  timed: boolean;
  memory?: boolean;
  recital?: Performance['recital'];
  pedal?: Performance['pedal'];
  selection?: Selection;
  trace?: Trace;
  example?: ClipNote[];
  tip?: string;
  observation?: string;
  release?: { matched: number; total: number };
  url?: string;
};
export function countBars(song: SongId, full: boolean) {
  return full && isCourse(song) ? courses[song].bars : piece(song).bars.length;
}
export function firstBar(song: SongId): Selection {
  return { song, from: 1, to: 1, compact: true, full: isCourse(song), part: 'right' };
}
export function edition(s: Selection) {
  return !s.full ? '8-bar version' : s.compact ? '61-key score' : 'As written';
}
export function selectionName(s: Selection) {
  return (
    (s.from === 1 && s.to === countBars(s.song, s.full) ? 'Whole piece' : barLabel(s)) +
    ' · ' +
    hands[s.part] +
    ' · ' +
    edition(s)
  );
}
export function defaultTempo(s: Selection) {
  return s.full && isCourse(s.song)
    ? Math.round(courses[s.song].tempo * 0.55)
    : Math.round(piece(s.song).tempo * 0.75);
}
export type Material = {
  steps: (Change & {
    held: number[];
    left: number[];
    right: number[];
    rightFinger?: number;
  })[];
  example: ClipNote[];
  beats: number;
  meter: number;
  pickup: number;
};
export function material(s: Selection, bpm = defaultTempo(s)): Material {
  if (s.full && isCourse(s.song)) {
    const m = passage(s.song, s, s.part, s.compact);
    return {
      steps: m.steps,
      example: performanceClip(m, bpm),
      beats: m.beats,
      meter: m.meter,
      pickup: m.pickup,
    };
  }
  const full = score(finale, s.song).filter(
    (step) => barOf(step) + 1 >= s.from && barOf(step) + 1 <= s.to
  );
  const meter = piece(s.song).meter;
  const example: ClipNote[] = [];
  const start = s.part === 'left' ? (s.from - 1) * meter : full[0]!.at;
  const unit = 60 / bpm;
  const steps = full.flatMap((step) => {
    const at = step.at - start;
    const keys: number[] = [];
    if (s.part !== 'right' && step.left !== undefined) {
      keys.push(step.left);
      example.push({
        pitch: step.left,
        at: at * unit,
        duration: step.leftDuration! * unit * 0.95,
        gain: 0.7,
      });
    }
    if (s.part !== 'left' && step.right !== undefined) {
      keys.push(step.right);
      example.push({
        pitch: step.right,
        at: at * unit,
        duration: step.duration * unit * 0.95,
      });
    }
    return keys.length
      ? [
          {
            at,
            bar: barOf(step) + 1,
            keys,
            held: [],
            rightFinger: step.rightFinger,
            right: s.part === 'left' || step.right === undefined ? [] : [step.right],
            left: s.part === 'right' || step.left === undefined ? [] : [step.left],
          },
        ]
      : [];
  });
  return {
    steps,
    example,
    beats: full.at(-1)!.at + full.at(-1)!.duration - start,
    meter,
    pickup: Math.max(0, -start),
  };
}

type Saved = Omit<Performance, 'trace'> & { trace?: Trace; memory?: boolean };
export function entry(p: Saved): Entry {
  return {
    ...p,
    kind: 'piece',
    title: piece(p.selection.song).title,
    subtitle:
      (p.recital
        ? (p.livePreparation ? 'Live preparation · ' : 'Mock recital · ') +
          (p.recital === 'audience' ? 'With a listener' : 'Solo') +
          ' · '
        : '') + selectionName(p.selection),
    group: selectionKey(p.selection),
  };
}

export function archive(settings: Settings, rows: readonly SessionRow[]): Entry[] {
  const items: Entry[] = (settings.portfolio?.sketches ?? []).map(entry);
  for (const v of versions(settings, rows)) {
    const l = musicById(v.id)!;
    items.push({
      kind: 'musicality',
      id: versionId(v),
      ts: v.ts,
      source: v.source,
      group: 'musicality/' + l.id,
      title: l.title,
      subtitle:
        'Musicality · ' +
        l.skill +
        (l.skill === 'Phrasing' ? ' · Your timing' : ' · Edited sound'),
      take: { ...v.take, notes: interpret(l, v.shape, 0, v.take, v.targets) },
      timed: false,
      example: reading(l, l.target),
      observation: listeningNote(l, v.take, v.shape),
      tip: l.listen,
      url: musicUrl(l),
    });
  }
  for (const r of rows) {
    for (const p of r.song?.recordings ?? []) items.push(entry(p));
    for (const study of r.studies ?? []) {
      if (study.performance) items.push(entry(study.performance));
      const t = study.technique;
      if (!t) continue;
      const lesson = techniqueById(t.lesson);
      if (!lesson) continue;
      items.push({
        id: 'tech-' + study.ts,
        ts: study.ts,
        kind: 'technique',
        source: 'midi',
        group: study.key,
        title: lesson.title,
        subtitle: 'Technique · ' + techniqueDetail(lesson),
        take: t.take,
        bpm: study.bpm,
        timed: study.mode === 'timed',
        trace: {
          changes: lesson.exercise.steps.length,
          onTime: t.onTime,
          bars: [],
          faults: [],
        },
        release: t.release,
        example: techniqueSample(lesson.exercise, study.bpm ?? 60),
        observation: t.ease === 'easy' ? t.message : 'You stopped to rest.',
        tip:
          t.ease === 'easy'
            ? lesson.check
            : 'Wait until you feel comfortable before playing again.',
        url: techniqueUrl(lesson),
      });
    }
    const task = r.song?.work ?? r.daily?.mastery;
    const result = r.song?.performance ?? task?.performance;
    if (!result?.take.notes.length) continue;
    const song = r.song?.id ?? task?.song ?? original;
    const steps = task ? assignedMusic({ ...task, song }) : score(finale, song);
    const whole = score(finale, song);
    const extra = task?.trouble ?? result.trouble;
    // Old backups may have one known trouble spot but no attack-to-bar map.
    const faults: Fault[] = [];
    if (extra !== undefined && whole[extra]) {
      const t = whole[extra]!;
      const issue = task?.issue ?? result.issue;
      if (issue !== 'help' && issue !== 'slow')
        faults.push({
          bar: barOf(t) + 1,
          step: extra - whole.findIndex((s) => barOf(s) === barOf(t)) + 1,
          kind:
            issue === 'pause'
              ? 'gap'
              : issue === 'early' || issue === 'late' || issue === 'short'
                ? issue
                : 'wrong',
          expected: t.keys,
        });
    }
    const trace = result.trace ?? {
      bars: [],
      changes: steps.length,
      onTime: result.onTime,
      faults,
    };
    if (
      !result.trace &&
      !result.take.corrections &&
      !result.timed &&
      result.take.notes.length === steps.reduce((sum, t) => sum + t.keys.length, 0)
    ) {
      const bars = steps.flatMap((s) => s.keys.map(() => barOf(s) + 1));
      // Only map the old take if each chord matches, irrespective of attack order.
      let cursor = 0;
      if (
        steps.every((s) => {
          const played = result.take.notes
            .slice(cursor, cursor + s.keys.length)
            .map((n) => n.pitch);
          cursor += s.keys.length;
          return s.keys.every((k) => played.includes(k));
        })
      )
        trace.bars = bars;
    }
    items.push(
      entry({
        id: 'song-' + r.id,
        ts: r.endTs ?? r.startTs,
        source: 'midi',
        selection: {
          song,
          from: barOf(steps[0]!) + 1,
          to: barOf(steps.at(-1)!) + 1,
          part: 'together',
          compact: true,
          full: false,
        },
        take: result.take,
        bpm: task?.bpm ?? r.song!.bpm,
        timed: result.timed,
        trace,
        memory: result.fromMemory,
      })
    );
  }
  for (const r of recordings(rows)) {
    const phrase = pieceFor(r.skill, r.alternate, r.etude);
    for (const [label, take] of [
      ['First', r.first],
      ['Last', r.latest],
    ] as const) {
      if (!take?.notes.length) continue;
      items.push({
        id: 'phrase-' + label + '-' + r.id,
        ts: r.ts,
        kind: 'daily',
        source: 'midi',
        timed: false,
        group: 'daily/' + r.skill + '/' + (r.etude ?? r.alternate),
        title: phrase.title,
        subtitle: 'Daily phrase · ' + label + ' take',
        take,
        example: demonstration(phrase.cues, 68),
        tip: phrase.tip,
        url: '#/daily',
      });
    }
  }
  const improvisations = improvTakes(settings.improv, rows);
  for (const t of improvisations) {
    const s = t.setup;
    const lesson = byId(s.id);
    if (!lesson) continue;
    const backing = improvScore(s);
    const meter = backing.meter;
    const notes = improvClip(t.notes, s.tempo, 0, s.bars * meter);
    if (!notes.length) continue;
    const feedback = observe(
      t,
      backing,
      improvisations.filter((p) => p.setup.id === s.id && p.source === t.source),
      settings.splitPoint
    );
    items.push({
      id: 'improv-' + t.ts,
      ts: t.ts,
      source: t.source,
      kind: 'improv',
      title: lesson.title,
      subtitle: 'Improvisation · ' + s.key + ' · ' + s.bars + ' bars',
      group: [
        'improv',
        s.id,
        s.key,
        s.groove,
        s.bars,
        s.variant,
        JSON.stringify(s.draft),
      ].join('/'),
      take: {
        notes,
        spanMs: clipLength(notes) * 1000,
        assisted: s.lights,
        corrections: 0,
      },
      timed: false,
      bpm: s.tempo,
      observation: feedback.fact,
      tip: feedback.suggestion ?? lesson.question,
      url: lessonUrl(s.id),
    });
  }
  return items
    .filter((e) => e.take.notes.length > 0)
    .sort(
      (a, b) =>
        b.ts - a.ts ||
        Number(b.id.startsWith('phrase-Last')) - Number(a.id.startsWith('phrase-Last'))
    );
}
export function earlier(items: Entry[], current: Entry) {
  return items
    .slice(items.indexOf(current) + 1)
    .filter((e) => e.group === current.group && e.source === current.source);
}
export function baseline(choices: Entry[], current: Entry) {
  const comparable = choices.filter((e) => sameConditions(e, current));
  const pool = comparable.length ? comparable : choices;
  return (
    pool.find(
      (e) => new Date(e.ts).toDateString() !== new Date(current.ts).toDateString()
    ) ?? pool[0]
  );
}
export function canSlice(e: Entry) {
  return !!e.selection && e.trace?.bars.length === e.take.notes.length;
}
export function excerpt(e: Entry, bar?: number): ClipNote[] {
  const notes = e.take.notes;
  if (!bar) return notes;
  if (!canSlice(e)) return [];
  const slice = notes.filter((_, i) => e.trace!.bars[i] === bar);
  const first = slice[0]?.at ?? 0;
  const end = notes.find((_, i) => e.trace!.bars[i]! > bar)?.at ?? Infinity;
  return slice.map((n) => ({
    ...n,
    at: n.at - first,
    duration: Math.max(0.045, Math.min(n.duration, end - n.at)),
  }));
}
export function dateLabel(ts: number) {
  return new Date(ts).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });
}
export function timestamp(seconds: number) {
  if (seconds > 0 && seconds < 1) return '<1s';
  return (
    Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
  );
}
