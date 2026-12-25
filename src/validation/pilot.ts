import type { Settings, SessionRow } from '../store/types.ts';
import { daysBetween } from '../store/weeks.ts';
import {
  checkHistory,
  flowText,
  meets,
  practiceBetween,
  readingPair,
  recallText,
  reliable,
  targets,
  type Check,
  type Flow,
  type Method,
  type Recall,
} from './plan.ts';
import { unblind } from './review.ts';

export const profiles = {
  beginner: 'Beginner',
  returning: 'Returning player',
  advanced: 'Advanced pianist',
};
export const outside = {
  unknown: 'Not reported',
  none: 'App only',
  solo: 'Other practice',
  lessons: 'Lessons or coaching',
};
export interface Panel {
  id: string;
  profile: keyof typeof profiles;
  stage: number;
  method: Method;
}
type Mark = { flow: Flow; accuracy?: number; pulse?: number; secure?: boolean };
export interface Report extends Panel {
  version: 1;
  start: Mark;
  follow?: {
    days: number;
    other: keyof typeof outside;
    final: Mark;
    practice: ReturnType<typeof practiceBetween>;
    sameSetup?: boolean;
    recall: Recall;
    cold?: number;
    listener?: ReturnType<typeof unblind>;
    reading?: { start: number; final: number };
  };
}
function mark(c: Check): Mark {
  const m = c.measured;
  return m
    ? { flow: c.flow, accuracy: m.accuracy, pulse: m.pulse, secure: meets(m) }
    : { flow: c.flow };
}
// Always use the first eligible return, including a late or disappointing one.
export function reportFor(
  panel: Panel,
  settings: Settings,
  rows: readonly SessionRow[],
  now: number,
  other: keyof typeof outside
): Report | undefined {
  const target = targets[panel.stage]!;
  const {
    history: [first, last],
  } = checkHistory(settings.validation, target, panel.method, now);
  if (!first) return;
  const report: Report = { ...panel, version: 1, start: mark(first) };
  if (last) {
    const v = settings.validation?.feedback?.[last.id];
    report.follow = {
      days: daysBetween(first.ts, last.ts),
      other,
      final: mark(last),
      practice: practiceBetween(rows, first.ts, last.ts),
      recall: last.recall ?? 'skip',
      cold: last.memory?.accuracy,
      sameSetup:
        first.measured && last.measured && reliable(first.measured, last.measured),
      listener: v && v.pair === last.id ? unblind(v, last.reverse) : undefined,
      reading: readingPair(panel.stage, rows, now, first, last),
    };
  }
  return report;
}

const keys = (value: unknown, fields: string) =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  Object.keys(value).every((k) => fields.split(' ').includes(k));
const integer = (v: number, lo = 0, hi = 1000000) =>
  Number.isInteger(v) && v >= lo && v <= hi;
const unit = (v: unknown) => typeof v === 'number' && v >= 0 && v <= 1;
const choice = (v: unknown, options: object) =>
  typeof v === 'string' && Object.hasOwn(options, v);
function validMark(m: Mark, midi: boolean) {
  if (!keys(m, midi ? 'flow accuracy pulse secure' : 'flow') || !choice(m.flow, flowText))
    return false;
  return (
    !midi ||
    (unit(m.accuracy) &&
      unit(m.pulse) &&
      m.pulse! <= m.accuracy! &&
      typeof m.secure === 'boolean' &&
      (!m.secure || (m.accuracy! >= 0.9 && m.pulse! >= 0.85)))
  );
}
// Reject extra fields. A report may never carry a recording, name or written feedback.
export function parseReport(text: string): Report | undefined {
  if (text.length > 4096) return;
  try {
    const r = JSON.parse(text) as Report;
    if (
      !keys(r, 'version id profile stage method start follow') ||
      r.version !== 1 ||
      typeof r.id !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
        r.id
      ) ||
      !choice(r.profile, profiles) ||
      !integer(r.stage, 0, targets.length - 1) ||
      !['midi', 'self'].includes(r.method)
    )
      return;
    const midi = r.method === 'midi';
    if (!validMark(r.start, midi)) return;
    const f = r.follow;
    if (f === undefined) return r;
    if (
      !keys(f, 'days other final practice sameSetup recall cold listener reading') ||
      !integer(f.days, 7, 36500) ||
      !choice(f.other, outside) ||
      !validMark(f.final, midi) ||
      !choice(f.recall, recallText)
    )
      return;
    const p = f.practice;
    if (
      !keys(p, 'days minutes sessions planned actual') ||
      !integer(p.days, 0, f.days + 1) ||
      !integer(p.minutes) ||
      !integer(p.sessions) ||
      !integer(p.planned, p.sessions) ||
      !integer(p.actual) ||
      (!p.sessions && (p.planned || p.actual))
    )
      return;
    if (
      f.reading !== undefined &&
      (!keys(f.reading, 'start final') ||
        !unit(f.reading.start) ||
        !unit(f.reading.final))
    )
      return;
    if (!midi)
      return f.sameSetup === undefined && f.listener === undefined && f.cold === undefined
        ? r
        : undefined;
    if (typeof f.sameSetup !== 'boolean') return;
    if (f.recall === 'remembered' || f.recall === 'partial') {
      if (!unit(f.cold) || (f.recall === 'remembered' && f.cold! < 0.9)) return;
    } else if (f.cold !== undefined) return;
    const v = f.listener;
    if (
      v !== undefined &&
      (!keys(v, 'first last preference role') ||
        !['teacher', 'pianist'].includes(v.role) ||
        ![v.first, v.last].every((a) => ['ready', 'work', 'unsure'].includes(a)) ||
        !['first', 'later', 'same', 'unsure'].includes(v.preference))
    )
      return;
    return r;
  } catch {
    return;
  }
}
export function mergeReport(saved: Report[], r: Report) {
  const old = saved.find((t) => t.id === r.id);
  if (!old) return [...saved, r];
  if (
    old.profile !== r.profile ||
    old.stage !== r.stage ||
    old.method !== r.method ||
    !r.follow ||
    old.start.flow !== r.start.flow ||
    old.start.accuracy !== r.start.accuracy ||
    old.start.pulse !== r.start.pulse
  )
    return saved;
  if (old.follow) {
    const a = old.follow,
      b = r.follow;
    if (
      a.days !== b.days ||
      a.final.accuracy !== b.final.accuracy ||
      a.final.pulse !== b.final.pulse ||
      a.final.flow !== b.final.flow ||
      a.sameSetup !== b.sameSetup ||
      a.recall !== b.recall ||
      a.cold !== b.cold
    )
      return saved;
    if (
      (a.listener || !b.listener) &&
      (a.reading || !b.reading) &&
      (a.other !== 'unknown' || b.other === 'unknown')
    )
      return saved;
    return saved.map((t) =>
      t === old
        ? {
            ...old,
            follow: {
              ...a,
              listener: a.listener ?? b.listener,
              reading: a.reading ?? b.reading,
              other: a.other === 'unknown' ? b.other : a.other,
            },
          }
        : t
    );
  }
  return saved.map((t) => (t === old ? r : t));
}
function median(ns: number[]) {
  if (!ns.length) return;
  const sorted = ns.sort((a, b) => a - b);
  const half = (ns.length - 1) / 2;
  return Math.round((sorted[Math.ceil(half)]! + sorted[Math.floor(half)]!) * 5) / 10;
}
export function results(rows: Report[]) {
  const returned = rows.flatMap((r) =>
    r.follow ? [{ ...r.follow, start: r.start, method: r.method }] : []
  );
  const week = returned.filter((r) => r.days <= 10);
  const midi = week.filter((r) => r.method === 'midi' && r.sameSetup);
  const self = week.filter((r) => r.method === 'self');
  const heard = midi.filter((r) => r.listener);
  const teachers = heard.filter((r) => r.listener!.role === 'teacher');
  const marks = teachers.flatMap((r) =>
    [r.listener!.first, r.listener!.last].flatMap((m, i) =>
      m === 'unsure'
        ? []
        : [(m === 'ready' ? 1 : 0) - Number((i ? r.final : r.start).secure)]
    )
  );
  const time = week.filter((r) => r.practice.sessions > 0);
  const fresh = week
    .filter((r) => r.method === 'self' || r.sameSetup)
    .flatMap((r) => (r.reading ? [(r.reading.final - r.reading.start) * 100] : []));
  function recalled(subset: typeof week) {
    return {
      yes: subset.filter((r) => r.recall === 'remembered').length,
      n: subset.filter((r) => ['needed', 'partial', 'remembered'].includes(r.recall))
        .length,
    };
  }
  return {
    n: rows.length,
    returned: returned.length,
    week: week.length,
    matched: midi.length,
    self: self.length,
    other: week.filter((r) => r.other !== 'none').length,
    notes: median(midi.map((r) => (r.final.accuracy! - r.start.accuracy!) * 100)),
    pulse: median(midi.map((r) => (r.final.pulse! - r.start.pulse!) * 100)),
    cold: recalled(midi),
    reported: recalled(self),
    fresh: median(fresh),
    readers: fresh.length,
    teachers: teachers.length,
    marks: marks.length,
    agree: marks.filter((m) => !m).length,
    lenient: marks.filter((m) => m < 0).length,
    strict: marks.filter((m) => m > 0).length,
    heard: heard.length,
    later: heard.filter((r) => r.listener!.preference === 'later').length,
    sessions: time.reduce((n, r) => n + r.practice.sessions, 0),
    planned: time.reduce((n, r) => n + r.practice.planned, 0),
    actual: time.reduce((n, r) => n + r.practice.actual, 0),
  };
}
