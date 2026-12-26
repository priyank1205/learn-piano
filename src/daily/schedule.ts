import { interruption, stepName, lessonName, phraseName } from './steps.ts';
import { pickedStage } from '../curriculum/entry.ts';
import { nextCheck, checkUrl, validVisit } from '../teaching/returns.ts';
import { aspectName, nextTransfer, sizeOf } from '../keyboard/range.ts';
import { isOwn } from '../lesson/plan.ts';
import { practiceFor, reviewFocus } from '../exam/review.ts';
import { stageOf, UPPER } from '../lesson/stages.ts';
import { recordUrl, trainingUrl } from '../performance/plan.ts';
import { piece } from '../song/catalog.ts';
import { afterDays, repairTask } from '../mastery/progression.ts';
import { examPlan } from '../exam/plan.ts';
import { preferences, freeDay } from '../planner/preferences.ts';
import { nextPerformance } from '../recital/plan.ts';
import { workUrl } from '../recital/programmes.ts';
import { barUrl } from '../song/skills/progress.ts';
import type { Settings, SessionRow, RepRow } from '../store/types.ts';
import { counts, dayStart, daysBetween, nextReturnMode } from '../store/weeks.ts';
import { techniquePlan } from '../technique/plan.ts';
import { dueDate, latestCheck } from '../validation/plan.ts';
import { coachedPlan, todayText, type CoachPlan, type Track } from './coach.ts';
import { studios, type Candidate } from './studios.ts';

export type Inputs = {
  settings: Settings;
  rows: readonly SessionRow[];
  reps: readonly RepRow[];
  now: number;
};
export type Today = {
  dismissed?: string;
  minutes?: number;
  partner?: boolean;
  audience?: boolean;
  teacher?: boolean;
  rest?: boolean;
  later?: string[];
};
export type Activity = {
  id: string;
  area:
    | 'artistry'
    | 'independence'
    | 'musicianship'
    | 'coaching'
    | 'range'
    | 'stage'
    | 'expression'
    | 'ensemble'
    | 'live'
    | 'concert'
    | 'diploma'
    | 'teacher'
    | 'recital'
    | 'validation';
  title: string;
  label: string;
  cue: string;
  why: string;
  href: string;
  whole?: boolean;
  retest?: boolean;
};
type Visit = { task: Activity; started: number; total: number };
export type Outcome = 'steady' | 'again';
type Reflection = Pick<Activity, 'area' | 'id' | 'title'> & {
  ts: number;
  outcome: Outcome;
  due?: number;
};
export type CoachState = {
  today?: Today & { ts: number };
  visit?: Visit;
  history?: Reflection[];
  /** Older reflections stay in the log, outside the coach's working window. */
  earlier?: Reflection[];
  teacher?: { id: string; ts: number; due?: number; retest: boolean; href: string };
};
export function choices(state: CoachState | undefined, now: number): Today {
  const t = state?.today;
  return t && t.ts <= now && dayStart(t.ts) === dayStart(now) ? t : {};
}
export function adjust(
  state: CoachState | undefined,
  now: number,
  patch: Today
): CoachState {
  return { ...state, today: { ...choices(state, now), ...patch, ts: now } };
}
export function currentVisit(state: CoachState | undefined, now: number) {
  const v = state?.visit;
  return v && v.started <= now && dayStart(v.started) === dayStart(now) ? v : undefined;
}
export function begin(
  state: CoachState | undefined,
  now: number,
  task: Activity,
  total: number
): CoachState {
  return {
    ...adjust(state, now, { minutes: total }),
    visit: { started: now, task, total },
  };
}
export function reflect(
  state: CoachState | undefined,
  now: number,
  outcome: Outcome | 'skip'
): CoachState {
  const visit = currentVisit(state, now);
  if (!visit) return state ?? {};
  const { id, area, title, retest, href } = visit.task;
  const cleared = { ...state, visit: undefined };
  if (outcome === 'skip')
    return adjust(cleared, now, { later: [...(choices(state, now).later ?? []), id] });
  const due =
    outcome === 'again'
      ? afterDays(now, 1)
      : area === 'teacher' && !retest
        ? afterDays(now, 2)
        : undefined;
  const record = { id, area, title, ts: now, outcome, due };
  const history = [record, ...(state?.history ?? [])];
  return {
    ...cleared,
    history: history.slice(0, 60),
    earlier:
      history.length > 60
        ? [...(state?.earlier ?? []), ...history.slice(60)]
        : state?.earlier,
    teacher:
      area === 'teacher'
        ? { id, ts: now, due, retest: outcome === 'steady', href }
        : state?.teacher,
  };
}

export function handsOff(s: Settings, rows: readonly SessionRow[], now: number) {
  const today = (ts: number) => ts <= now && ts >= dayStart(now);
  const x = s.musicality?.expression;
  return !!(
    techniquePlan(rows, now, s.technique).pause ||
    rows.some((r) => today(r.startTs) && r.daily?.coach?.technique?.rest) ||
    s.live?.entries?.some((e) => today(e.ts) && e.outcome === 'stopped') ||
    s.diploma?.reviews?.some((e) => today(e.ts) && !e.ease) ||
    s.recital?.reviews?.some((e) => today(e.ts) && e.checks.ease === false) ||
    x?.reviews?.some((e) => today(e.ts) && e.result === 'uneasy') ||
    x?.performances?.some((e) => today(e.ts) && e.result === 'uneasy')
  );
}

// An exam review can also appear as a note on a take. Use its original
// identity so one comment never creates two separate assignments.
function teacherTask(
  { settings: s, rows, now }: Inputs,
  coach: CoachPlan
): Candidate | undefined {
  const focus = reviewFocus(s.exam?.reviews, now);
  const latest = s.exam?.reviews
    ?.filter((r) => r.ts <= now)
    .toSorted((a, b) => b.ts - a.ts)[0];
  const note = s.portfolio?.notes
    ?.filter(
      (n) => n.ts <= now && n.source === 'teacher' && n.next && !n.done && n.text.trim()
    )
    .toSorted((a, b) => b.ts - a.ts)[0];
  const linked =
    latest && s.portfolio?.notes?.find((n) => n.id === latest.id && n.ts <= now);
  const review =
    latest && (!note || latest.ts >= note.ts) && !linked?.done ? latest : undefined;
  const target = review ?? note;
  if (!target || (review && !review.next.trim() && focus?.review !== review)) return;
  const id = 'teacher:' + target.id + ':' + target.ts;
  const saved = s.coach?.teacher;
  const previous = saved?.id === id && saved.ts <= now ? saved : undefined;
  if (previous && (!previous.due || previous.due > now)) return;
  const retest = previous?.retest;
  const criterion = review && focus?.review === review ? focus.criterion : undefined;
  const exercise = criterion && practiceFor[criterion.id];
  const take =
    target.entry &&
    [
      ...(s.portfolio?.sketches ?? []),
      ...rows
        .filter((r) => r.startTs <= now)
        .flatMap((r) => [
          ...(r.song?.recordings ?? []),
          ...(r.studies ?? []).flatMap((a) => (a.performance ? [a.performance] : [])),
        ]),
    ].find((p) => p.ts <= now && p.id === target.entry);
  const selection = take && take.selection;
  const requested = note?.id === target.id ? note.bar : undefined;
  const bar =
    selection && requested && requested >= selection.from && requested <= selection.to
      ? requested
      : undefined;
  const passage =
    selection &&
    (bar
      ? {
          ...selection,
          from: Math.max(selection.from, bar - 1),
          to: Math.min(selection.to, bar + 1),
        }
      : selection);
  let href =
    previous?.href ??
    (target.entry
      ? '#/portfolio?take=' + encodeURIComponent(target.entry)
      : coach.place && (!exercise || criterion?.id === 'fluency')
        ? barUrl(coach.place)
        : (exercise?.href ?? '#/songs'));
  if (passage && take) {
    href = retest
      ? recordUrl(passage, undefined, bar ? undefined : take.id)
      : trainingUrl(passage, 'repair', take.id) + (bar ? '&bar=' + bar : '');
  }
  const work = passage
    ? piece(passage.song).title + (bar ? ' · Bar ' + bar : '')
    : undefined;
  return {
    area: 'teacher',
    id,
    label: (review?.by || 'Teacher') + ' · ' + (work ?? criterion?.title ?? 'Feedback'),
    title: retest
      ? 'Try it without a warm-up'
      : work
        ? 'Rehearse the passage'
        : (exercise?.title ?? 'Rehearse your teacher’s note'),
    why: retest
      ? 'Play it once without a run-up, then compare with the note.'
      : 'Choose one phrase. Try it slowly, then in context.',
    cue: review ? review.next.trim() || criterion!.levels[2] : note!.text,
    href,
    retest,
    priority: previous ? 102 : 84,
  };
}

function decide(
  input: Inputs,
  coach: CoachPlan,
  today: Today,
  stage: number,
  total: number
): Activity | undefined {
  const { settings: s, rows, now } = input;
  const { options } = studios(input, total, today);
  // Offer the bridge once after verified mastery, respecting an explicit opt-out.
  if (
    coach.diplomaReady &&
    s.diploma?.active === undefined &&
    !s.coach?.history?.some(
      (h) => h.id === 'diploma:start' && h.outcome === 'steady' && h.ts <= now
    )
  ) {
    options.push({
      area: 'diploma',
      id: 'diploma:start',
      title: 'Choose your first concert work',
      label: 'Diploma studio',
      cue: 'Open the first work and try its opening passage.',
      why: 'Your selected stages are complete. Choose Add to Practise to keep going.',
      href: '#/diploma',
      priority: 82,
    });
  }
  const follow = nextCheck(s, now);
  if (follow) {
    const cold = follow.outcome === 'rejoined';
    options.push({
      id: 'coaching:' + follow.created,
      area: 'coaching',
      title: follow.spot.title + ' · ' + follow.spot.label,
      label: cold ? 'Try from memory' : 'A tricky spot',
      cue: cold
        ? 'Play this short group once before hearing the model.'
        : 'Start with one small change. Then put it back into the phrase.',
      why: cold
        ? 'Last time you played it without lights. See what stayed with you.'
        : 'The short exercise and the whole phrase still need to come together.',
      href: checkUrl(follow),
      priority: 70,
    });
  }
  const target = nextTransfer(s, now);
  if (target) {
    const { id, aspect, bar, href } = target;
    options.push({
      area: 'range',
      id: 'range:' + id + ':' + bar + ':' + aspect,
      title: (isOwn(id) ? 'Your piece' : piece(id).title) + ' · Bar ' + bar,
      label: '88 keys · ' + aspectName[aspect],
      cue:
        aspect === 'range'
          ? 'Listen once. Land on the written notes slowly.'
          : aspect === 'voicing'
            ? 'Bring out the melody over the bass.'
            : 'Listen for a clean change of harmony.',
      why: 'This bar changed octaves on your smaller keyboard. Keep the rest of your progress.',
      href,
      priority: 68,
    });
  }
  const check = coach.checkpoint;
  if (total >= 10 && coach.proof)
    options.push({
      ...coach.proof,
      area: 'stage',
      why: 'A separate check on fresh music. Your lesson progress stays saved.',
      priority: 74,
    });
  if (check?.task) {
    const t = check.task;
    options.push({
      ...t,
      id:
        t.kind === 'repair'
          ? 'repair:' + t.id + ':' + t.repairPhase
          : 'stage:' + check.stage.stage.id + ':' + t.id,
      area: 'stage',
      why: 'Stage ' + (check.stage.number + 1),
      href: t.href + '&checkpoint=' + check.stage.stage.id,
      priority: 80,
    });
  } else if (total >= 10 && (s.path?.checkLater?.midi ?? 0) <= now) {
    // Papers can also be taken directly, before the end of a stage or
    // during Diploma. Keep a route back to those independent attempts.
    const candidates = examPlan(rows, now)
      .stages.slice(pickedStage(s))
      .flatMap((st) =>
        st.status.flatMap((p) => {
          const r = p.repair;
          if (
            !r ||
            p.tomorrow ||
            r.waiting ||
            (s.path?.checkLater?.[r.stage + '/' + r.paper] ?? 0) > now
          )
            return [];
          return [r];
        })
      )
      .sort((a, b) => b.lastTs - a.lastTs);
    const r = candidates[0];
    if (r)
      options.push({
        ...repairTask(r),
        area: 'stage',
        id: 'repair:' + r.stage + '/' + r.paper + ':' + r.phase,
        why: 'A short return to the last missed paper.',
        priority: 80,
        ...(r.ready ? { label: 'Unseen exam', href: r.link } : {}),
      });
  }
  if (total >= 10) {
    const teacher = teacherTask(input, coach);
    if (teacher) options.push(teacher);
    const validation = latestCheck(s.validation, now);
    if (validation && dueDate(validation.ts) <= now)
      options.push({
        id: 'validation',
        area: 'validation',
        label: 'Weekly check',
        title: 'What stayed with you?',
        why: 'Your last check is due for a return.',
        cue: 'Try it once before warming up. Compare the result with last week.',
        href: '#/journey?progress',
        priority: 68,
      });
    const recital = nextPerformance(s, rows, now, stage);
    if (
      !check?.task &&
      recital &&
      (!recital.days ||
        recital.heard ||
        recital.fix ||
        recital.source === 'self' ||
        today.teacher ||
        (recital.source === 'listener' && today.audience)) &&
      (recital.index < UPPER || total >= 30 || recital.fix)
    ) {
      options.push({
        id: 'recital:' + recital.w.id,
        area: 'recital',
        title: recital.w.title,
        label: 'Stage ' + (recital.index + 1) + ' · ' + recital.status,
        why: recital.fix
          ? 'Follow up on your last performance.'
          : 'A complete take connects your lessons.',
        cue:
          recital.fix?.r.note ||
          'Play once without stopping. Listen back before reviewing.',
        href: workUrl(recital.w),
        priority: recital.fix ? 74 : 52,
        whole: !recital.fix,
      });
    }
  }
  const history = (s.coach?.history ?? []).filter((h) => h.ts <= now);
  const lastRoutine =
    rows.findLast((r) => r.daily && counts(r) && r.startTs <= now)?.startTs ?? 0;
  // Keep ordinary skill practice in the rotation. Time-sensitive invitations
  // and a specific repair can interrupt it, but everyday studios take turns.
  const last = history[0];
  const regularDue = last && last.ts > lastRoutine && daysBetween(last.ts, now) <= 2;
  const ranked = options
    .flatMap((task) => {
      if (today.later?.includes(task.id)) return [];
      const recent = history.find((h) => h.area === task.area);
      const tried = history.find((h) => h.id === task.id);
      // If a repair is still open after a visit, give ordinary practice
      // a turn. A successful join gets its cold return on the very next day.
      if (task.id.startsWith('repair:') && tried && daysBetween(tried.ts, now) < 2)
        return [];
      // Keep new lessons moving while closing earlier stages. A paper set
      // already under way has a deadline. A cold retest also keeps its turn.
      if (
        regularDue &&
        task.area === 'stage' &&
        last.area === 'stage' &&
        check?.task?.kind !== 'repair' &&
        !(
          check?.task?.kind === 'exam' &&
          (check.exam.count > 0 || check.exam.status.some((p) => p.repair?.ready))
        )
      )
        return [];
      const retry = tried?.outcome === 'again';
      const ts = Math.max(task.last ?? 0, recent?.ts ?? 0);
      const age = ts ? daysBetween(ts, now) : 14;
      if (
        task.priority < 90 &&
        (age === 0 || (regularDue && !retry && task.priority < 80))
      )
        return [];
      const priority =
        task.priority >= 80
          ? task.priority
          : retry
            ? 78
            : task.priority + Math.min(14, age) - (age <= 2 ? 32 : 0);
      return [{ task, priority }];
    })
    .sort((a, b) => b.priority - a.priority);
  return ranked[0]?.task;
}

export function planDay(
  input: Inputs,
  opts: { minutes?: number; choice?: Track; routine?: boolean } = {}
) {
  const { settings: s, rows, now, reps } = input;
  const today = choices(s.coach, now);
  const stage = stageOf(s, rows, now);
  const upper = stage >= UPPER;
  const advanced = !!(
    upper ||
    s.live?.active ||
    s.independent?.active ||
    s.independence?.active ||
    s.musicianship?.active ||
    s.ensemble?.active ||
    s.concert?.pinned ||
    s.musicality?.expression?.active ||
    s.diploma?.active
  );
  const pause = handsOff(s, rows, now);
  const free = freeDay(s.planner, now);
  const savedVisit = currentVisit(s.coach, now);
  const visit =
    savedVisit?.task.area === 'coaching' && !validVisit(savedVisit.task.href, s)
      ? undefined
      : savedVisit?.task.area === 'range' && sizeOf(s) !== 88
        ? undefined
        : savedVisit;
  const bookmark =
    !visit && !pause && !today.rest && !opts.minutes && !opts.routine && !opts.choice
      ? interruption(rows, now, today.dismissed)
      : undefined;
  const requested =
    opts.minutes ||
    bookmark?.total ||
    today.minutes ||
    preferences(s.planner, stage).minutes;
  const gentle =
    nextReturnMode(
      rows.filter((r) => r.startTs <= now),
      now
    ) !== 'normal';
  const routine = !!(opts.routine || opts.choice);
  const extended = !gentle && (upper || (advanced && !routine));
  const budget =
    requested === 3
      ? 3
      : extended
        ? Math.min(60, Math.max(10, Math.round(requested)))
        : 10;
  const windowMinutes = visit?.total ?? budget;
  const minutes: 3 | 10 = windowMinutes === 3 ? 3 : 10;
  // A listener or teacher is available only when the pianist says so.
  // Reuse the stage's own solo fallback without changing a saved deferral.
  const checkLater = { ...s.path?.checkLater };
  const tomorrow = afterDays(now, 1);
  if (!today.teacher) {
    checkLater.teacher = Math.max(checkLater.teacher ?? 0, tomorrow);
    if (!today.audience)
      checkLater.listener = Math.max(checkLater.listener ?? 0, tomorrow);
  }
  const suggested = coachedPlan(
    { ...s, path: { ...s.path, checkLater } },
    reps,
    rows,
    now,
    minutes,
    opts.choice,
    windowMinutes > 10 && upper
  );
  // A fresh plan may have a different tune or assignment. Missing optional
  // fields in the saved lesson must stay absent after a JSON round trip.
  const coach: CoachPlan = bookmark
    ? {
        options: [],
        gentle: suggested.gentle,
        ...bookmark.lesson,
        focus: bookmark.focus,
        alternate: bookmark.alternate,
      }
    : suggested;
  const last = s.coach?.history?.find((h) => h.ts <= now && h.ts >= dayStart(now));
  const timed = rows.findLast(
    (r) =>
      r.daily &&
      counts(r) &&
      (r.endTs ? r.endTs <= now : today.dismissed === r.id) &&
      r.startTs <= now &&
      r.startTs >= dayStart(now)
  );
  const resting = pause || today.rest;
  const completed = !routine && !bookmark && !!(last || timed);
  const lead = resting
    ? undefined
    : (visit?.task ??
      (!routine && !bookmark && !completed && !coach.gentle
        ? decide(input, coach, today, stage, windowMinutes)
        : undefined));
  // Before set pieces, extra time is an option, never an automatic jump to Stage 6.
  const total = lead || upper ? windowMinutes : minutes;
  const mode = resting
    ? ('rest' as const)
    : visit
      ? ('resume' as const)
      : completed
        ? ('done' as const)
        : lead
          ? ('focus' as const)
          : ('timed' as const);
  const title =
    mode === 'rest'
      ? 'Rest your hands'
      : mode === 'done'
        ? 'That’s enough for today'
        : bookmark
          ? stepName(bookmark.step, coach)
          : (lead?.title ?? lessonName(coach) ?? phraseName(coach));
  const detail =
    mode === 'rest'
      ? 'Leave the keys for today. Listen if you like, or simply stop here.'
      : mode === 'done'
        ? last
          ? last.title +
            ' · ' +
            (last.outcome === 'again' ? 'Worth another look.' : 'Reflection saved.')
          : (timed?.daily?.takeaway ?? 'Practice saved.')
        : bookmark
          ? 'Pick up at the start of this step. Your earlier playing is saved.'
          : lead
            ? lead.label + ' · ' + lead.cue
            : todayText({ ...coach, checkpoint: undefined });
  const action =
    mode === 'resume' || bookmark
      ? 'Resume practice'
      : mode === 'done'
        ? 'See recap'
        : mode === 'rest'
          ? 'Open rest day'
          : 'Practise';
  return {
    mode,
    title,
    detail,
    action,
    lead,
    coach,
    total,
    minutes,
    windowMinutes,
    bookmark,
    extended,
    routine,
    advanced,
    upper,
    stage,
    today,
    free,
    pause,
    last,
    timed,
  };
}
export type DayPlan = ReturnType<typeof planDay>;

// Only direct Practise requests may start or resume work. The plain daily
// route remains the plan editor and the explicit reflection destination.
export function destination(day: DayPlan) {
  if (day.mode !== 'focus' && day.mode !== 'resume') return;
  const href = day.lead?.href;
  return href && /^#\/[a-z]/.test(href) && !/^#\/daily(?:\?|$)/.test(href)
    ? href
    : undefined;
}
