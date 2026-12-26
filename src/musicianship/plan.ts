import { rhythmFeedback } from './music.ts';
import { dayStart } from '../store/weeks.ts';
import { chapters, studies, studio, url, type Study } from './course.ts';
import {
  keys,
  readings,
  contrast,
  passage,
  response,
  writing,
  type Take,
} from './music.ts';

export const skills = ['Hear', 'Understand', 'Interpret', 'Create'] as const;
export type Phase = 0 | 1 | 2 | 3;
export type Draft = {
  id: string;
  started: number;
  ts: number;
  key: number;
  transfer: boolean;
  phase: Phase;
  helped?: boolean;
  misses?: number;
  guesses?: number;
  echo?: Take;
  analysis?: number;
  short?: Take;
  sing?: Take;
  prefer?: 'short' | 'sing';
  idea?: Take;
  firstIdea?: Take;
};
export type Work = Draft &
  Required<Pick<Draft, 'echo' | 'analysis' | 'short' | 'sing' | 'prefer' | 'idea'>> & {
    reflect: 'clear' | 'again';
  };
export type RecordOfStudy = {
  ts: number;
  key: number;
  midi: boolean;
  transfer: boolean;
  checks: boolean[];
  clean: boolean;
};
export type Project = {
  ts: number;
  work: string;
  intention: string;
  heard: string;
  change: string;
  listener: boolean;
};
export type State = {
  active?: boolean;
  professional?: import('./professional.ts').ProfessionalState;
  applications?: import('./applications.ts').ApplicationsState;
  // A revealed or attempted line stays assisted if restarted in the same
  // key today. A resumed in-progress take keeps its original flags.
  exposed?: Record<string, number>;
  drafts?: Record<string, Draft>;
  history?: Record<string, RecordOfStudy[]>;
  recordings?: Record<string, Work[]>;
  projects?: Record<number, Project[]>;
};
export const projectUrl = (n: number) => studio + '?project=' + (n + 1);
export function record(work: Work): RecordOfStudy {
  const study = studies.find((s) => s.id === work.id)!;
  const p = passage(study, work.key, work.transfer);
  const keysMatch = (t: Take) =>
    (t.screen || t.matched === true) &&
    t.notes.length === p.target.length &&
    t.notes.every((n, i) => n.pitch === p.target[i]);
  const midi = [work.short, work.sing, work.echo, work.idea].every((t) => !t.screen);
  const checks = [
    keysMatch(work.echo) &&
      !work.helped &&
      !work.misses &&
      (!work.transfer || !rhythmFeedback(work.echo)),
    work.analysis === p.answer && !work.guesses,
    keysMatch(work.short) &&
      keysMatch(work.sing) &&
      !work.short.unreliable &&
      !work.sing.unreliable &&
      contrast(p, work.short, work.sing).distinct,
    !!work.idea.timed &&
      !work.idea.unreliable &&
      response(writing(p), work.idea).ok &&
      work.reflect === 'clear',
  ];
  return {
    ts: work.ts,
    key: work.key,
    midi,
    transfer: work.transfer,
    checks,
    clean: midi && checks.every(Boolean),
  };
}
export function saveDraft(state: State | undefined, draft: Draft): State {
  const exposed = { ...state?.exposed, [draft.id + '/' + draft.key]: draft.ts };
  return { ...state, exposed, drafts: { ...state?.drafts, [draft.id]: draft } };
}
export function clearDraft(state: State | undefined, id: string): State {
  const drafts = { ...state?.drafts };
  delete drafts[id];
  return { ...state, drafts };
}
export function finish(state: State | undefined, w: Work): State {
  const { id } = w;
  const rows = state?.history?.[id] ?? [];
  const recordings = state?.recordings?.[id] ?? [];
  return {
    ...clearDraft(state, id),
    history: { ...state?.history, [id]: [record(w), ...rows] },
    recordings: { ...state?.recordings, [id]: [w, ...recordings].slice(0, 3) },
  };
}
export function saveProject(state: State | undefined, n: number, row: Project): State {
  return {
    ...state,
    projects: {
      ...state?.projects,
      [n]: [row, ...(state?.projects?.[n] ?? [])].slice(0, 4),
    },
  };
}
export function standing(s: State | undefined, study: Study, now: number) {
  const rows = (s?.history?.[study.id] ?? []).filter((r) => r.ts <= now);
  const draft = s?.drafts?.[study.id];
  const last = rows[0];
  const base = rows.find((r) => r.midi);
  const transferred = rows.find(
    (r) =>
      r.transfer &&
      r.clean &&
      rows.some((old) => old.midi && old.key !== r.key && old.ts < dayStart(r.ts))
  );
  const due =
    !!base &&
    !transferred &&
    base.ts < dayStart(now) &&
    (!last || last.ts < dayStart(now));
  const concern = (base ?? last)?.checks.findIndex((c) => !c) ?? -1;
  const guidance = [
    'Sing the line before playing. Try it once without isolating the part.',
    'Name the function of the changing chord before looking at the choices.',
    readings(study).second,
    'Play your own line with the backing. Listen and revise one change.',
  ];
  const live = draft && draft.ts <= now ? draft : undefined;
  return {
    study,
    draft: live,
    base,
    last,
    due,
    transferred,
    concern,
    hint: live
      ? 'Pick up at ' + skills[live.phase] + '. Your previous steps are here.'
      : due
        ? concern >= 0
          ? guidance[concern]!
          : 'Find another part in a different key, without the solo track.'
        : !last
          ? 'Start by singing one line inside a three-part texture.'
          : !last.midi
            ? 'You saved a sketch. Play all four steps on MIDI to start a transfer check.'
            : transferred
              ? 'Try another key or take the idea into a whole piece.'
              : 'Come back on a different day and carry the idea into another key.',
  };
}
export function start(
  s: State | undefined,
  study: Study,
  now: number,
  choice?: number
): Draft {
  const { base, last } = standing(s, study, now);
  const used = last?.key ?? -1;
  let key = choice ?? (used + 1) % keys.length;
  if (choice === undefined && base && key === base.key) key = (key + 1) % keys.length;
  const exposed = s?.exposed?.[study.id + '/' + key];
  const helped = exposed !== undefined && exposed >= dayStart(now) && exposed <= now;
  return {
    id: study.id,
    key,
    phase: 0,
    started: now,
    ts: now,
    helped,
    transfer: !!base && base.ts < dayStart(now) && key !== base.key,
  };
}
export function plan(s: State | undefined, now: number) {
  const list = studies.map((t) => standing(s, t, now));
  const partial = list
    .filter((x) => x.draft)
    .sort((a, b) => b.draft!.ts - a.draft!.ts)[0];
  const due = list.filter((x) => x.due).sort((a, b) => a.base!.ts - b.base!.ts)[0];
  const fresh = list.find((x) => !x.last);
  const missing = list.find((x) => !x.base) ?? list.find((x) => !x.transferred);
  const latest = list
    .flatMap((x) => (x.last ? [x.last] : []))
    .sort((a, b) => b.ts - a.ts)[0];
  const projects = chapters.map((chapter, i) => {
    const done = list.slice(i * 4, i * 4 + 4).filter((x) => x.last).length;
    const logged = s?.projects?.[i]?.find((r) => r.ts <= now);
    return { chapter, i, done, logged, ready: done === 4 && !logged };
  });
  const project = partial ? undefined : projects.find((x) => x.ready);
  const next = partial ?? due ?? fresh ?? missing ?? list[0]!;
  const title = project ? project.chapter.name : next.study.title;
  const hint = project
    ? 'Bring the idea into your own repertoire. Save what you heard and one revision.'
    : next.hint;
  const href = project ? projectUrl(project.i) : url(next.study);
  const count = list.filter((x) => x.transferred).length;
  const played = list.filter((x) => x.last).length;
  const areaCounts = skills.map((_, i) => list.filter((x) => x.base?.checks[i]).length);
  const available = !!(partial || project || due || fresh || (missing && !missing.base));
  return {
    list,
    projects,
    project,
    next,
    latest,
    title,
    hint,
    href,
    count,
    played,
    areaCounts,
    available,
    total: list.length,
  };
}
