import { compactScore } from '../keyboard/range.ts';
import { Note } from 'tonal';
import { piece, isSong } from '../song/catalog.ts';
import { isCourse, courses } from '../song/course/plan.ts';
import type { Place } from '../song/skills/progress.ts';
import { dailyPlace } from '../song/skills/progress.ts';
import { focusFor, sameConditions, selectionKey } from '../portfolio/focus.ts';
import type { Performance, Selection, Fault } from '../portfolio/capture.ts';
import type { Material } from '../portfolio/model.ts';
import type { SessionRow, Settings } from '../store/types.ts';
import { dayStart, daysBetween } from '../store/weeks.ts';

export type Kind = 'repair' | 'memory' | 'recover';
export interface RehearsalLog {
  selection: Selection;
  kind: Kind;
  // The first change of the exercise, in the original selection.
  start: number;
  length: number;
  bar: number;
  target: number;
  step?: number;
  assisted: boolean;
  clean: boolean;
  tempo: number;
  timed: boolean;
}
export type History = RehearsalLog & { ts: number };
export type Request = {
  selection: Selection;
  kind: Kind;
  bar: number;
  step?: number;
  take?: string;
  pinned?: boolean;
  pivot?: number;
};
function passageParams(s: Selection) {
  return new URLSearchParams({
    piece: s.song,
    edition: s.full ? (s.compact ? '61' : 'written') : 'easy',
    from: String(s.from),
    to: String(s.to),
    hand: s.part,
  });
}
export function recordUrl(
  s: Selection,
  recital?: Performance['recital'],
  match?: string
) {
  const params = passageParams(s);
  if (recital) params.set('recital', recital);
  if (match) params.set('match', match);
  return '#/portfolio?record&' + params;
}
export function trainingUrl(
  s: Selection,
  mode: Kind | 'sound' | 'recital' = 'repair',
  take?: string
) {
  const params = passageParams(s);
  params.set('mode', mode);
  if (take) params.set('take', take);
  return '#/performance?' + params;
}
export function selectionFor(p: Place, extra = 1): Selection {
  return {
    song: p.song,
    full: p.full,
    compact: p.compact,
    from: p.bar,
    to: Math.min(p.bar + extra, p.full && isCourse(p.song) ? courses[p.song].bars : 8),
    part: p.side ?? 'right',
  };
}
export function getSelection(q: URLSearchParams, base: Selection): Selection {
  const id = q.get('piece');
  if (!isSong(id)) return base;
  const full = isCourse(id) && q.get('edition') !== 'easy';
  const compact = !full || q.get('edition') !== 'written';
  const max = full ? courses[id].bars : 8;
  const num = (v: string | null, def: number) =>
    v && Number.isInteger(+v) && +v > 0 ? Math.min(max, +v) : def;
  const from = num(q.get('from'), 1);
  const part = q.get('hand');
  return {
    song: id,
    full,
    compact,
    part: part === 'left' || part === 'together' ? part : 'right',
    from,
    to: Math.max(from, num(q.get('to'), Math.min(max, from + 1))),
  };
}

export function history(rows: readonly SessionRow[], now: number) {
  return rows
    .flatMap((r) =>
      r.startTs > now
        ? []
        : (r.studies ?? []).flatMap((a) =>
            a.rehearsal && a.ts <= now ? [{ ...a.rehearsal, ts: a.ts }] : []
          )
    )
    .sort((a, b) => b.ts - a.ts);
}

export function memorySchedule(log: History[]) {
  const buckets = new Map<string, History[]>();
  for (const t of log) {
    if (t.kind !== 'memory') continue;
    const id = selectionKey(t.selection);
    const list = buckets.get(id) ?? [];
    list.push(t);
    buckets.set(id, list);
  }
  return [...buckets.values()]
    .map((list) => {
      list.sort((a, b) => b.ts - a.ts);
      const last = list[0]!;
      const days = new Set<number>();
      for (const t of list) {
        if (t.assisted || !t.clean) break;
        days.add(dayStart(t.ts));
      }
      const wait = [1, 3, 7, 14, 30][Math.max(0, Math.min(4, days.size - 1))]!;
      const due = new Date(dayStart(last.ts));
      due.setDate(due.getDate() + wait);
      return { selection: last.selection, days: days.size, due: due.getTime(), last };
    })
    .sort((a, b) => a.due - b.due);
}

export function defaultSelection(s: Settings, rows: readonly SessionRow[], now: number) {
  const due = memorySchedule(history(rows, now)).find(
    (r) => r.due <= now && (!s.songGoal || s.songGoal === r.selection.song)
  );
  const current = dailyPlace(s, rows, now);
  const last = scores(rows, now).find(
    ({ selection: p }) =>
      current &&
      p.song === current.song &&
      p.full === current.full &&
      p.compact === current.compact &&
      p.from <= current.bar &&
      p.to >= current.bar &&
      (!current.side || p.part === 'together' || p.part === current.side)
  );
  return (
    due?.selection ??
    (last?.trace.faults.length ? last.selection : undefined) ??
    (current
      ? selectionFor(current)
      : ({
          song: 'fur-elise',
          from: 1,
          to: 2,
          part: 'right',
          compact: true,
          full: true,
        } as const))
  );
}
export function scores(rows: readonly SessionRow[], now: number) {
  return rows
    .filter((r) => r.startTs <= now)
    .flatMap((r) => [
      ...(r.song?.recordings ?? []),
      ...(r.studies ?? []).flatMap((a) => (a.performance ? [a.performance] : [])),
    ])
    .filter((p) => p.ts <= now && p.source === 'midi' && (!p.recital || p.timed))
    .sort((a, b) => b.ts - a.ts);
}

export function diagnosis(perfs: Performance[], s: Selection, take?: string) {
  const same = perfs
    .filter((p) => p.source === 'midi' && (!p.recital || p.timed))
    .toSorted((a, b) => b.ts - a.ts)
    .filter((p) => selectionKey(p.selection) === selectionKey(s))
    .map((p) => ({ ...p, group: selectionKey(s) }));
  const latest = take ? same.find((p) => p.id === take) : same[0];
  if (!latest) return;
  const earlier = same
    .filter((p) => p.ts < latest.ts && sameConditions(p, latest))
    .slice(0, 3);
  const { fault, count } = focusFor(latest, earlier, []);
  const runs = [latest, ...earlier.slice(0, 2)];
  const mistakes = runs.map((p) => p.trace.faults.length);
  const plateau =
    !!fault &&
    count >= 2 &&
    daysBetween(runs[2]!.ts, latest.ts) >= 1 &&
    runs.every((p) =>
      p.trace.faults.some(
        (f) => f.bar === fault.bar && f.step === fault.step && f.kind === fault.kind
      )
    ) &&
    mistakes[0]! >= mistakes[1]! &&
    mistakes[1]! >= mistakes[2]!;
  return { latest, fault, count, plateau };
}
type Diagnosis = ReturnType<typeof diagnosis>;
export function makeLoop(m: Material, request: Request, d: Diagnosis, logs: History[]) {
  const { kind, selection: s } = request;
  const f =
    kind === 'repair' &&
    !request.pinned &&
    request.pivot === undefined &&
    (!request.step || request.bar === d?.fault?.bar)
      ? d?.fault
      : undefined;
  const bar = f?.bar ?? request.bar;
  const first = m.steps.findIndex((t) => t.bar === bar);
  const position = Math.max(0, first);
  const index = position + (f?.step ?? request.step ?? 1) - 1;
  const pivot =
    request.pivot !== undefined && m.steps[request.pivot]
      ? request.pivot
      : m.steps[index]?.bar === bar
        ? index
        : position;
  const matching = logs.filter(
    (t) =>
      t.kind === kind &&
      selectionKey(s) === selectionKey(t.selection) &&
      t.target === pivot &&
      t.ts >= (d?.latest.ts ?? 0)
  );
  const prior = matching[0];
  const cleared = prior?.clean && matching[1]?.clean;
  const compressed =
    kind === 'repair' &&
    m.steps.length > 2 &&
    !cleared &&
    !!(
      (f && d?.plateau) ||
      prior?.length === 2 ||
      (prior && !prior.clean && matching[1]?.clean === false)
    );
  const size = compressed ? 2 : 5;
  const start =
    kind === 'memory'
      ? 0
      : kind === 'recover'
        ? position
        : Math.max(0, Math.min(pivot - (compressed ? 1 : 2), m.steps.length - size));
  const end =
    kind === 'memory'
      ? m.steps.length
      : Math.min(m.steps.length, start + (kind === 'recover' ? 4 : size));
  const tempo = s.full && isCourse(s.song) ? courses[s.song].tempo : piece(s.song).tempo;
  const reference = d?.latest?.bpm ?? Math.round(tempo * 0.65);
  const ceiling = Math.max(reference, tempo);
  const initial = Math.max(24, Math.round(reference * (compressed ? 0.65 : f ? 0.8 : 1)));
  const speed = prior?.timed
    ? nextSpeed(prior.tempo, prior.clean, matching.slice(1), ceiling)
    : initial;
  return {
    pivot,
    start,
    end,
    speed,
    ceiling,
    compressed,
    bar: m.steps[pivot]!.bar,
    reason: explain(kind, d, f, compressed),
    ...cut(m, start, end),
  };
}
function explain(kind: Kind, d: Diagnosis, f: Fault | undefined, short: boolean) {
  if (kind === 'memory')
    return 'Picture the first keys and play with the notes hidden. Use a hint any time for a practice turn.';
  if (kind === 'recover')
    return 'Start at the marked bar without going back to the beginning. Play up to four changes.';
  if (short && d?.plateau && f)
    return 'The same slip came up in three takes across at least two days. Try just the join, then build outwards.';
  if (short)
    return 'Make it smaller. Connect two changes before putting them back in the phrase.';
  if (!f) return 'Learn one small group. Play it twice, then put it back in the phrase.';
  const tip = {
    early: 'Wait for the beat.',
    late: 'Prepare the next shape a little earlier.',
    wrong: 'Land on the new keys slowly.',
    gap: 'Keep moving across the join.',
    short: 'Hold the low note a little longer.',
    missing: 'Bring the skipped note back in.',
    extra: 'Leave out the extra note.',
  }[f.kind];
  return (d?.count ? 'This change came up in more than one take. ' : '') + tip;
}
export function nextSpeed(
  bpm: number,
  clean: boolean,
  earlier: RehearsalLog[],
  ceiling: number
) {
  if (!clean) return Math.max(24, Math.round(bpm * 0.88));
  const prior = earlier[0];
  return prior?.clean && prior.timed && prior.tempo === bpm
    ? Math.min(ceiling, bpm + 4)
    : bpm;
}

export function cut(m: Material, start: number, end: number) {
  const shift = m.steps[start]!.at;
  const steps = m.steps.slice(start, end).map((s) => ({ ...s, at: s.at - shift }));
  const beats = Math.max(
    steps.at(-1)!.at + 0.25,
    Math.min((m.steps[end]?.at ?? m.beats) - shift, steps.at(-1)!.at + 2)
  );
  // material() is requested at 60 bpm so the clip is already in beats.
  const clip = m.example
    .filter((n) => n.at >= shift && n.at < (m.steps[end]?.at ?? Infinity))
    .map((n) => ({
      ...n,
      at: n.at - shift,
      duration: Math.min(n.duration, beats - (n.at - shift)),
    }));
  return { steps, beats, clip, meter: m.meter };
}
export type Loop = ReturnType<typeof makeLoop>;
export function landing(steps: Material['steps'], avoid: number, random: number) {
  const bars = [...new Set(steps.map((t) => t.bar))];
  const options = bars.filter((b) => b !== avoid);
  return options[Math.floor(random * options.length)] ?? bars[0]!;
}

// Suggest a comfortable starting position for short groups. Never infer
// fingers from MIDI. Avoid assigning wide stretches, crossings or extensions.
export function fingers(steps: Material['steps'], side: 'left' | 'right') {
  const notes = steps.map((t) => t[side]);
  const pitches = [...new Set(notes.flat())].sort((a, b) => a - b);
  if (!pitches.length || pitches.length > 5) return;
  const black = (p: number) => Note.get(Note.fromMidi(p)).alt !== 0;
  const span = pitches.at(-1)! - pitches[0]!;
  if (
    span > 7 ||
    (pitches.length === 5 && pitches.some((p, i) => i > 0 && p - pitches[i - 1]! > 2))
  )
    return;
  const positions: number[][] = [];
  function assign(order: number[], min: number) {
    if (order.length === pitches.length) {
      positions.push(order);
      return;
    }
    for (let f = min; f <= 5; f++) assign([...order, f], f + 1);
  }
  assign([], 1);
  function cost(set: number[]) {
    return set.reduce((sum, num, i) => {
      const f = side === 'right' ? num : 6 - num;
      const diff = i ? pitches[i]! - pitches[i - 1]! : 0;
      const step = i ? num - set[i - 1]! : 0;
      return (
        sum +
        (black(pitches[i]!) && (f === 1 || f === 5) ? 4 : 0) +
        (i ? Math.abs(diff / 1.8 - step) : 0) +
        (pitches.length === 1 ? Math.abs(f - 3) : 0) +
        (i && diff >= 4 && step < 2 ? 5 : 0)
      );
    }, 0);
  }
  const best = positions.sort((a, b) => cost(a) - cost(b))[0]!;
  const digits = best.map((f) => (side === 'right' ? f : 6 - f));
  return notes.map((chord) => chord.map((p) => digits[pitches.indexOf(p)]!));
}

export function dailyRehearsal(
  settings: Settings,
  rows: readonly SessionRow[],
  now: number
): Request | undefined {
  const log = history(rows, now);
  // Never use a fault index or a memory prompt from the other edition.
  const allowed = (s: Selection) =>
    (!settings.songGoal || s.song === settings.songGoal) &&
    (!s.full || compactScore(settings, s.compact) === s.compact);
  const latest = rows.findLast((r) => r.daily && r.startTs <= now);
  if (latest?.studies?.some((a) => a.rehearsal)) return;
  const played = scores(rows, now).filter((p) => allowed(p.selection));
  const recent = played[0];
  if (recent && daysBetween(recent.ts, now) <= 14) {
    const d = diagnosis(played, recent.selection);
    if (
      d?.fault &&
      d.count &&
      !settings.portfolio?.notes?.some(
        (n) => n.ts <= now && n.next && !n.done && played.some((t) => t.id === n.entry)
      )
    ) {
      const practised = log.filter(
        (t) =>
          t.kind === 'repair' &&
          t.ts >= recent.ts &&
          t.bar === d.fault?.bar &&
          t.step === d.fault.step &&
          selectionKey(t.selection) === selectionKey(recent.selection)
      );
      if (
        !practised.some((t) => daysBetween(t.ts, now) === 0) &&
        practised.slice(0, 2).filter((t) => t.clean).length < 2
      )
        return {
          selection: recent.selection,
          kind: 'repair',
          bar: d.fault.bar,
          step: d.fault.step,
          take: recent.id,
        };
    }
  }
  const due = memorySchedule(log).find(
    (r) => r.due <= now && allowed(r.selection) && r.last.length <= 48
  );
  if (due) return { selection: due.selection, kind: 'memory', bar: due.selection.from };
}
export function suggestedDigits(loop: Loop, s: Selection, side: 'right' | 'left') {
  if (
    side === 'right' &&
    !s.full &&
    loop.steps.every((t) => !t.right.length || t.rightFinger)
  )
    return loop.steps.map((t) => (t.right.length ? [t.rightFinger!] : []));
  const generic = fingers(loop.steps, side);
  if (s.song !== 'fur-elise' || !s.full) return generic;
  // Annotate the characteristic opening turn in its written register.
  const opening = loop.steps.every(
    (t) => t.bar === 1 || (t.bar === 2 && t.right.every((p) => p === 69))
  );
  if (!opening || side !== 'right') return generic;
  const map: Record<number, number> = { 76: 5, 75: 4, 71: 2, 74: 4, 72: 3, 69: 1 };
  if (!loop.steps.every((t) => t.right.every((p) => map[p]))) return generic;
  return loop.steps.map((t) => t.right.map((p) => map[p]!));
}
