import { dayStart } from '../store/weeks.ts';
import { studio, chapters, studies } from './course.ts';
import { assignment, briefs, evaluateCreation, type Brief } from './briefs.ts';
import { applicationPlan } from './applications.ts';
import { contrast, keys, readings, rhythmFeedback, type Take } from './music.ts';
import { exact, usable } from './performanceCheck.ts';
import type { State } from './plan.ts';

export const professionalUrl = studio + '?professional';
export const briefUrl = (brief: Brief) => studio + '?brief=' + brief.id;
export const versionUrl = (b: Brief, ts: number) => briefUrl(b) + '&take=' + ts;
export const stages = ['Understand', 'Interpret', 'Adapt', 'Create'] as const;
export type Reading = 'short' | 'sing';
export type Session = {
  id: string;
  ts: number;
  started: number;
  key: number;
  transfer: boolean;
  heard?: boolean;
  guess?: number;
  corrected?: boolean;
  analysed?: boolean;
  short?: Take;
  sing?: Take;
  heardA?: boolean;
  heardB?: boolean;
  prefer?: Reading;
  why?: string;
  revealed?: boolean;
  retried?: boolean;
  adapted?: Take;
  accepted?: boolean;
  tip?: boolean;
  idea?: Take;
  firstIdea?: Take;
  replayed?: boolean;
  feedback?: string;
};
export type Delivery = Session &
  Required<Pick<Session, 'short' | 'sing' | 'prefer' | 'why' | 'adapted' | 'idea'>> & {
    reflect: 'clear' | 'revise';
  };
export type Report = {
  ts: number;
  key: number;
  transfer: boolean;
  midi: boolean;
  checks: boolean[];
  independent: boolean;
  focus: number;
  cue: string;
};
export type ProfessionalState = {
  selected?: boolean;
  drafts?: Record<string, Session>;
  results?: Record<string, Report[]>;
  versions?: Record<string, Delivery[]>;
};
export const step = (d: Session) =>
  !d.analysed ? 0 : !d.prefer ? 1 : !d.accepted ? 2 : 3;
export const material = (d: Session) =>
  assignment(
    briefs.find((b) => b.id === d.id)!,
    d.key,
    d.transfer
  );

export function openSession(
  state: State | undefined,
  brief: Brief,
  now: number
): Session {
  const saved = state?.professional?.drafts?.[brief.id];
  if (saved && saved.ts <= now) return saved;
  const rows = state?.professional?.results?.[brief.id]?.filter((r) => r.ts <= now) ?? [];
  const prior = rows[0];
  // Same-day repetitions keep the same material and cannot certify transfer.
  if (prior && prior.ts >= dayStart(now))
    return {
      id: brief.id,
      key: prior.key,
      transfer: prior.transfer,
      ts: now,
      started: now,
    };
  const base = rows.find((r) => r.midi) ?? prior;
  const key = prior ? (prior.key + 1) % keys.length : 0;
  return {
    id: brief.id,
    key: key === base?.key ? (key + 1) % keys.length : key,
    transfer: prior ? !prior.transfer : false,
    ts: now,
    started: now,
  };
}

export function keepSession(state: State | undefined, session: Session): State {
  const pro = state?.professional;
  return {
    ...state,
    professional: {
      ...pro,
      selected: pro?.selected ?? true,
      drafts: { ...pro?.drafts, [session.id]: session },
    },
  };
}

export function answer(d: Session, option: number): Session {
  const p = material(d);
  if (!d.heard || d.guess === p.answer) return d;
  const wrong = option !== p.answer;
  return {
    ...d,
    guess: option,
    corrected: d.corrected || wrong,
    feedback: wrong ? 'Listen again. ' + p.source.study.focus : undefined,
  };
}

export function ideaCheck(d: Session, take: Take) {
  const b = briefs.find((b) => b.id === d.id)!;
  return evaluateCreation(b, d.key, d.transfer, take);
}

export function submit(
  d: Session,
  mode: Reading | 'echo' | 'live' | 'sketch',
  take: Take
): Session {
  const p = material(d);
  if (mode === 'short' || mode === 'sing') {
    const check = exact(p.reading, take);
    if (!check.ok) return { ...d, feedback: check.text };
    return {
      ...d,
      [mode]: take,
      [mode === 'short' ? 'heardA' : 'heardB']: false,
      feedback: undefined,
    };
  }
  if (mode === 'echo') {
    const check = exact(p.adapted, take);
    if (!check.ok) return { ...d, retried: true, feedback: check.text };
    const issue = rhythmFeedback(take);
    return { ...d, adapted: take, retried: d.retried || !!issue, feedback: issue };
  }
  const check = ideaCheck(d, take);
  // Keep playable attempts so the learner can actually hear the diagnosis.
  if (!usable(take) || (!take.timed && take.notes.length !== p.writing.target.length))
    return { ...d, feedback: check.text };
  return {
    ...d,
    idea: take,
    firstIdea: d.firstIdea ?? d.idea,
    replayed: false,
    feedback: check.ok ? undefined : check.text,
  };
}

export function deliver(d: Session, reflect: Delivery['reflect']): Delivery | undefined {
  const { short, sing, prefer, why, adapted, idea } = d;
  if (
    !short ||
    !sing ||
    !prefer ||
    !why?.trim() ||
    !adapted ||
    !idea ||
    !d.heard ||
    !d.heardA ||
    !d.heardB ||
    !d.replayed ||
    !d.analysed ||
    !d.accepted ||
    d.guess !== material(d).answer
  )
    return;
  return { ...d, short, sing, prefer, why: why.trim(), adapted, idea, reflect };
}

export function assess(w: Delivery, rows: Report[]): Report {
  const p = material(w);
  const played = (take: Take) =>
    !take.screen && take.matched === true && !take.unreliable;
  const midi = [w.short, w.sing, w.adapted, w.idea].every((t) => !t.screen);
  const idea = ideaCheck(w, w.idea);
  const rhythm = rhythmFeedback(w.adapted);
  const comparison = [w.short, w.sing].every((t) => exact(p.reading, t).ok)
    ? contrast(p.reading, w.short, w.sing)
    : undefined;
  const checks = [
    !!w.heard && !w.corrected && w.guess === p.answer,
    !!w.heardA &&
      !!w.heardB &&
      !!w.why.trim() &&
      [w.short, w.sing].every(played) &&
      !!comparison?.distinct,
    !w.revealed &&
      !w.retried &&
      played(w.adapted) &&
      exact(p.adapted, w.adapted).ok &&
      Number.isFinite(w.adapted.rhythm) &&
      !rhythm,
    !w.tip &&
      !!w.replayed &&
      !w.idea.screen &&
      !!w.idea.timed &&
      idea.ok &&
      w.reflect === 'clear',
  ];
  const last = rows.find((r) => r.ts <= w.ts);
  const base = rows.find(
    (r) => r.ts < dayStart(w.started) && r.midi && r.transfer !== w.transfer
  );
  const independent =
    !!base &&
    !!last &&
    last.ts < dayStart(w.started) &&
    base.key !== w.key &&
    midi &&
    checks.every(Boolean);
  // A screen take is missing evidence, not a diagnosis. Prioritise an
  // explicit request to revise and specific musical feedback on any device.
  const needs = [
    !checks[0] && p.source.study.focus,
    !comparison?.distinct && (comparison?.message ?? readings(p.reading.study).second),
    rhythm || ((w.retried || w.revealed) && p.hint),
    w.tip ? p.tip : !w.idea.timed && 'Try your line live with the backing.',
  ];
  const focus = !idea.ok || w.reflect === 'revise' ? 3 : needs.findIndex(Boolean);
  const cue = !idea.ok
    ? idea.text
    : w.reflect === 'revise'
      ? p.tip
      : needs[focus] ||
        (independent
          ? 'Take this decision into a piece and ask a listener what changed.'
          : 'Return another day for a different passage in another key.');
  return {
    ts: w.ts,
    key: w.key,
    transfer: w.transfer,
    midi,
    checks,
    independent,
    focus,
    cue,
  };
}
export function finishSession(state: State | undefined, w: Delivery): State {
  const pro = state?.professional;
  const rows = pro?.results?.[w.id] ?? [];
  const drafts = { ...pro?.drafts };
  delete drafts[w.id];
  return {
    ...state,
    professional: {
      ...pro,
      selected: pro?.selected ?? true,
      drafts,
      results: { ...pro?.results, [w.id]: [assess(w, rows), ...rows] },
      versions: {
        ...pro?.versions,
        [w.id]: [w, ...(pro?.versions?.[w.id] ?? [])].slice(0, 3),
      },
    },
  };
}

export function professionalPlan(state: State | undefined, now: number) {
  const pro = state?.professional;
  const day = dayStart(now);
  const list = briefs.map((brief) => {
    const draft = pro?.drafts?.[brief.id];
    const rows = pro?.results?.[brief.id]?.filter((r) => r.ts <= now) ?? [];
    const last = rows[0];
    const passed = rows.find((r) => r.independent);
    return {
      brief,
      draft: draft && draft.ts <= now ? draft : undefined,
      last,
      passed,
      due: !!last && last.ts < day && !passed,
    };
  });
  const applications = chapters.map((_, i) => {
    const project = applicationPlan(state?.applications, i, now);
    const explored = list.filter((x) => x.brief.chapter === i).every((x) => x.last);
    return { ...project, i, explored };
  });
  const partial = list
    .filter((x) => x.draft)
    .sort((a, b) => b.draft!.ts - a.draft!.ts)[0];
  const project = partial
    ? undefined
    : (applications.find((a) => a.started && !a.done && a.ready) ??
      applications.find((a) => a.explored && a.ready && !a.done));
  const fresh = list.find((x) => !x.last);
  const due = list.filter((x) => x.due).sort((a, b) => a.last!.ts - b.last!.ts)[0];
  const latest = list
    .flatMap((x) => (x.last ? [x.last] : []))
    .sort((a, b) => b.ts - a.ts)[0];
  // Alternate returns with new work. Screen-only practice cannot trap the
  // player in a single assignment or prevent a repertoire project.
  const next =
    partial ?? (latest && !latest.transfer && latest.midi ? due : fresh) ?? fresh ?? due;
  const selected =
    pro?.selected ??
    (applications.some((a) => a.started) ||
      studies.every((t) => state?.history?.[t.id]?.some((r) => r.ts <= now)));
  const count = list.filter((x) => x.passed).length;
  const explored = list.filter((x) => x.last).length;
  const completed = applications.filter((a) => a.done).length;
  const href = project ? project.href : next ? briefUrl(next.brief) : undefined;
  const title = project
    ? project.title
    : (next?.brief.title ?? (count === list.length ? 'Keep exploring' : 'Let it settle'));
  const reminders = [
    'Sing the changing part before naming what it does.',
    'Make the second reading sound clearly different from the first.',
    'Sing the changed line in rhythm before you play.',
    'Plan the ending first, then invent a route to it.',
  ];
  const cue = project
    ? project.cue
    : next?.draft
      ? 'Continue at ' + stages[step(next.draft)] + '. Your earlier steps are saved.'
      : next?.due
        ? 'Different passage, new key. ' +
          (reminders[next.last!.focus] ?? 'Listen for what the new request needs.')
        : next
          ? next.brief.client + ' · ' + assignment(next.brief, 0, false).intent
          : count === list.length
            ? 'Revisit any assignment or ask a musician for feedback on a piece.'
            : 'Come back on a later day to try different music. You can replay your versions below.';
  return {
    selected,
    list,
    applications,
    project,
    latest,
    next,
    count,
    explored,
    completed,
    href,
    title,
    cue,
  };
}
