import { examAttempts, meets } from '../exam/plan.ts';
import type { SessionRow } from '../store/types.ts';
import { daysBetween, dayStart } from '../store/weeks.ts';
import { normalized, type Reading } from './rubric.ts';

export const windowDays = 42;
export function current(ts: number, now: number) {
  return ts > 0 && ts <= now && daysBetween(ts, now) < windowDays;
}
export function freshMusic(
  readings: Reading[],
  rows: readonly SessionRow[],
  now: number
) {
  const papers = examAttempts(rows, now).filter(
    (a) =>
      a.exam.stage === 'virtuoso' &&
      (a.exam.paper === 'reading' || a.exam.paper === 'piece') &&
      a.ts > 0
  );
  const manual = readings
    .filter((r) => r.ts > 0 && r.ts <= now)
    .sort((a, b) => a.ts - b.ts);
  const taken = new Set<string>();
  const days = new Set<number>();
  // One first attempt per score. A teacher can check this on an acoustic piano.
  const teacher = manual.flatMap((r) => {
    const id = normalized(r.title || '');
    const seen = taken.has(id) || days.has(dayStart(r.ts));
    taken.add(id);
    days.add(dayStart(r.ts));
    if (!id || seen || !r.by?.trim() || !r.cue?.trim() || r.fresh !== true) return [];
    return [
      {
        ts: r.ts,
        title: r.title,
        source: 'Teacher · ' + r.by,
        passed: r.notes === true && r.pulse === true,
        cue: r.cue,
      },
    ];
  });
  const draws = new Set<string>();
  const midi = papers.flatMap((a) => {
    const e = a.exam;
    if (!e.item || draws.has(e.item)) return [];
    draws.add(e.item);
    if (
      a.mode !== 'timed' ||
      a.preparation ||
      (a.result !== 'pass' && a.result !== 'retry') ||
      e.pulse === undefined ||
      !(e.pulse >= 0 && e.pulse <= 1 && e.accuracy >= 0 && e.accuracy <= 1)
    )
      return [];
    const passed = a.result === 'pass' && meets(e.paper, e.accuracy, e.pulse);
    return [
      {
        ts: a.ts,
        title: e.title,
        source:
          'Stage 9 MIDI · ' +
          Math.round(e.accuracy * 100) +
          '% notes · ' +
          Math.round(e.pulse * 100) +
          '% on time',
        passed,
        cue: e.cue,
      },
    ];
  });
  const log = [...midi, ...teacher].sort((a, b) => b.ts - a.ts);
  const last = log[0];
  return {
    log,
    last,
    valid: !!last && current(last.ts, now),
    manual,
    used: taken,
    teacherToday: days.has(dayStart(now)),
  };
}
