import { dayStart, daysBetween } from '../store/weeks.ts';
import {
  course,
  rooms,
  tracks,
  lessonUrl,
  stageUrl,
  type Room,
  type Study,
} from './course.ts';
import type { Reading } from './cues.ts';

export const settings = {
  alone: 'On my own',
  recording: 'With a recording',
  live: 'Together',
};
export type Mode = keyof typeof settings;
export const outcomes = {
  clear: 'Together',
  entry: 'Missed a cue',
  pulse: 'Lost the pulse',
  balance: 'Hard to hear',
  ending: 'Uneven ending',
};
export type Result = keyof typeof outcomes;
export const repairs: Record<Exclude<Result, 'clear'>, string> = {
  entry:
    'Agree on one visible preparation. Try just the beat before the entrance and the first shared sound.',
  pulse:
    'Pick a pulse leader. Count aloud for one bar, then keep the count inside as you play.',
  balance:
    'Listen from the other side of the room. Reduce the piano volume or shorten the supporting notes.',
  ending:
    'Agree on the exact release gesture. Practise only the last sound and the silence after it.',
};
export type Note = {
  ts: number;
  room: Room;
  study?: string;
  work: string;
  mode: Mode;
  result: Result;
  played: boolean;
  response?: Result;
  words?: string;
  together?: boolean;
  cue?: Reading;
  plan?: string;
};
export type State = { active?: boolean; room?: Room; notes?: Note[] };
export function identified(n: Note) {
  return (
    n.mode === 'live' &&
    n.together === true &&
    !!n.response &&
    Object.hasOwn(outcomes, n.response) &&
    !!n.words?.trim()
  );
}
export function clear(n: Note) {
  return (
    n.played === true &&
    !!n.work?.trim() &&
    n.result === 'clear' &&
    Object.hasOwn(settings, n.mode) &&
    (n.mode !== 'live' || (identified(n) && n.response === 'clear'))
  );
}
export function advice(n: Note, t?: Study) {
  const issue = n.response && n.response !== 'clear' ? n.response : n.result;
  return issue === 'clear'
    ? (t?.stretch ?? 'Keep the same work and change one cue on the next performance.')
    : issue === 'entry' && t
      ? t.repair
      : repairs[issue];
}
export function journey(state: State | undefined, now: number) {
  const notes = (state?.notes ?? [])
    .filter((n) => n.ts > 0 && n.ts <= now)
    .sort((a, b) => b.ts - a.ts);
  const chapters = tracks.map((room) => {
    const own = notes.filter((n) => n.room === room);
    const tasks = course
      .filter((t) => t.room === room)
      .map((t) => {
        const history = own.filter((n) => n.study === t.id);
        const last = history[0];
        const good = history.filter(clear);
        return {
          t,
          history,
          last,
          done: good.length > 0,
          first: good.at(-1)?.ts,
          live: good.some(identified),
          retry: !!last && !clear(last),
          href: lessonUrl(t),
        };
      });
    const count = tasks.filter((t) => t.done).length;
    const ready = count === tasks.length;
    const since = Math.max(...tasks.map((t) => t.first ?? Infinity));
    const concerts = own.filter((n) => n.study === undefined);
    const byTitle = new Map<string, Note[]>();
    // Keep performances tied to one work. Repeating on the same date never
    // stands in for a return. A later retry doesn't erase a clear earlier day.
    for (const n of concerts) {
      if (n.ts <= since || !clear(n) || !identified(n) || !n.plan?.trim()) continue;
      const key = n.work.trim().replace(/\s+/g, ' ').toLowerCase();
      const set = byTitle.get(key) ?? [];
      if (!set.some((x) => dayStart(n.ts) === dayStart(x.ts))) set.push(n);
      byTitle.set(key, set);
    }
    const pair = [...byTitle.values()].sort((a, b) => b.length - a.length)[0] ?? [];
    const done = pair.length >= 2;
    const waiting = !done && !!pair[0] && dayStart(pair[0].ts) === dayStart(now);
    const next = tasks.find((t) => t.retry) ?? tasks.find((t) => !t.done);
    const review = tasks.find((t) => t.last && daysBetween(t.last.ts, now) >= 14);
    const pick = next ?? (done || waiting ? review : undefined);
    return {
      room,
      tasks,
      concerts,
      count,
      ready,
      done,
      pair,
      waiting,
      next,
      review,
      href: pick?.href ?? stageUrl(room),
      title: pick?.t.title ?? rooms[room].final,
      latest: own[0],
    };
  });
  const first = chapters.find((c) => c.room === state?.room);
  const order = first ? [first, ...chapters.filter((c) => c !== first)] : chapters;
  const next =
    order.find((c) => c.next) ??
    order.find((c) => !c.done && !c.waiting) ??
    order.find((c) => c.review);
  const prepared = chapters.reduce((a, c) => a + c.count, 0);
  const finished = chapters.filter((c) => c.done).length;
  return {
    chapters,
    prepared,
    finished,
    count: prepared + finished,
    total: course.length + tracks.length,
    next,
    latest: notes[0],
  };
}
export type Plan = ReturnType<typeof journey>;
export type Chapter = Plan['chapters'][number];
export type Task = Chapter['tasks'][number];
