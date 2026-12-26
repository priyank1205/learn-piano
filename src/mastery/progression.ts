import { floors } from '../curriculum/entry.ts';
import { journey, type Journey, type StageProgress } from '../curriculum/progress.ts';
import { stageUrl } from '../curriculum/syllabus.ts';
import {
  examPlan,
  paperNames,
  WINDOW_DAYS,
  type Standing,
  type Paper,
} from '../exam/plan.ts';
import { programmePlan, type WorkPlan } from '../recital/plan.ts';
import { trainingUrl } from '../performance/plan.ts';
import { workUrl, recallScore } from '../recital/programmes.ts';
import type { Settings, SessionRow } from '../store/types.ts';
import { daysBetween } from '../store/weeks.ts';
import {
  skillPlans,
  skillProfile,
  skillNeed,
  stageMastery,
  subjects,
  stepUrl,
  type SkillProfile,
} from './skills.ts';

export type Check = {
  kind: 'skill' | 'exam' | 'performance' | 'rehearsal';
  id: string;
  label: string;
  title: string;
  cue: string;
  href: string;
  needs?: 'midi' | 'teacher' | 'listener';
};
type Wait = { title: string; until: number; key?: string };

export function afterDays(now: number, days: number) {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
}

// This only changes the order of invitations. The underlying exams and
// programme keep their own rules, even if someone opens one directly.
export function reschedule(settings: Settings, now: number, key: string, days: number) {
  const checkLater = Object.fromEntries(
    Object.entries(settings.path?.checkLater ?? {}).filter(
      ([k, t]) => k !== key && t > now
    )
  );
  if (days) checkLater[key] = afterDays(now, days);
  return { ...settings.path, checkLater };
}

function skillTask(skill: SkillProfile, stage: number): Check {
  const { key, band, placement } = skill;
  // A consciously lower individual placement gets a bridge. A review from
  // another band must never obscure the actual missing stage assignment.
  const bridge =
    placement && placement.number < stage
      ? skill.all.find(
          (p) =>
            p.index >= floors[key][placement.number]! &&
            p.index < band[0]!.index &&
            !p.met
        )
      : undefined;
  const step = bridge ?? band.find((p) => !p.met)!;
  return {
    kind: 'skill',
    id: key + '/' + step.id,
    label: subjects[key].title + (bridge ? ' · Build up to this stage' : ''),
    title: step.title,
    cue:
      (step.repair ?? step.next ?? subjects[key].instruction) + ' ' + step.evidence + '.',
    href: stepUrl(key, step, true),
    needs: key === 'reading' || key === 'ear' || key === 'technique' ? 'midi' : undefined,
  };
}

function performanceTask(p: WorkPlan): Check {
  const needs =
    !p.heard && p.days && p.recalled && !p.fix && !p.fresh && p.source !== 'self'
      ? p.source
      : undefined;
  return {
    kind: 'performance',
    id: 'work/' + p.w.id,
    label: 'Performance · ' + p.status,
    title: p.w.title,
    cue: needs
      ? 'Play the whole piece for a ' + needs + ' and save what they heard.'
      : p.fix && !p.repaired
        ? p.fix.r.note || 'Slow down the join, then play through it.'
        : p.fresh
          ? 'Listen back once and save a review.'
          : p.days && !p.recalled
            ? 'Start from the middle at bar ' + p.w.restart + ' without looking.'
            : p.days
              ? 'Play it all the way through and save a second day’s review.'
              : 'Prepare one complete performance. You’ll return on a different day.',
    href: workUrl(p.w),
    needs,
  };
}

function examTask(exam: Standing, paper: Paper): Check {
  return {
    kind: 'exam',
    id: exam.stage + '/' + paper,
    label: 'Unseen exam · ' + exam.count + ' of 4 passed',
    title: paperNames[paper],
    cue:
      'One fresh paper. You get one try today. Pass all four within ' +
      WINDOW_DAYS +
      ' days.',
    href: '#/exam?stage=' + exam.stage + '&paper=' + paper,
    needs: 'midi',
  };
}

// If the only missing evidence is on another day or with another person,
// rehearse a middle entry once. It can never stand in for a performance.
function soloPractice(
  p: WorkPlan,
  rows: readonly SessionRow[],
  now: number
): Check | undefined {
  if (
    rows.some((r) =>
      r.studies?.some(
        (a) =>
          a.ts <= now &&
          daysBetween(a.ts, now) === 0 &&
          a.rehearsal?.kind === 'memory' &&
          a.rehearsal.selection.song === p.w.id
      )
    )
  )
    return;
  return {
    kind: 'rehearsal',
    id: 'memory/' + p.w.id,
    label: 'Solo rehearsal · From memory',
    title: p.w.title,
    cue:
      'While you wait, start at bar ' +
      p.w.restart +
      ' and play two bars from memory. Your performance check stays open.',
    href: trainingUrl(recallScore(p.w), 'memory') + '&programme=' + p.w.id,
  };
}

// Journey owns the lesson sequence. Mastery is derived, never another
// completion flag to migrate or synchronise with independent course records.
export function progression(
  settings: Settings,
  rows: readonly SessionRow[],
  now: number,
  path: Journey = journey(settings, rows, now),
  plans = skillPlans(settings, rows, now),
  exams = examPlan(rows, now, path.active.number, path.start)
) {
  function assess(stage: StageProgress) {
    const i = stage.number;
    const profile = skillProfile(settings, plans, i, now);
    const exam = exams.stages[i]!;
    const programme = programmePlan(i, settings, rows, now);
    const proof = stageMastery(stage, profile, exam, programme.done);
    const options: Check[] = [];
    const waiting: Wait[] = [];
    const tomorrow = afterDays(now, 1);
    const later = settings.path?.checkLater ?? {};
    function offer(candidate: Check) {
      const key =
        candidate.needs && (later[candidate.needs] ?? 0) > now
          ? candidate.needs
          : candidate.id;
      const until = later[key];
      if (until && until > now) {
        if (!waiting.some((w) => w.key === key))
          waiting.push({
            key,
            title:
              key === 'midi'
                ? 'MIDI checks'
                : key === 'teacher'
                  ? 'Teacher feedback'
                  : key === 'listener'
                    ? 'Listener feedback'
                    : candidate.title,
            until,
          });
      } else options.push(candidate);
    }
    if (stage.done && !proof.complete) {
      if (plans.technique.pause) {
        waiting.push({ title: 'Return after resting your hands', until: tomorrow });
      } else {
        const { ranked } = skillNeed(plans, settings, i, now);
        const missing = ranked
          .map(({ key }) => profile.find((p) => p.key === key)!)
          .filter((p) => !p.met);
        // Close a recent gap first. Finish a started exam set before the
        // window expires, then work through the remaining skills.
        const repairs = missing.filter(
          (s) =>
            s.band.some(
              (p) => !p.met && p.repair && p.latest && daysBetween(p.latest.ts, now) <= 14
            ) ||
            (!proof.checked &&
              exam.count > 0 &&
              exam.status.some((p) => p.paper === s.key && !p.passed))
        );
        const papers = () => {
          if (proof.checked) return;
          for (const paper of exam.status) {
            if (paper.open) offer(examTask(exam, paper.paper));
            if (paper.tomorrow)
              waiting.push({
                title: paperNames[paper.paper] + ' paper',
                until: tomorrow,
              });
          }
        };
        for (const s of repairs) offer(skillTask(s, i));
        if (exam.count) papers();
        for (const s of missing) if (!repairs.includes(s)) offer(skillTask(s, i));
        if (!exam.count) papers();
        // Keep solo work available even when a reviewer isn't.
        const works = programme.pieces.filter((p) => !p.done);
        const reviews: Check[] = [];
        for (const p of works.sort(
          (a, b) => Number(b === programme.next) - Number(a === programme.next)
        )) {
          if (p.rest || p.pending) {
            waiting.push({ title: p.w.title, until: tomorrow });
            continue;
          }
          const candidate = performanceTask(p);
          if (candidate.needs) reviews.push(candidate);
          else offer(candidate);
        }
        reviews.forEach(offer);
        if (!options.length) {
          const solo = works.find(
            (p) =>
              p.pending ||
              (p.recalled && !p.heard && !!p.days && !p.fix && !p.fresh && !p.rest)
          );
          const rehearsal = solo && soloPractice(solo, rows, now);
          if (rehearsal) offer(rehearsal);
        }
      }
    }
    return {
      stage,
      ...proof,
      exam,
      programme,
      profile,
      task: options[0],
      waiting: waiting.sort((a, b) => a.until - b.until),
    };
  }
  const cache = new Map<number, ReturnType<typeof assess>>();
  function at(stage: StageProgress) {
    if (!cache.has(stage.number)) cache.set(stage.number, assess(stage));
    return cache.get(stage.number)!;
  }
  // Follow the chosen start. Don't send someone back to a skipped stage,
  // or let yesterday’s locked paper stop another available check.
  let pending: ReturnType<typeof assess> | undefined;
  let next: ReturnType<typeof assess> | undefined;
  for (const stage of path.stages.slice(path.start)) {
    if (!stage.done) break;
    const check = at(stage);
    if (check.complete) continue;
    pending ??= check;
    if (check.task?.kind === 'rehearsal') next ??= check;
    else if (check.task) {
      next = check;
      break;
    }
  }
  const ready = path.finished && !pending;
  const focus =
    next?.stage ?? (path.finished ? pending?.stage : undefined) ?? path.active;
  const href = ready ? '#/diploma' : stageUrl(focus.stage);
  return { path, at, pending, next, ready, focus, href };
}
export type Progression = ReturnType<typeof progression>;
export type Checkpoint = ReturnType<Progression['at']>;
