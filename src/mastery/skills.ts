import {
  courses,
  entryFor,
  floors,
  courseStage,
  placedStage,
  startIndex,
  relevant,
  type Course,
} from '../curriculum/entry.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import type { StageProgress, StudyAttempt } from '../curriculum/progress.ts';
import { readingPlan, goal } from '../reading/levels.ts';
import { earPlan } from '../ear/lessons.ts';
import { theoryPlan, independent } from '../theory/course.ts';
import { improvPlan } from '../improv/path.ts';
import { musicalityPlan, independent as listened } from '../musicality/plan.ts';
import { techniquePlan, comfortable } from '../technique/plan.ts';
import type { SessionRow, Settings } from '../store/types.ts';
import { daysBetween } from '../store/weeks.ts';
import { examNeed, type Standing } from '../exam/plan.ts';
import type { IconName } from '../Icon.tsx';
import type { Track } from '../daily/coach.ts';
import { confidence, firstDistinct, proofHistory } from './proof.ts';

export const subjects = {
  reading: {
    title: 'Sight-reading',
    icon: 'song',
    instruction: 'Read a fresh page without listening first. Keep going through slips.',
    proof: 'Three different first reads on MIDI.',
  },
  ear: {
    title: 'Ear training',
    icon: 'ear',
    instruction: 'Listen, sing it back and find it on the keys without hints.',
    proof: 'Different listening prompts played back independently on MIDI.',
  },
  theory: {
    title: 'Music theory',
    icon: 'piano',
    instruction: 'Make your prediction, then apply it without a hint.',
    proof: 'A correct first prediction and application without help.',
  },
  improv: {
    title: 'Improvisation',
    icon: 'sparkle',
    instruction: 'Switch off key lights. Make a short idea and keep a take you like.',
    proof: 'One idea you chose to keep with the lights off. You judge the music.',
  },
  technique: {
    title: 'Technique',
    icon: 'piano',
    instruction:
      'Try the movement slowly. Take the independent check when it feels easy.',
    proof: 'A passed MIDI check marked comfortable by you.',
  },
  musicality: {
    title: 'Musicality',
    icon: 'waveform',
    instruction: 'Listen for the difference, then shape it without a hint.',
    proof:
      'Independent listening and a clear piano review from you, a listener or a teacher.',
  },
} as const satisfies Record<
  Course,
  { title: string; icon: IconName; instruction: string; proof: string }
>;
export const courseOf = (value: string | null) => courses.find((key) => key === value);
export const skillUrl = (key: Course, stage?: number) =>
  '#/roadmap?skill=' + key + (stage === undefined ? '' : '&stage=' + syllabus[stage]!.id);
export function lessonUrl(key: Course, id: string) {
  return (
    '#/' +
    key +
    '?' +
    (key === 'reading' ? 'level' : 'lesson') +
    '=' +
    encodeURIComponent(id)
  );
}
export function skillPlans(settings: Settings, rows: readonly SessionRow[], now: number) {
  return {
    exam: examNeed(rows, now),
    proofs: proofHistory(settings, rows, now),
    reading: readingPlan(rows, now, entryFor(settings, 'reading')),
    ear: earPlan(rows, now, entryFor(settings, 'ear')),
    theory: theoryPlan(settings.theory, rows, now, entryFor(settings, 'theory')),
    improv: improvPlan(settings.improv, rows, now, entryFor(settings, 'improv')),
    technique: techniquePlan(
      rows,
      now,
      settings.technique,
      entryFor(settings, 'technique')
    ),
    musicality: musicalityPlan(settings, rows, now),
  };
}
export type SkillPlans = ReturnType<typeof skillPlans>;
export type Result = 'independent' | 'retry' | 'practice' | 'kept' | 'listening';
type Evidence = { ts: number; result: Result };
export type Step = {
  earned?: number;
  setback?: number;
  id: string;
  title: string;
  index: number;
  done: boolean;
  met: boolean;
  evidence: string;
  latest?: Evidence;
  due: number;
  repair?: string;
  next?: string;
};
export function stepUrl(key: Course, step: Step, checking = false) {
  const url = lessonUrl(key, step.id);
  if (key === 'improv' && (checking || step.done) && !step.met) return url + '&unlit';
  if (key === 'musicality' && step.done && !step.met) return url + '&piano';
  return url;
}
const latest = (a?: StudyAttempt): Evidence | undefined =>
  a && {
    ts: a.ts,
    result:
      a.mode === 'guided' || a.result === 'practice'
        ? 'practice'
        : a.result === 'pass'
          ? 'independent'
          : 'retry',
  };
const count = (n: number, goal: number, what: string) => n + ' of ' + goal + ' ' + what;

// Read each course's own grading decision. Kept music and listening work have
// meaning of their own, but neither certifies a performed piano sound.
export function stepsFor(plans: SkillPlans, key: Course): Step[] {
  switch (key) {
    case 'reading':
      return plans.reading.progress.map((p) => ({
        ...item(p.level, p.index, p.done, p.overdue),
        earned: firstDistinct(
          p.checks.filter((a) => a.result === 'pass'),
          (a) => a.reading!.phrase,
          goal
        ),
        setback: p.checks.findLast((a) => a.result === 'retry')?.ts,
        latest: latest(p.attempts.at(-1)),
        evidence: count(p.count, goal, 'fresh pages'),
        repair:
          p.last?.result === 'retry'
            ? p.last.reading?.focus === 'pulse'
              ? 'Count one bar aloud before playing.'
              : p.last.reading?.focus === 'holds'
                ? 'Count through the end of each held note.'
                : 'Scan the first interval before you begin.'
            : undefined,
      }));
    case 'ear':
      return plans.ear.progress.map((p) => ({
        ...item(p.lesson, p.index, p.done, p.due),
        earned: firstDistinct(
          p.attempts.filter((a) => a.mode !== 'guided' && a.result === 'pass'),
          (a) => a.ear!.fingerprint,
          p.lesson.goal
        ),
        setback: p.attempts.findLast((a) => a.mode !== 'guided' && a.result === 'retry')
          ?.ts,
        latest: latest(p.last),
        evidence: count(p.count, p.lesson.goal, 'different prompts'),
        repair:
          p.check?.result === 'retry'
            ? p.check.ear?.focus === 'rhythm'
              ? 'Tap the rhythm before finding the notes.'
              : p.check.ear?.focus === 'chord'
                ? 'Sing the top pitch before building the chord.'
                : 'Sing the first sound before finding it.'
            : undefined,
      }));
    case 'theory':
      return plans.theory.progress.map((p) => ({
        ...item(p.topic, p.index, p.passed, p.due),
        earned: p.attempts.find(independent)?.ts,
        setback: p.attempts.findLast((a) => !a.helped && !independent(a))?.ts,
        latest: p.last && {
          ts: p.last.ts,
          result: independent(p.last)
            ? 'independent'
            : p.last.helped
              ? 'practice'
              : 'retry',
        },
        evidence: p.passed
          ? 'Solved independently'
          : p.pending
            ? 'In progress'
            : p.last
              ? 'Tried with help or corrections'
              : 'No check yet',
        repair:
          p.last && !independent(p.last)
            ? 'Predict the answer before using a hint.'
            : undefined,
      }));
    case 'improv':
      return plans.improv.progress.map((p) => {
        const kept = !!p.last && plans.improv.kept.has(p.last.ts);
        return {
          ...item(p.lesson, p.index, p.done, p.due),
          met: p.keys.size > 0,
          earned: p.attempts.findLast(
            (t) => plans.improv.kept.has(t.ts) && !t.setup.lights
          )?.ts,
          latest: p.last && { ts: p.last.ts, result: kept ? 'kept' : 'practice' },
          evidence: p.keys.size
            ? 'Kept without lights'
            : p.done
              ? 'Kept with lights'
              : p.last
                ? 'Take recorded'
                : 'No idea kept yet',
          next:
            p.done && !p.keys.size ? 'Try the same idea with key lights off.' : undefined,
        };
      });
    case 'technique':
      return plans.technique.progress.map((p, index) => {
        const last = p.last;
        const passed = p.history.some((a) => a.mode !== 'guided' && comfortable(a));
        return {
          ...item(p.lesson, index, passed, p.overdue),
          earned: p.history.findLast((a) => a.mode !== 'guided' && comfortable(a))?.ts,
          setback: p.history.find(
            (a) =>
              a.mode !== 'guided' &&
              (a.result === 'retry' ||
                a.trouble !== undefined ||
                a.technique.ease !== 'easy')
          )?.ts,
          latest: last && {
            ts: last.ts,
            result:
              last.mode !== 'guided' && comfortable(last)
                ? 'independent'
                : p.retry
                  ? 'retry'
                  : 'practice',
          },
          evidence: passed
            ? 'Comfortable check passed'
            : last
              ? 'Movement practised'
              : 'No check yet',
          repair: p.retry
            ? 'Repeat slowly and check for ease. Stop if it feels tense.'
            : undefined,
          next: p.lesson.exercise.bpm
            ? 'Try ' + p.speed + ' bpm. Build towards ' + p.lesson.exercise.bpm + ' bpm.'
            : undefined,
        };
      });
    case 'musicality':
      return plans.musicality.progress.map((p, index) => {
        const clear = p.reviews[0]?.clear;
        return {
          ...item(p.lesson, index, p.done, p.due),
          met: p.done && !!clear,
          earned:
            p.done && clear
              ? Math.max(
                  p.history.findLast((v) => listened(p.lesson, v))!.ts,
                  p.reviews.findLast((r) => r.clear)!.ts
                )
              : undefined,
          setback:
            Math.max(
              p.history.find((a) => !a.help && !a.heard)?.ts ?? 0,
              p.reviews.find((r) => !r.clear)?.ts ?? 0
            ) || undefined,
          latest: p.last && {
            ts: p.last.ts,
            result: listened(p.lesson, p.last)
              ? 'listening'
              : p.retry
                ? 'retry'
                : 'practice',
          },
          evidence:
            (p.done
              ? 'Heard independently'
              : p.last
                ? 'Listened with support'
                : 'No listening check') +
            (clear === undefined
              ? ''
              : clear
                ? ' · Clear at piano'
                : ' · Revisit at piano'),
          repair:
            clear === false
              ? 'Listen back to your piano review and change one detail.'
              : p.retry
                ? 'Hear both versions again before choosing.'
                : undefined,
          next:
            p.done && !clear ? 'Try this at the piano and record a review.' : undefined,
        };
      });
  }
}
function item(
  { id, title }: { id: string; title: string },
  index: number,
  done: boolean,
  due: number
) {
  return { id, title, index, done, met: done, due };
}
export function stageSteps(key: Course, all: Step[], stage: number) {
  return all.slice(floors[key][stage]!, floors[key][stage + 1]);
}
export function workingIndex(plans: SkillPlans, key: Course) {
  if (key === 'technique' || key === 'musicality')
    return plans[key].progress.findIndex((p) => p.lesson === plans[key].next.lesson);
  return plans[key].next.index;
}
// Never infer a stage from a total of disconnected passes. Only this stage's
// actual assignments count. A chosen starting point is displayed separately.
export function skillProfile(
  settings: Settings,
  plans: SkillPlans,
  stage: number,
  now: number
) {
  return courses.map((key) => {
    const all = stepsFor(plans, key);
    const band = stageSteps(key, all, stage);
    const proof = confidence(key, syllabus[stage]!.id, band, plans.proofs, now);
    const entry = entryFor(settings, key);
    const placement = placedStage(settings, key);
    const working = all[workingIndex(plans, key)]!;
    const lastRepair = all
      .filter(
        (p) =>
          p.repair &&
          p.latest &&
          relevant(entry, p.latest.ts) &&
          daysBetween(p.latest.ts, now) <= 14
      )
      .sort((a, b) => b.latest!.ts - a.latest!.ts)[0];
    const gap = band.find((p) => !p.met);
    const practice =
      lastRepair ??
      (gap && gap.done && courseStage(key, working.index) >= stage ? gap : working);
    const done = band.filter((p) => p.met).length;
    const verified = all.filter((p) => p.met);
    // Reviews can reach back several stages. Keep the learning position and
    // the last fully demonstrated band independent of today's review.
    const front = all.find((p) => !p.done && p.index >= startIndex(entry));
    const workingStage = courseStage(
      key,
      working.done ? (front ?? all.at(-1)!).index : working.index
    );
    const proven = syllabus.findLastIndex((_, i) =>
      stageSteps(key, all, i).every((p) => p.met)
    );
    const practiceStage = courseStage(key, practice.index);
    const started = all.some((p) => p.latest);
    const rest = key === 'technique' && plans.technique.pause;
    const status = rest
      ? 'Rest today'
      : lastRepair
        ? 'Revisit'
        : !started
          ? 'Unchecked'
          : practice.due >= 0
            ? 'Review'
            : gap
              ? 'Building'
              : 'Stage goals met';
    const reason = rest
      ? 'You asked to rest your hands.'
      : (lastRepair?.repair ??
        practice.next ??
        (practice.due >= 0
          ? 'Check this again from memory.'
          : subjects[key].instruction));
    const url = stepUrl(key, practice);
    return {
      key,
      all,
      band,
      practice,
      proven,
      workingStage,
      practiceStage,
      entryStage: courseStage(key, startIndex(entry)),
      placement,
      done,
      met: done === band.length,
      proof,
      reviewUrl: stepUrl(key, band.find((step) => step.repair) ?? band.at(-1)!),
      verified,
      started,
      status,
      reason,
      rest,
      url,
    };
  });
}
export type SkillProfile = ReturnType<typeof skillProfile>[number];
export function stageMastery(
  stage: StageProgress,
  skills: SkillProfile[],
  exam: Standing,
  performed: boolean
) {
  const met = skills.filter((s) => s.met).length;
  const verified = skills.filter((s) => s.met && s.proof.verified).length;
  const refresh = skills.filter((s) => s.proof.refresh).length;
  const checked = exam.level !== 'open' && !exam.status.some((p) => p.repair);
  const paperCount =
    exam.level === 'open' ? exam.count : exam.status.filter((p) => !p.repair).length;
  return {
    met,
    verified,
    refresh,
    checked,
    paperCount,
    complete: stage.done && verified === courses.length && checked && performed,
  };
}
export function placementAdvice(outcome: Result, stage: number) {
  if (outcome === 'retry')
    return {
      stage: Math.max(0, stage - 1),
      message: stage
        ? 'Try one step earlier to steady the foundation.'
        : 'Stay here and practise this change slowly.',
    };
  if (outcome === 'practice')
    return {
      stage,
      message: 'Keep working here. An independent check will give a clearer result.',
    };
  if (outcome === 'kept')
    return {
      stage,
      message:
        'You kept an idea. Judge how freely it came to you before choosing your level.',
    };
  return {
    stage,
    message:
      outcome === 'listening'
        ? 'You heard the difference. Piano control still needs a separate review.'
        : 'You handled this check independently. Stay here to build consistency or try the next stage.',
  };
}

export function suggestedCheck(settings: Settings, skill: SkillProfile) {
  if (skill.started || skill.placement || settings.path?.start) return skill.workingStage;
  const profile = settings.firstSession?.profile;
  if (!profile || profile.preview || profile.novice) return skill.workingStage;
  const a = profile.answers;
  const strong = (v?: string) => v === 'Strong' || v === 'Fluent';
  // Use the setup as a clue for a trial only. It never certifies a course.
  if (skill.key === 'ear' && strong(a.ear)) return 1;
  if (skill.key === 'theory' && strong(a.chords) && strong(a.inversions)) return 1;
  if (skill.key === 'technique' && strong(a.touch) && strong(a.rhythm)) return 1;
  return skill.workingStage;
}
export function transferNeed(settings: Settings, now: number) {
  // Only a real piece attempt can signal a transfer gap. A later unassisted
  // success at the same point replaces the old entry in barPractice.
  return Object.values(settings.barPractice ?? {})
    .flatMap(({ point, work }) =>
      (Object.keys(work) as Track[]).flatMap((key) => {
        const e = work[key];
        if (
          !e ||
          e.ts > now ||
          daysBetween(e.ts, now) > 14 ||
          (!e.helped && !e.misses) ||
          (settings.songGoal && point.song !== settings.songGoal)
        )
          return [];
        return [{ key, ts: e.ts, point }];
      })
    )
    .sort((a, b) => b.ts - a.ts)[0];
}

// Scale the priority by the distance between *courses*, not by raw lesson
// numbers or percentage complete. Unknown skills are invitations to check.
export function skillNeed(
  plans: SkillPlans,
  settings: Settings,
  stage: number,
  now: number
) {
  const transfer = transferNeed(settings, now);
  const ranked = courses
    .map((key) => {
      const course = plans[key];
      const index = workingIndex(plans, key);
      const at = course.next;
      const completed = 'passed' in at ? at.passed : at.done;
      const base = startIndex(entryFor(settings, key));
      const front = completed
        ? course.progress.findIndex(
            (p, i) => i >= base && !('passed' in p ? p.passed : p.done)
          )
        : index;
      const behind = front < 0 ? 0 : Math.max(0, stage - courseStage(key, front));
      const started = course.progress.some((p) => p.last) || !!placedStage(settings, key);
      const paper =
        plans.exam?.exam.paper === key &&
        relevant(entryFor(settings, key), plans.exam.ts);
      const ts = at.last?.ts;
      const retry =
        ('retry' in at && at.retry) ||
        ('check' in at && at.check?.result === 'retry') ||
        (key === 'reading' && plans.reading.next.last?.result === 'retry') ||
        (key === 'theory' &&
          !!plans.theory.next.last &&
          !independent(plans.theory.next.last)) ||
        (key === 'musicality' && plans.musicality.pianoNext?.reviews[0]?.clear === false);
      const gap = started ? Math.min(3, behind) * 11 : 0;
      const bar = transfer?.key === key && daysBetween(transfer.ts, now) >= 1;
      const weight =
        key === 'technique' && plans.technique.pause
          ? 0
          : gap +
            (paper ? 30 : 0) +
            (bar ? 38 : 0) +
            (retry && ts !== undefined && daysBetween(ts, now) <= 14 ? 40 : 0);
      const reason = paper
        ? 'Your last stage check flagged this skill.'
        : bar
          ? 'This needed help in your piece.'
          : gap
            ? 'Build this skill towards stage ' + (stage + 1) + '.'
            : '';
      return { key, weight, gap, bar, paper, reason };
    })
    .sort((a, b) => b.weight - a.weight);
  return { ranked, first: ranked[0]?.weight ? ranked[0] : undefined };
}
export const pieceCues: Record<Course, string> = {
  reading: 'Scan the next two changes before you start. Keep your eyes one note ahead.',
  ear: 'Hear the opening once. Hum the first change, then find it on the keys.',
  theory: 'Name the first interval and find where that shape returns.',
  improv: 'After this take, try a different ending. Keep the same pulse.',
  technique:
    'Find the widest move. Land silently once, then connect it to the note before it.',
  musicality:
    'Sing the phrase once. Choose its destination and listen for it as you play.',
};
