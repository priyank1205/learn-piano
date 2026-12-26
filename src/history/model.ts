import type { Course } from '../curriculum/entry.ts';
import type { Take } from '../daily/music.ts';
import { dayStart, daysBetween } from '../store/weeks.ts';

export const areas = {
  daily: 'Daily practice',
  path: 'Piano path',
  songs: 'Pieces & tunes',
  technique: 'Technique',
  reading: 'Sight-reading',
  ear: 'Ear training',
  theory: 'Music theory',
  improv: 'Improvisation',
  musicality: 'Musicality',
  drills: 'Drills',
  assessments: 'Checks & exams',
  performance: 'Performance',
  diploma: 'Diploma',
  ensemble: 'Ensemble',
  artistry: 'Artistry',
  musicianship: 'Musicianship',
  notes: 'Feedback & notes',
} satisfies Record<Course, string> & Record<string, string>;
export type Area = keyof typeof areas;
export type Item = {
  ts: number;
  area: Area;
  also?: Area[];
  title: string;
  detail?: string;
  note?: string;
  flagged?: boolean;
  drillSession?: string;
  href?: string;
  // Optional recording id from the portfolio, or a take held only in a check.
  recording?: string;
  take?: Take;
  // Only comparable checks share a key. Help and preparation never clear a miss.
  key?: string;
  check?: 'pass' | 'retry';
  cue?: string;
  // A like-for-like measurement, never a blended score across activities.
  measure?: { id: string; accuracy: number; bpm: number };
};

export type Visit = {
  id: string;
  ts: number;
  title: string;
  minutes?: number; // Only session rows own time. Notes and separate checks never add it twice.
  items: Item[];
  summary?: string;
};
export const pct = (n: number) => Math.round(n * 100) + '%';
export const parts = (...xs: (string | undefined | false)[]) =>
  xs.filter(Boolean).join(' · ');
export const bar = (n?: number) => (n !== undefined ? 'Bar ' + n : undefined);
export const portfolio = (id: string) => '#/portfolio?take=' + encodeURIComponent(id);
export const source = (s: string) =>
  s === 'midi'
    ? 'MIDI'
    : s === 'screen'
      ? 'On screen'
      : s === 'self'
        ? 'Your note'
        : s === 'teacher'
          ? 'Teacher'
          : s === 'listener'
            ? 'Listener'
            : s;
export function duration(minutes: number) {
  if (minutes > 0 && minutes < 0.5) return '<1 min';
  const m = Math.round(minutes);
  if (m < 60) return m + ' min';
  return Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '');
}

export function totals(visits: readonly Visit[]) {
  const sessions = visits.filter((v) => v.minutes !== undefined);
  return {
    sessions: sessions.length,
    days: new Set(sessions.map((v) => dayStart(v.ts))).size,
    minutes: sessions.reduce((sum, v) => sum + v.minutes!, 0),
  };
}

export type Period = 7 | 30 | 'all';
export function inPeriod(
  visits: readonly Visit[],
  now: number,
  period: Period,
  previous = false
) {
  return visits.filter((v) => {
    if (v.ts > now) return false;
    if (period === 'all') return !previous;
    const age = daysBetween(v.ts, now);
    return previous ? age >= period && age < period * 2 : age < period;
  });
}

// Support unaccented searches for repertoire such as Für Elise.
function plain(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}
export type Filter = {
  area: Area | '';
  query: string;
  day?: number;
  type: 'all' | 'listen' | 'revisit' | 'passed';
};
export function filterLog(
  visits: readonly Visit[],
  filter: Filter,
  open: ReadonlySet<Item>
) {
  const terms = plain(filter.query.trim()).split(/\s+/);
  return visits.flatMap((v) => {
    if (filter.day !== undefined && dayStart(v.ts) !== filter.day) return [];
    const items = v.items.filter((i) => {
      if (filter.area && filter.area !== i.area && !i.also?.includes(filter.area))
        return false;
      if (filter.type === 'listen' && !i.recording && !i.take?.notes.length) return false;
      if (filter.type === 'passed' && i.check !== 'pass') return false;
      if (filter.type === 'revisit' && !open.has(i)) return false;
      if (!filter.query.trim()) return true;
      const text = plain(
        parts(
          v.title,
          v.summary,
          areas[i.area],
          i.also?.map((a) => areas[a]).join(' '),
          i.title,
          i.detail,
          i.note,
          i.cue
        )
      );
      return terms.every((t) => text.includes(t));
    });
    return items.length ? [{ ...v, items }] : [];
  });
}

export function evidence(visits: readonly Visit[]) {
  const latest = new Map<string, Item>();
  const firstPass = new Map<string, Item>();
  const recovered = new Map<Item, Item>();
  const first = new Map<string, Item>();
  const comparisons = new Map<Item, Item>();
  const items = visits.flatMap((v) => v.items).sort((a, b) => a.ts - b.ts);
  for (const item of items) {
    if (item.key && item.check) {
      const prior = latest.get(item.key);
      if (item.check === 'pass' && prior?.check === 'retry') recovered.set(item, prior);
      if (item.check === 'pass' && !firstPass.has(item.key))
        firstPass.set(item.key, item);
      latest.set(item.key, item);
    }
    if (item.measure) {
      const prev = first.get(item.measure.id);
      if (!prev) first.set(item.measure.id, item);
      else if (daysBetween(prev.ts, item.ts) > 0) comparisons.set(item, prev);
    }
  }
  const open = new Set([...latest.values()].filter((i) => i.check === 'retry'));
  for (const item of items) if (item.flagged) open.add(item);
  return { open, recovered, comparisons, firstPass };
}
