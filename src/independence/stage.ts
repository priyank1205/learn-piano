import { distinct, valid } from '../artistry/plan.ts';
import { normalized } from '../concert/rubric.ts';
import { afterDays } from '../mastery/proof.ts';
import { dayStart } from '../store/weeks.ts';
import type { SongId } from '../song/catalog.ts';
import { library, personal, type Project } from '../live/plan.ts';

export const results = {
  held: 'Played right through independently',
  recovered: 'Recovered a slip and kept going',
  entry: 'Lost the entry or missed my recovery',
  restart: 'Stopped or went back to the start',
  sound: 'The intended sound disappeared',
  help: 'Needed prompts or coaching',
};
export const decisions = {
  audience: 'Perform for an audience',
  mock: 'Give a private mock concert',
  defer: 'Make another change first',
};
export const voices = { self: 'Self-review', listener: 'Listener', teacher: 'Teacher' };
type Feedback = {
  minutes: number;
  result: keyof typeof results;
  heard: string;
  by: keyof typeof voices;
  feedback?: string;
};
export type StageEvent =
  | { type: 'programme'; order: string[]; room: string; minutes: number; date?: string }
  | { type: 'anchors'; entry: string; rejoin: string; intention: string }
  | ({ type: 'dress' } & Feedback)
  | { type: 'repair'; note: string }
  | { type: 'decision'; choice: keyof typeof decisions; why: string }
  | ({ type: 'debrief'; audience: boolean; lesson: string } & Feedback)
  | { type: 'reschedule'; date: string };
export type StageEntry = StageEvent & { ts: number };

type Run = Extract<StageEntry, { type: 'dress' | 'debrief' }>;
export function localDate(now: number) {
  const d = new Date(now);
  return [
    String(d.getFullYear()).padStart(4, '0'),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}
const midnight = (date: string) => new Date(date + 'T00:00:00').getTime();
function dateAllowed(date: string, now: number) {
  return (
    !date ||
    (/^\d{4}-\d\d-\d\d$/.test(date) &&
      localDate(midnight(date)) === date &&
      midnight(date) >= dayStart(now))
  );
}

function issue(run: Run, slot: number) {
  switch (run.result) {
    case 'entry':
      return 'Test the entry and the landing separately. Then leave out one note and rejoin without losing the beat.';
    case 'restart':
      return 'Start one phrase before the break. Keep the pulse all the way into the next phrase.';
    case 'sound':
      return 'Sing the line that disappeared. Keep it in front as the accompaniment returns.';
    case 'help':
      return 'Choose your own starting point. Try the passage once with the score and all coaching off.';
    default:
      return run.minutes > slot
        ? 'Your set ran long. Time the spaces between pieces first. If needed, shorten the programme or arrange a longer slot.'
        : undefined;
  }
}

type Step =
  'programme' | 'anchors' | 'dress' | 'repair' | 'decision' | 'debrief' | 'done';
const labels: Record<Step, string> = {
  programme: 'Plan the occasion',
  anchors: 'Choose your way back in',
  dress: 'Rehearse the whole set',
  repair: 'Test one adjustment',
  decision: 'Make the call',
  debrief: 'Review the performance',
  done: 'Carry one lesson forward',
};
export function stagePlan(entries: StageEntry[], title: string, now: number) {
  // A changed set starts its own sequence. Earlier observations stay in the journal.
  const rows = entries.filter((e) => e.ts <= now);
  const programme = rows.findLast((e) => e.type === 'programme');
  const current = programme ? rows.slice(rows.indexOf(programme)) : [];
  const date = current.findLast((e) => e.type === 'reschedule')?.date ?? programme?.date;
  const anchors = current.find((e) => e.type === 'anchors');
  const last = current.findLast((e) => e.type !== 'reschedule');
  const runs = current.filter(
    (e): e is Run => e.type === 'dress' || e.type === 'debrief'
  );
  const recent = runs.at(-1);
  const slot = programme?.minutes ?? 0;
  // A breakdown or a decision to defer opens a new rehearsal cycle.
  const setback = current.findLastIndex(
    (e) =>
      (e.type === 'decision' && e.choice === 'defer') ||
      ((e.type === 'dress' || e.type === 'debrief') && !!issue(e, slot))
  );
  const clear = current.slice(setback + 1).filter((e) => e.type === 'dress');
  const days = new Set(clear.map((e) => dayStart(e.ts))).size;
  const concern = recent && issue(recent, slot);
  const step: Step = !programme
    ? 'programme'
    : !anchors
      ? 'anchors'
      : last?.type === 'decision'
        ? last.choice === 'defer'
          ? 'repair'
          : 'debrief'
        : last?.type === 'repair'
          ? 'dress'
          : concern
            ? 'repair'
            : last?.type === 'debrief'
              ? 'done'
              : days >= 2
                ? 'decision'
                : 'dress';
  const audience = last?.type === 'decision' && last.choice === 'audience';
  const due =
    step === 'dress'
      ? afterDays(last!.ts, 1)
      : step === 'debrief'
        ? Math.max(afterDays(recent!.ts, 1), audience && date ? midnight(date) : 0)
        : undefined;
  const waiting = due !== undefined && due > now;
  const report = last?.type === 'debrief' ? last.lesson : undefined;
  const done = step === 'done';
  const performed = done && last?.type === 'debrief' && last.audience;
  const cue = waiting
    ? 'Return on ' +
      new Date(due).toLocaleDateString(undefined, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      }) +
      (step === 'dress'
        ? ' for a cold start and one run.'
        : ' or later to report what happened.')
    : {
        programme: 'Decide where you’ll play and how long you have.',
        anchors: 'Choose an entry, a recovery point and one musical intention.',
        dress:
          'Before warming up, test your entry and recovery. Then time one uninterrupted run away from the app.',
        repair:
          last?.type === 'decision'
            ? last.why
            : 'Choose one change. Retest it in its musical context.',
        decision: 'Compare both dress runs. Decide whether to perform or revise.',
        debrief: audience
          ? 'Perform for your audience with the app closed. Return after the event.'
          : 'Stage a private performance with the app closed. Return after the last silence.',
        done: report ?? 'Review your notes.',
      }[step];
  return {
    title: waiting
      ? step === 'dress'
        ? 'Leave it overnight'
        : 'Your performance plan'
      : step === 'dress'
        ? labels.dress + ' · ' + (Math.min(1, days) + 1) + ' of 2'
        : labels[step],
    work: title,
    step,
    cue,
    ready: !done && !waiting,
    due,
    done,
    performed,
    report,
    needsListener: step === 'debrief' && audience,
    minutes: step === 'dress' || step === 'debrief' ? Math.ceil(slot) + 5 : 5,
    anchors,
    programme,
    date,
    last,
    recent,
    runs,
    clear,
    days,
    waiting,
    concern,
  };
}
type Plan = ReturnType<typeof stagePlan>;

export function stageError(q: Plan, e: StageEvent, now: number) {
  if (q.done) return 'This project is already complete.';
  if (e.type === 'programme') {
    if (!Array.isArray(e.order) || !e.order.length || !e.order.includes(q.work))
      return 'Keep the original work on a line of its own.';
    if (
      !e.order.every((s) => valid(s)) ||
      new Set(e.order.map(normalized)).size !== e.order.length
    )
      return 'Give each work a different name.';
    if (!valid(e.room)) return 'Name your space and one constraint.';
    if (!Number.isFinite(e.minutes) || e.minutes <= 0)
      return 'Enter the time available in minutes.';
    if (!dateAllowed(e.date ?? '', now))
      return 'Choose today or later, or leave the date open.';
    return;
  }
  if (e.type === 'reschedule') {
    if (!q.programme || !dateAllowed(e.date, now) || e.date === (q.date ?? ''))
      return 'Choose a different date or clear it.';
    return;
  }
  const changing = q.step === 'debrief' && e.type === 'decision';
  if (!changing && (!q.ready || q.step !== e.type))
    return 'This step is not available yet.';
  switch (e.type) {
    case 'anchors':
      if (!distinct(e.entry, e.rejoin) || !valid(e.intention))
        return 'Choose two different points and a sound you want to communicate.';
      break;
    case 'decision':
      if (!Object.hasOwn(decisions, e.choice) || !valid(e.why))
        return 'Choose your plan and give a reason.';
      break;
    case 'repair':
      if (!valid(e.note)) return 'Describe what changed in the passage.';
      break;
    case 'dress':
    case 'debrief': {
      if (
        !Object.hasOwn(results, e.result) ||
        !valid(e.heard) ||
        !Object.hasOwn(voices, e.by)
      )
        return 'Choose an outcome and describe what happened.';
      if (!Number.isFinite(e.minutes) || e.minutes <= 0)
        return 'Enter the time you played, including pauses.';
      if (e.by !== 'self' && !valid(e.feedback ?? ''))
        return 'Include the feedback you received.';
      if (e.type === 'debrief' && (q.needsListener !== e.audience || !valid(e.lesson)))
        return 'Report the planned occasion and one lesson.';
      break;
    }
  }
}

export function advanceStage(
  entries: StageEntry[],
  event: StageEvent,
  title: string,
  now: number
): StageEntry[] {
  if (!Number.isFinite(now) || entries.some((e) => e.ts > now))
    throw new Error('Check the date before saving.');
  const q = stagePlan(entries, title, now);
  const error = stageError(q, event, now);
  if (error) throw new Error(error);
  return [...entries, { ...event, ts: now }];
}

type Observation = {
  ts: number;
  title: string;
  detail: string;
  note?: string;
  cue?: string;
};
export function stageHistory(entries: StageEntry[]): Observation[] {
  let allotted = 0;
  return entries.map((e) => {
    const { ts } = e;
    switch (e.type) {
      case 'programme':
        allotted = e.minutes;
        return {
          ts,
          title: 'Concert plan',
          detail: e.order.join(' → '),
          note: e.room,
          cue: e.minutes + ' min · ' + (e.date || 'Date open'),
        };
      case 'anchors':
        return {
          ts,
          title: 'Recovery plan',
          detail: e.intention,
          note: 'Cold entry · ' + e.entry,
          cue: 'Rejoin · ' + e.rejoin,
        };
      case 'dress':
      case 'debrief':
        return {
          ts,
          title:
            e.type === 'dress'
              ? 'Dress run'
              : e.audience
                ? 'Audience performance'
                : 'Private mock concert',
          detail:
            results[e.result] +
            ' · ' +
            e.minutes +
            ' min' +
            (allotted && e.minutes > allotted ? ' · Over time' : '') +
            ' · ' +
            voices[e.by],
          note:
            e.heard + (e.by !== 'self' ? ' · ' + voices[e.by] + ' — ' + e.feedback : ''),
          cue: e.type === 'debrief' ? e.lesson : undefined,
        };
      case 'repair':
        return { ts, title: 'Rehearsal adjustment', detail: e.note };
      case 'decision':
        return {
          ts,
          title: 'Performance decision',
          detail: decisions[e.choice],
          note: e.why,
        };
      case 'reschedule':
        return { ts, title: 'Date changed', detail: e.date || 'Date open' };
    }
  });
}

// Link only to the same library work or the same named programme in order.
// Never convert an off-screen report into a witnessed performance.
export function livePlan(
  q: Plan,
  projects: Project[],
  song?: SongId
): Project | undefined {
  if (!q.programme || !q.anchors) return;
  const order = q.programme.order;
  if (order.length === 1 && song)
    return projects.find((p) => p.key === song) ?? library(song);
  const match = projects.find(
    (p) =>
      !p.song &&
      (order.length === 1
        ? !p.order?.length && normalized(p.title) === normalized(q.work)
        : p.order?.length === order.length &&
          p.order.every((t, i) => normalized(t) === normalized(order[i]!)))
  );
  if (match) return match;
  const title = order.length === 1 ? q.work : order.join(' → ');
  const key = personal(title);
  if (projects.some((p) => p.key === key)) return;
  return {
    key,
    title,
    landmark: q.anchors.entry,
    intention: q.anchors.intention,
    date: q.date || undefined,
    order: order.length > 1 ? order : undefined,
  };
}
