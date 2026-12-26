import { key, same } from '../artistry/plan.ts';
import { afterDays } from '../mastery/proof.ts';
import {
  diagnose,
  diagnosisPlan,
  type DiagnosisEntry,
  type DiagnosisEvent,
} from './diagnosis.ts';
import type { MusicSource } from './sources.ts';
import { advanceStage, stagePlan, type StageEvent } from './stage.ts';

export const studio = '#/independence';
export const journalUrl = (id: number) => studio + '?journal=' + id;
export const phases = ['Learn', 'Diagnose', 'Recall', 'Perform'] as const;
export type MapEntry = { name: string; cue: string };
export type Reading = { intent: string; method: string; sections: MapEntry[] };
export type Trial = {
  index: number;
  status: 'ready' | 'repeat';
  note: string;
  ts: number;
};
export type Return = {
  heard: string;
  ts: number;
  result: 'held' | 'lost' | 'help';
  compared: number;
};
export type Repair = {
  entries: DiagnosisEntry[];
  recall?: { ts: number; heard: string };
  check?: Return;
};
export type Project = {
  source: MusicSource;
  started: number;
  updated: number;
  solo: boolean;
  helped?: number;
  reading?: Reading & { ts: number };
  trials: Trial[];
  first?: { ts: number; note: string; minutes: number };
  repairs: Repair[];
  stage: (StageEvent & { ts: number })[];
  close?: { ts: number; lesson: string; own: boolean; performed: boolean };
};
export type State = {
  active?: boolean;
  current?: Project;
  parked?: Project[];
  history?: Project[];
};
export type Action =
  | { type: 'start'; source: MusicSource; solo: boolean }
  | { type: 'park' }
  | { type: 'resume'; started: number }
  | { type: 'hints' }
  | { type: 'map'; reading: Reading }
  | { type: 'section'; index: number; status: Trial['status']; note: string }
  | { type: 'piece'; note: string; minutes: number }
  | { type: 'diagnose'; event: DiagnosisEvent }
  | { type: 'recall'; heard: string }
  | { type: 'compare'; result: Return['result'] }
  | { type: 'stage'; event: StageEvent }
  | { type: 'finish'; lesson: string; own: boolean };
export type Send = (action: Action) => void;
export const projects = (s?: State) => [
  ...(s?.current ? [s.current] : []),
  ...(s?.parked ?? []),
  ...(s?.history ?? []),
];
export const selfLed = (p: Project) => !!(p.close?.own && p.solo && !p.helped);
export function notesClosed(p: Project) {
  const repair = p.repairs.at(-1);
  return !!repair && !repair.recall && diagnosisPlan(repair.entries).done;
}
export const valid = (s: string) => !!s && s.length <= 360 && !!key(s);
export const validMap = (r: Reading) =>
  valid(r.intent) &&
  valid(r.method) &&
  r.sections.length >= 2 &&
  r.sections.every((x) => valid(x.name) && valid(x.cue)) &&
  new Set(r.sections.map((x) => key(x.name))).size === r.sections.length;

export function progress(p: Project) {
  const sections =
    p.reading?.sections.map((part, index) => {
      const last = p.trials.findLast((x) => x.index === index);
      return { ...part, index, last, ready: last?.status === 'ready' };
    }) ?? [];
  const recent = p.trials.at(-1);
  const next =
    recent?.status === 'repeat' ? sections[recent.index] : sections.find((s) => !s.ready);
  return { sections, next, count: sections.filter((s) => s.ready).length };
}

function stepOf(p: Project | undefined, now: number) {
  function step(
    phase: number,
    id: string,
    title: string,
    cue: string,
    minutes = 10,
    due?: number
  ) {
    return {
      phase,
      id,
      title,
      cue,
      minutes,
      due,
      ready: due === undefined || now >= due,
      needsListener: false,
    };
  }
  if (!p)
    return step(
      0,
      'start',
      'Choose an unfamiliar piece',
      'Pick one complete work you can study from the score.'
    );
  if (!p.reading)
    return step(
      0,
      'map',
      p.solo ? 'Take the score away' : 'Read before you play',
      p.solo
        ? 'Take the whole score. Close the app and make your own plan.'
        : 'Listen inwardly, mark the shape and choose two places you can start.'
    );
  const { next } = progress(p);
  if (next)
    return step(
      0,
      'section',
      'Connect one section',
      'Work from your score, then test the join without a lead-in.'
    );
  if (!p.first)
    return step(
      0,
      'piece',
      'Join the whole piece',
      'Play from the beginning to the end away from the app. Record it if you can.'
    );
  const repair = p.repairs.at(-1)!;
  const d = diagnosisPlan(repair.entries);
  if (!d.done) return step(1, 'diagnose', d.title, d.cue);
  if (!repair.recall) {
    const due = afterDays(repair.entries.at(-1)!.ts, 1);
    return step(
      2,
      'recall',
      now < due ? 'Leave it overnight' : 'What stayed?',
      now < due
        ? 'You rejoined the phrase. Return another day before warming up.'
        : 'Keep your notes closed. Try a cold start, then play through the piece.',
      Math.max(10, p.first.minutes + 3),
      due
    );
  }
  if (!repair.check)
    return step(
      2,
      'compare',
      'Compare with your prediction',
      'Did the result match the standard you set?'
    );
  const concert = stagePlan(p.stage, p.source.title, now);
  if (!concert.done)
    return {
      ...step(3, 'stage', concert.title, concert.cue, concert.minutes, concert.due),
      ready: concert.ready,
      needsListener: concert.needsListener,
    };
  return step(
    3,
    'finish',
    'What will you take into the next score?',
    'Choose one habit you want to carry into a different piece.'
  );
}

export function plan(s: State | undefined, now: number) {
  const current = s?.current;
  const history = (s?.history ?? []).filter((x) => x.close && x.close.ts <= now);
  const solo = history.filter(selfLed);
  const performed = history.filter((x) => x.close!.performed);
  const latest = history[0];
  const resume = current
    ? undefined
    : s?.parked?.find((p) => p.updated <= now && stepOf(p, now).ready);
  const work = current ?? resume;
  const step = stepOf(work, now);
  const diagnosis = work?.repairs.at(-1);
  const substep =
    step.id === 'diagnose'
      ? diagnosisPlan(diagnosis!.entries).step
      : step.id === 'stage'
        ? stagePlan(work!.stage, work!.source.title, now).step
        : step.id;
  const completed = work ? step.phase : latest ? phases.length : 0;
  const summary = work
    ? step.title
    : latest
      ? 'Rehearsal journal · ' + solo.length + ' self-directed'
      : step.title;
  return {
    ...step,
    substep,
    current,
    history,
    latest,
    solo,
    performed,
    resume,
    diagnosis,
    completed,
    summary,
    available:
      step.ready && (work ? work.updated <= now : !s?.parked?.length && !solo.length),
    title: !current && resume ? 'Return to ' + resume.source.title : step.title,
    cue: !current && resume ? 'Pick up the project you set aside.' : step.cue,
    href: studio,
  };
}

function requireStep(ok: unknown): asserts ok {
  if (!ok)
    throw new Error(
      'This step has changed or is incomplete. Check your work and try again.'
    );
}

// Save decisions in order. A delayed observation is committed before the
// earlier prediction can be opened. No score, exam or readiness state is written.
export function update(state: State = {}, action: Action, now: number): State {
  const p = state.current;
  requireStep(Number.isFinite(now) && now > 0);
  if (action.type === 'start') {
    const source = action.source;
    requireStep(
      !p &&
        valid(source.title) &&
        !projects(state).some((x) => same(x.source, source) || x.started === now)
    );
    return {
      ...state,
      current: {
        started: now,
        updated: now,
        source,
        solo: action.solo,
        trials: [],
        repairs: [],
        stage: [],
      },
    };
  }
  if (action.type === 'resume') {
    const saved = state.parked?.find((x) => x.started === action.started);
    requireStep(!p && saved && saved.updated <= now);
    return { ...state, current: saved, parked: state.parked!.filter((x) => x !== saved) };
  }
  requireStep(p && now >= p.updated);
  if (action.type === 'park')
    return { ...state, current: undefined, parked: [p, ...(state.parked ?? [])] };
  const q = stepOf(p, now);
  const save = (patch: Partial<Project>): State => ({
    ...state,
    current: { ...p, ...patch, updated: now },
  });
  if (action.type === 'hints') {
    requireStep(q.id !== 'recall' && q.id !== 'compare');
    return save({ helped: p.helped ?? now });
  }
  requireStep(q.id === action.type && (q.ready || q.id === 'stage'));
  function replaceRepair(repair: Repair) {
    return [...p!.repairs.slice(0, -1), repair];
  }
  switch (action.type) {
    case 'map': {
      requireStep(validMap(action.reading));
      return save({ reading: { ...action.reading, ts: now } });
    }
    case 'section': {
      const section = progress(p).sections[action.index];
      requireStep(
        section &&
          !section.ready &&
          ['ready', 'repeat'].includes(action.status) &&
          (action.status === 'ready' || valid(action.note))
      );
      return save({
        trials: [
          ...p.trials,
          {
            index: action.index,
            status: action.status,
            note: action.note.trim(),
            ts: now,
          },
        ],
      });
    }
    case 'piece': {
      requireStep(
        valid(action.note) &&
          Number.isInteger(action.minutes) &&
          action.minutes > 0 &&
          action.minutes <= 240
      );
      return save({
        first: { ts: now, note: action.note.trim(), minutes: action.minutes },
        repairs: [{ entries: [] }],
      });
    }
    case 'diagnose': {
      const last = p.repairs.at(-1)!;
      return save({
        repairs: replaceRepair({ entries: diagnose(last.entries, action.event, now) }),
      });
    }
    case 'recall': {
      requireStep(valid(action.heard));
      return save({
        repairs: replaceRepair({
          ...p.repairs.at(-1)!,
          recall: { ts: now, heard: action.heard.trim() },
        }),
      });
    }
    case 'compare': {
      const last = p.repairs.at(-1)!;
      requireStep(['held', 'lost', 'help'].includes(action.result));
      const repairs = replaceRepair({
        ...last,
        check: { ...last.recall!, result: action.result, compared: now },
      });
      if (action.result !== 'held') repairs.push({ entries: [] });
      return save({ repairs, helped: action.result === 'help' ? now : p.helped });
    }
    case 'stage':
      return save({
        stage: advanceStage(p.stage, action.event, p.source.title, now),
        helped:
          'result' in action.event && action.event.result === 'help' ? now : p.helped,
      });
    case 'finish': {
      requireStep(valid(action.lesson) && typeof action.own === 'boolean');
      const concert = stagePlan(p.stage, p.source.title, now);
      const close = {
        ts: now,
        lesson: action.lesson.trim(),
        own: action.own,
        performed: concert.performed,
      };
      return {
        ...state,
        current: undefined,
        history: [{ ...p, updated: now, close }, ...(state.history ?? [])],
      };
    }
  }
}
