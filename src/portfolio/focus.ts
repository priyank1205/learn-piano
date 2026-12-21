import type { Entry } from './model.ts';
import type { Fault, Feedback, Performance, Selection } from './capture.ts';
import type { SessionRow } from '../store/types.ts';
import type { Place } from '../song/skills/progress.ts';
import { songOf } from '../song/score.ts';

export function selectionKey(s: Selection) {
  return [
    s.song,
    s.full ? (s.compact ? '61' : 'written') : 'short',
    s.part,
    s.from,
    s.to,
  ].join('/');
}
type Evidence = Pick<
  Entry,
  'id' | 'group' | 'source' | 'timed' | 'bpm' | 'take' | 'memory' | 'trace' | 'recital'
>;
export function sameConditions(a: Evidence, b: Evidence) {
  return (
    a.group === b.group &&
    a.source === b.source &&
    a.timed === b.timed &&
    (!a.timed || a.bpm === b.bpm) &&
    a.take.assisted === b.take.assisted &&
    a.memory === b.memory &&
    a.recital === b.recital
  );
}

// Use the same practice target in the portfolio and in the daily coach.
// Compare at most three earlier takes in the same conditions. Multiple
// attempts on one key in a single take still count as one occurrence.
export function focusFor(e: Evidence, past: Evidence[], notes: Feedback[]) {
  const belongs = new Set([e.id, ...past.map((p) => p.id)]);
  const priority = notes.find((n) => belongs.has(n.entry) && n.next && !n.done);
  const key = (f: Fault) => [f.bar, f.step, f.kind].join('/');
  const previous = past
    .filter((t) => sameConditions(t, e))
    .slice(0, 3)
    .map((t) => new Set(t.trace?.faults.map(key)));
  let fault: Fault | undefined;
  let count = 0,
    highest = 0;
  for (const f of e.trace?.faults ?? []) {
    const times = previous.filter((set) => set.has(key(f))).length;
    const weight =
      times * 4 +
      { wrong: 4, missing: 4, extra: 3, early: 2, late: 2, gap: 1, short: 2 }[f.kind];
    if (weight > highest) {
      highest = weight;
      count = times;
      fault = f;
    }
  }
  return { priority, fault, count };
}

export function recentPlaces(
  rows: readonly SessionRow[],
  feedback: Feedback[],
  now: number
) {
  const notes = feedback.filter((n) => n.ts <= now && n.next && !n.done);
  const history: {
    point: Place;
    ts: number;
    priority?: boolean;
    repeated?: boolean;
    fault?: string;
    focus?: import('../daily/music.ts').Focus;
  }[] = [];
  const groups = new Map<string, (Performance & { group: string; end: number })[]>();
  for (const r of rows) {
    if (r.startTs > now) continue;
    const played = [
      ...(r.song?.recordings ?? []),
      ...(r.studies ?? []).flatMap((a) => (a.performance ? [a.performance] : [])),
    ];
    for (const p of played) {
      if (p.source !== 'midi' || p.ts > now) continue;
      if (p.recital && !p.timed) {
        const note = notes.find((n) => n.entry === p.id);
        const { song, full, compact, part, from, to } = p.selection;
        if (note?.bar && note.bar >= from && note.bar <= to)
          history.push({
            ts: note.ts,
            priority: true,
            point: {
              song,
              full,
              compact,
              bar: note.bar,
              side: part === 'together' ? undefined : part,
            },
          });
        continue;
      }
      const group = selectionKey(p.selection);
      const takes = groups.get(group) ?? [];
      const end = r.song?.recordings?.at(-1) === p ? r.endTs : undefined;
      takes.push({ ...p, group, end: end && end <= now ? end : p.ts });
      groups.set(group, takes);
    }
    const note = notes.find((n) => n.entry === 'song-' + r.id);
    const song = songOf(r);
    if (note?.bar && song && note.bar >= 1 && note.bar <= 8) {
      history.push({
        ts: Math.max(r.endTs ?? r.startTs, note.ts),
        priority: true,
        point: { song, full: false, compact: true, bar: note.bar },
      });
    }
  }
  for (const takes of groups.values()) {
    takes.sort((a, b) => b.ts - a.ts);
    const p = takes[0]!;
    const { priority, fault: detected, count } = focusFor(p, takes.slice(1), notes);
    const fault = priority?.bar && priority.bar !== detected?.bar ? undefined : detected;
    const { song, full, compact, from, to, part } = p.selection;
    const target = priority?.bar ?? fault?.bar ?? from;
    history.push({
      ts: Math.max(p.ts, p.end, priority?.ts ?? 0),
      priority: !!priority,
      repeated: !!fault && count > 0,
      fault: fault
        ? {
            wrong: 'Check the pitches.',
            extra: 'Listen for an extra note.',
            missing: 'Look for the skipped note.',
            early: 'Wait for the beat.',
            late: 'Prepare the change earlier.',
            short: 'Hold through the beat.',
            gap: 'Check the gap between notes.',
          }[fault.kind]
        : undefined,
      focus: fault
        ? fault.kind === 'early' || fault.kind === 'late'
          ? 'rhythm'
          : fault.kind === 'short' || fault.kind === 'gap'
            ? 'touch'
            : 'keys'
        : undefined,
      point: {
        song,
        full,
        compact,
        side: part === 'together' ? undefined : part,
        bar: Math.max(from, Math.min(to, target)),
      },
    });
  }
  return history;
}
