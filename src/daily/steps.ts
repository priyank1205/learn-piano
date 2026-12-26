import { dayStart, counts } from '../store/weeks.ts';
import type { SessionRow } from '../store/types.ts';
import { music, stages, type Focus, type Minutes } from './music.ts';
import { phraseFor, studies } from './etudes.ts';
import type { CoachPlan } from './coach.ts';

// Only a boundary is resumable. Never replay an answered drill, carry held
// keys or copy grades, takes and elapsed time into another session row.
export type Step = 1 | 'lesson' | 2 | 3 | 4;
export type Bookmark = {
  step: Step;
  lesson?: Pick<
    CoachPlan,
    'pick' | 'tune' | 'rehearsal' | 'place' | 'adaptation' | 'gentle' | 'etude'
  >;
  focus: Focus;
  alternate: boolean;
  minutes: Minutes;
  total: number;
};
export function lessonName(plan: CoachPlan) {
  return (
    plan.tune?.title ??
    (plan.adaptation?.apply || plan.rehearsal ? plan.adaptation?.work : undefined) ??
    plan.pick?.title
  );
}
export function stepName(step: Step, plan: CoachPlan) {
  return step === 'lesson' ? (lessonName(plan) ?? stages[2]) : stages[step];
}
export function sessionSteps(plan?: CoachPlan) {
  const names: string[] = [...stages];
  if (plan?.pick) names.splice(2, 0, lessonName(plan) ?? 'Your lesson');
  return names;
}
export function placeInSession(stage: number, lesson: boolean, plan?: CoachPlan) {
  const names = sessionSteps(plan);
  const index = lesson ? 2 : stage + Number(!!plan?.pick && stage >= 2);
  return { index, count: names.length - 1, name: names[index], next: names[index + 1] };
}
export function interruption(
  rows: readonly SessionRow[],
  now: number,
  dismissed?: string
) {
  const today = dayStart(now);
  // Opening Resume and leaving before playing should keep the earlier work.
  const latest = rows.findLast(
    (r) =>
      r.daily &&
      r.startTs >= today &&
      r.startTs <= now &&
      (!r.endTs || r.endTs <= now) &&
      (!r.daily.bookmark || counts(r))
  );
  const mark = latest?.daily?.bookmark;
  if (
    !latest ||
    latest.id === dismissed ||
    !mark ||
    !Object.hasOwn(music, mark.focus) ||
    ![1, 'lesson', 2, 3, 4].includes(mark.step) ||
    ![3, 10].includes(mark.minutes) ||
    (mark.minutes === 3 && (mark.total !== 3 || mark.step === 'lesson')) ||
    !Number.isInteger(mark.total) ||
    mark.total < mark.minutes ||
    mark.total > 60
  )
    return;
  return { ...mark, id: latest.id };
}
export function opening(plan: CoachPlan) {
  if (plan.assignment)
    return 'Start with a short passage. Follow the first marked notes.';
  if (plan.musicality) return 'Start with “' + plan.musicality.title + '”.';
  if (plan.technique) return 'Start with “' + plan.technique.title + '”.';
  if (plan.study) return 'Start with “' + plan.study.lesson.title + '”.';
  if (plan.recall)
    return plan.gentle || plan.recall.guided
      ? 'Start with a familiar phrase. Follow the marked keys.'
      : 'Try the last phrase from memory. Help is there if you need it.';
  const study = plan.etude && studies.get(plan.etude.id);
  if (study) return 'Start with ' + study.cues[0]!.label + '. ' + study.tip;
  return 'Start on middle C. Follow the marked keys one at a time.';
}
export const phraseName = (plan: CoachPlan) =>
  phraseFor(plan.focus, plan.alternate, plan.etude?.id).title;
