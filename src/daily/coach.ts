import {
  progression,
  proofTask,
  type Check,
  type Checkpoint,
} from '../mastery/progression.ts';
import { programmeRehearsal } from '../recital/plan.ts';
import { nextCue } from '../curriculum/sequence.ts';
import { pieceCues, skillPlans, skillProfile, subjects } from '../mastery/skills.ts';
import { entryFor, pickedStage, relevant, type Course } from '../curriculum/entry.ts';
import {
  pattern,
  detail,
  checkFocus,
  drillNeed,
  warmUps,
  aligned as matching,
  phraseSpeed,
  type Signal,
} from '../mastery/engine.ts';
import { dailyStagePiece } from '../curriculum/stagePiece.ts';
import { dailyTune, type TunePick } from '../book/today.ts';
import { diplomaPick, diplomaPlan } from '../diploma/plan.ts';
import { journey } from '../curriculum/progress.ts';
import { chooseEtude, studies, type DailyEtude } from './etudes.ts';
import { dailyPiece } from '../lesson/today.ts';
import { dailyRehearsal, type RehearsalLog, type Request } from '../performance/plan.ts';
import { repertoireTarget } from '../mastery/repertoire.ts';
import { piece } from '../song/catalog.ts';
import type { Place, Point } from '../song/skills/progress.ts';
import { independent } from '../theory/course.ts';
import { dailyPlan, introduction, type DailyPlan } from '../journey/plan.ts';
import { daysBetween } from '../store/weeks.ts';
import type { Settings, SessionRow, RepRow } from '../store/types.ts';
import { seconds, type Minutes, type Focus } from './music.ts';
import type { IconName } from '../Icon.tsx';

export const tracks = {
  reading: { name: 'Sight-reading', icon: 'song' },
  ear: { name: 'Ear training', icon: 'ear' },
  theory: { name: 'Music theory', icon: 'piano' },
  improv: { name: 'Improvisation', icon: 'sparkle' },
} as const satisfies Record<string, { name: string; icon: IconName }>;
export type Track = keyof typeof tracks;
export type Outcome = 'practice' | 'retry' | 'pass' | 'kept';
export type LessonPick = {
  track: Track;
  index: number;
  id: string;
  title: string;
  reason: string;
  review: boolean;
};
export type DailyWork = {
  rehearsal?: RehearsalLog;
  musicality?: { title: string; id: string };
  technique?: { title: string; id: string; rest: boolean };
  lesson?: LessonPick;
  /** A tune takes the place of the course lesson. */
  tune?: TunePick;
  applied?: { point: Point; tracks: Track[] };
  outcome?: Outcome;
  attempts: number;
  variation?: import('./music.ts').Take;
  insight?: 'first' | 'helped';
  read?: boolean;
  listened?: boolean;
};
export type CoachPlan = DailyPlan & {
  etude?: DailyEtude;
  /** A separate, independently graded turn before the optional practice clock. */
  checkpoint?: Checkpoint;
  proof?: Check;
  diplomaReady?: boolean;
  rehearsal?: Request;
  options: LessonPick[];
  pick?: LessonPick;
  /** Set when a tune leads today. The pick is what would have. */
  tune?: TunePick;
  place?: Place;
  adaptation?: {
    stage: number;
    warm: string;
    why: string;
    work: string;
    apply: boolean;
    pace: number;
    focusReason: string;
    transfer?: { key: Course; title: string; cue: string };
    evidence: { name: string; title: string; reason: string; label: string }[];
  };
};

const turns = ['touch', 'chords', 'ear', 'rhythm'] as const;
export function coachedPlan(
  settings: Settings,
  reps: readonly RepRow[],
  rows: readonly SessionRow[],
  now: number,
  minutes: Minutes = 10,
  choice?: Track,
  /** Pieces have their own time after this, so a lesson leads. */
  long = false
): CoachPlan {
  rows = rows.filter((r) => r.startTs <= now).toSorted((a, b) => a.startTs - b.startTs);
  reps = reps.filter((r) => r.ts <= now).toSorted((a, b) => a.ts - b.ts);
  const profile = settings.firstSession?.profile;
  const plan = dailyPlan(
    profile,
    reps,
    rows,
    now,
    minutes,
    settings.songGoal,
    settings.path
  );
  const past = rows;
  // Whoever picked a later stage has found the notes. Take the skills in turn.
  const picked = pickedStage(settings) > 1;
  if (picked && !profile && !plan.gentle && !settings.songGoal && plan.focus === 'keys')
    plan.focus = turns[past.filter((r) => r.daily).length % turns.length]!;
  // Without a placement, stick to single notes until the pianist has
  // played the first phrase cleanly. Never override a song or a return.
  if (
    !picked &&
    (!profile ||
      profile.preview ||
      !profile.answers.keys ||
      profile.answers.keys === 'Skipped') &&
    !reps.length &&
    !settings.songGoal &&
    !plan.gentle
  ) {
    const last = past.findLast((r) => r.daily?.performance)?.daily?.performance;
    if (!last || (last.skill === 'keys' && last.latest?.corrections !== 0)) {
      plan.focus = 'keys';
      plan.alternate = last?.alternate ?? false;
    }
  }
  const drill = drillNeed(settings, reps, now);
  const beginner =
    !picked &&
    plan.focus === 'keys' &&
    (!profile ||
      profile.preview ||
      !profile.answers.keys ||
      profile.answers.keys === 'Exploring') &&
    !reps.length &&
    !past.some((r) => r.daily?.performance?.latest?.corrections === 0);
  const canAdapt = !plan.gentle && !beginner && !plan.assignment;
  if (canAdapt && drill?.focus && !settings.songGoal) plan.focus = drill.focus;
  // Course placement and the piano path are separate. A reading gap can
  // change today's lesson without turning the whole session into stage 1.
  function dailyStudy(stage: number, need?: Focus, ease = false) {
    const level =
      settings.diploma?.active && stage === 9
        ? diplomaPlan(settings, past, now).next
          ? 10
          : 11
        : stage;
    const etude = chooseEtude(level, past, now, plan.gentle, need, ease, !!drill);
    if (
      plan.recall &&
      !plan.recall.song &&
      (etude || plan.recall.etude) &&
      (!plan.recall.etude || studies.get(plan.recall.etude)?.level !== level)
    )
      plan.recall = undefined;
    if (etude) {
      plan.focus = studies.get(etude.id)!.skill;
      plan.alternate = false;
    }
    return etude;
  }
  if (minutes === 3) {
    const etude = dailyStudy(
      journey(settings, past, now).active.number + 1,
      drill?.focus,
      drill?.ease
    );
    return { ...plan, etude, options: [] };
  }
  const plans = skillPlans(settings, past, now);
  const warm = warmUps(settings, past, now, plan, plans);
  const { reading, ear, theory, improv } = plans;
  const needs = warm.needs;
  const recent = past.flatMap((r) => {
    const work = r.daily?.coach;
    return work?.outcome && work.lesson
      ? [work.lesson.track]
      : (work?.applied?.tracks.slice(0, 1) ?? []);
  });
  const interests = profile?.goals ?? [];
  const lastInsight = past.findLast(
    (row) =>
      row.daily?.coach?.insight ||
      (row.daily?.coach?.lesson?.track === 'theory' && row.daily.coach.outcome)
  )?.daily?.coach?.insight;
  // A recent miss on a previously passed level is useful even when a
  // different level is due. A new independent pass clears the repair.
  const missed = (a?: import('../curriculum/progress.ts').StudyAttempt) =>
    a?.result === 'retry' && daysBetween(a.ts, now) <= 14;
  const rr = reading.progress
    .filter((p) => missed(p.last) && relevant(entryFor(settings, 'reading'), p.last?.ts))
    .sort((a, b) => b.last!.ts - a.last!.ts)[0];
  const er = ear.progress
    .filter((p) => missed(p.check) && relevant(entryFor(settings, 'ear'), p.check?.ts))
    .sort((a, b) => b.check!.ts - a.check!.ts)[0];
  const tr = theory.progress
    .filter(
      (p) =>
        p.last &&
        relevant(entryFor(settings, 'theory'), p.last.ts) &&
        !independent(p.last) &&
        daysBetween(p.last.ts, now) <= 14
    )
    .sort((a, b) => b.last!.ts - a.last!.ts)[0];
  // One look back, then two steps forward. With every review first, the due
  // list never empties and the next lesson never comes.
  const forward = (track: Track, finished: boolean) =>
    !plan.gentle &&
    !finished &&
    past
      .flatMap(({ daily }) => {
        const work = daily?.coach;
        return work?.outcome && !work.tune && work.lesson?.track === track
          ? [work.lesson]
          : [];
      })
      .slice(-2)
      .some((l) => l.review);
  const r =
    (plan.gentle
      ? reading.progress.findLast((p) => p.done && p.index <= reading.next.index)
      : rr) ??
    (forward('reading', reading.finished) ? undefined : reading.due) ??
    reading.next;
  const e =
    (plan.gentle
      ? ear.progress.findLast((p) => p.done && p.index <= ear.next.index)
      : er) ??
    (forward('ear', ear.finished) ? undefined : ear.review) ??
    ear.next;
  const t =
    (plan.gentle
      ? theory.progress.findLast((p) => p.passed && p.index <= theory.next.index)
      : theory.next.pending
        ? theory.next
        : tr) ??
    (forward('theory', theory.finished) ? undefined : theory.review) ??
    theory.next;
  const i =
    (plan.gentle
      ? improv.progress.findLast((p) => p.done && p.index <= improv.next.index)
      : undefined) ??
    (forward('improv', improv.finished) ? undefined : improv.review) ??
    improv.next;
  const signals: Partial<Record<Track, Signal | undefined>> = plan.gentle
    ? {}
    : {
        reading: pattern(r.checks, detail(r.last), checkFocus(r.last), now),
        ear: pattern(e.attempts, detail(e.check), checkFocus(e.check), now),
        theory: pattern(
          t.attempts.map((a) => ({
            ts: a.ts,
            result: independent(a) ? 'pass' : 'retry',
          })),
          t.last?.helped
            ? 'You used a hint last time.'
            : 'Build the pattern before naming it.',
          t.index < 6 ? 'keys' : 'chords',
          now
        ),
        improv:
          i.last && !i.done
            ? { reason: 'Try a new ending for the idea you started.', weight: 22 }
            : undefined,
      };
  const emphasis = settings.planner?.emphasis;
  // Leave room for a repair or a due review to interrupt the rotation.
  // After five other lessons, the longest-waiting skill takes priority.
  // Only real attempts affect rotation.
  function rank(
    track: Track,
    index: number,
    item: { id: string; title: string },
    due: number,
    repair: boolean,
    latest?: number,
    done = false
  ) {
    const review = due >= 0;
    const need = needs.ranked.find((item) => item.key === track)!;
    const aligned = matching[plan.focus] === track;
    const goal = interests.includes(track === 'reading' ? 'songs' : track);
    const gap = recent.length - 1 - recent.lastIndexOf(track);
    const rotate = gap >= 3;
    // What the pianist asked for, and what an exam paper found. Both stay below
    // a repair, and the rotation still brings every other skill back.
    const chosen = emphasis === track;
    const tested = !plan.gentle && need.paper;
    const reinforce = track === 'theory' && lastInsight === 'helped' && gap !== 0;
    const today = latest !== undefined && daysBetween(latest, now) === 0;
    let weight =
      (canAdapt ? need.gap + (need.bar ? 38 : 0) : 0) +
      (repair ? 52 : 0) +
      (review ? 42 + Math.min(18, due) : 0) +
      (goal ? 23 : 0) +
      (chosen ? 28 : 0) +
      (tested ? 30 : 0) +
      (aligned ? 11 : 0) +
      (gap >= 5 ? 200 * gap : rotate ? 22 * (gap - 1) : 0) +
      (reinforce ? 30 : 0) +
      (gap === 0 && recent.length ? -38 : 0) +
      (today ? -18 : 0) -
      (done && !review ? 28 : 0);
    const signal = signals[track];
    if (plan.gentle && done) weight += 400;
    if (signal) weight += signal.weight;
    if (drill?.focus && matching[drill.focus] === track && !plan.gentle)
      weight += Math.round(drill.weight / 3);
    if (track === recent.at(-1) && track === recent.at(-2)) weight -= 160;
    if (rotate && gap >= 5) weight += 1000;
    let reason = 'Take the next step in this course.';
    if (plan.gentle && done) reason = 'Ease back in with something familiar.';
    else if (repair) reason = 'Pick up where you left off.';
    else if (review) reason = 'Time to try this again from memory.';
    else if (canAdapt && need.reason) reason = need.reason;
    else if (tested) reason = 'Your last exam paper asked for more of this.';
    else if (rotate) reason = 'Time to bring this skill back into the mix.';
    else if (chosen) reason = 'You chose to give this more time.';
    else if (reinforce) reason = 'A little more practice with patterns could help.';
    else if (goal)
      reason = {
        reading: 'Reading helps you learn new songs.',
        theory: 'You chose to understand music theory.',
        ear: 'You chose to play by ear.',
        improv: 'You chose to improvise freely.',
      }[track];
    else if (aligned) reason = handoff(track, plan.focus);
    else if (done) reason = 'Try a familiar skill in a fresh setting.';
    if (signal) reason = signal.reason;
    if (plan.gentle && !done) weight -= 300;
    return { track, index, id: item.id, title: item.title, reason, review, weight };
  }
  const options = [
    rank(
      'reading',
      r.index,
      r.level,
      r.overdue,
      r.last?.result === 'retry',
      r.attempts.at(-1)?.ts,
      r.done
    ),
    rank(
      'ear',
      e.index,
      e.lesson,
      e.due,
      e.check?.result === 'retry',
      e.last?.ts,
      e.done
    ),
    rank(
      'theory',
      t.index,
      t.topic,
      t.due,
      !!t.pending || (!!t.last && !independent(t.last)),
      t.last?.ts,
      t.passed
    ),
    rank('improv', i.index, i.lesson, i.due, !!i.last && !i.done, i.last?.ts, i.done),
  ]
    .sort((a, b) => b.weight - a.weight)
    .map(({ track, index, id, title, reason, review }) => ({
      track,
      index,
      id,
      title,
      reason,
      review,
    }));
  // After a successful check, use the same skill once in the piece.
  // An overdue skill, unresolved exercise or two turns in a row win instead.
  // A tune day in between doesn’t use up the last lesson.
  const previous = past.findLast(
    ({ daily }) => !daily?.coach?.tune && (daily?.coach?.applied || daily?.coach?.outcome)
  )?.daily?.coach;
  const top = options[0]!;
  const carry = options.find((p) => p.track === previous?.lesson?.track);
  if (
    carry &&
    canAdapt &&
    !previous?.applied &&
    (previous?.outcome === 'pass' || previous?.outcome === 'kept') &&
    !needs.ranked.find((n) => n.key === top.track)?.bar &&
    !top.review &&
    !signals[top.track] &&
    !carry.review &&
    !signals[carry.track] &&
    !t.pending &&
    !drill &&
    recent.length - 1 - recent.lastIndexOf(top.track) < 5 &&
    recent.at(-2) !== carry.track
  ) {
    options.splice(options.indexOf(carry), 1);
    options.unshift(carry);
  }
  const pick = options.find((p) => p.track === choice) ?? options[0]!;
  const signal = signals[pick.track];
  const target = repertoireTarget(
    settings,
    past,
    now,
    warm.stage,
    plan.focus,
    pick.track,
    plan.gentle,
    warm.path.next ? undefined : warm.path.pieces.find((p) => !p.done)?.id
  );
  const concert =
    !choice &&
    !signal &&
    !pick.review &&
    canAdapt &&
    !warm.rest &&
    !target.repair &&
    !warm.path.check
      ? programmeRehearsal(settings, rows, now)
      : undefined;
  const consider =
    !choice && !signal && !pick.review && canAdapt && !warm.rest
      ? dailyRehearsal(settings, rows, now)
      : undefined;
  const rehearsal =
    concert ??
    (consider?.kind === 'memory'
      ? !target.repair
        ? consider
        : undefined
      : consider &&
          target.apply &&
          target.place.song === consider.selection.song &&
          target.place.bar === consider.bar
        ? consider
        : undefined);
  // Give a required piece two turns, then make room for a skill.
  // The warm-up can still be a review. Return sessions stay gentle.
  const stagePiece =
    !plan.gentle &&
    warm.path.check &&
    past
      .filter(
        (r) =>
          r.daily?.coach?.outcome || r.daily?.coach?.applied || r.daily?.coach?.rehearsal
      )
      .slice(-2)
      .filter((r) => r.daily?.coach?.tune?.stagePiece === warm.path.check?.plan.id)
      .length < 2
      ? dailyStagePiece(warm.path.check)
      : undefined;
  const lead =
    choice || warm.rest || concert
      ? undefined
      : (stagePiece ??
        (!long && !plan.gentle && !signal && !target.repair && !rehearsal
          ? diplomaPick(settings, past, now)
          : undefined) ??
        (warm.stage > 5 || (!plan.gentle && warm.path.check)
          ? undefined
          : dailyTune(
              past,
              now,
              warm.path,
              plan.gentle,
              !!signal || !!rehearsal || target.repair
            )) ??
        (long || plan.gentle
          ? undefined
          : dailyPiece(past, now, warm.path, !!signal || target.repair)));
  const place = rehearsal
    ? {
        song: rehearsal.selection.song,
        full: rehearsal.selection.full,
        bar: rehearsal.bar,
        compact: rehearsal.selection.compact,
        side:
          rehearsal.selection.part === 'together' ? undefined : rehearsal.selection.part,
      }
    : target.place;
  // When the stage’s own piece is all that’s left, it leads whenever it can.
  const pieceOnly =
    !warm.path.next &&
    !warm.path.tune &&
    warm.path.pieces.some((p) => !p.done && p.id === place.song);
  // A skill has its first lesson before a piece asks for it.
  const begun = { reading, ear, theory, improv }[pick.track].progress;
  const met =
    begun.some((p) => p.attempts.length) ||
    past.some(({ daily }) => {
      const work = daily?.coach;
      return !!work?.outcome && work.lesson?.track === pick.track;
    });
  const apply =
    !lead &&
    (!!rehearsal ||
      (met &&
        !warm.path.check &&
        (pieceOnly || (target.apply && !pick.review)) &&
        !choice &&
        !signal &&
        !beginner &&
        !plan.gentle));
  const focusSkill = canAdapt && !warm.rest ? needs.first?.key : undefined;
  const reason = lead
    ? lead.reason
    : concert
      ? concert.kind === 'repair'
        ? 'Your performance review flagged bar ' + concert.bar + '. Reconnect it slowly.'
        : 'Start at bar ' + concert.bar + ' from memory for your performance.'
      : rehearsal?.kind === 'memory'
        ? 'Time to recall this passage without prompts.'
        : rehearsal
          ? 'The same change came up in multiple takes. Connect it twice, slowly.'
          : apply
            ? carry === pick &&
              !target.repair &&
              (previous?.outcome === 'pass' || previous?.outcome === 'kept')
              ? previous.outcome === 'kept'
                ? 'Bring your last idea into this bar.'
                : 'Use the skill you just passed in a piece.'
              : target.why
            : pick.reason;
  const phrase = signal?.focus ?? target.focus ?? drill?.focus;
  if (canAdapt && phrase && (!settings.songGoal || signal || target.repair))
    plan.focus = phrase;
  const ease = !!signal?.ease || target.repair || !!drill?.ease;
  const etude = dailyStudy(
    warm.stage,
    signal?.focus ?? drill?.focus ?? (target.repair ? target.focus : undefined),
    ease
  );
  const pace = etude?.pace ?? (plan.gentle ? 58 : phraseSpeed(plan.focus, past, ease));
  const focusReason =
    drill?.focus === plan.focus
      ? drill.reason
      : signal?.focus === plan.focus
        ? signal.reason
        : target.focus === plan.focus
          ? target.why
          : '';
  const work = piece(place.song).title + ' · Bar ' + place.bar;
  const evidence = [
    {
      name: 'Piano path',
      title: warm.path.title,
      label: warm.path.cleared + ' / ' + warm.path.total,
      reason: nextCue(warm.journey, warm.path),
    },
    ...(lead
      ? [
          {
            name: lead.stagePiece
              ? 'Stage piece'
              : lead.diploma
                ? 'Diploma'
                : lead.section
                  ? 'Set piece'
                  : 'Tune book',
            title: lead.title,
            label: lead.review ? 'Review' : 'Next',
            reason: lead.reason,
          },
        ]
      : []),
    {
      name: 'Technique',
      title: warm.technique.lesson.title,
      label: warm.rest
        ? 'Rest'
        : warm.technique.retry
          ? 'Revisit'
          : warm.technique.overdue >= 0
            ? 'Review'
            : warm.technique.days
              ? 'Practised'
              : 'Next',
      reason: warm.rest
        ? 'You asked to rest your hands.'
        : warm.technique.retry
          ? 'Work slowly and check how it feels.'
          : warm.technique.days
            ? 'Comfortable independent checks on ' +
              warm.technique.days +
              (warm.technique.days === 1 ? ' day.' : ' days.')
            : 'Try the movement slowly. Stop if it feels tense.',
    },
    {
      name: 'Musicality',
      title: warm.music.lesson.title,
      label:
        warm.music.retry || warm.music.reviews[0]?.clear === false
          ? 'Revisit'
          : warm.music.due >= 0
            ? 'Review'
            : warm.music.days
              ? 'Heard'
              : 'Next',
      reason:
        warm.music.reviews[0]?.clear === false
          ? 'Review your last piano note.'
          : warm.music.days || warm.music.pianoDays
            ? 'Days listening · ' +
              warm.music.days +
              ' · Days marked clear at the piano · ' +
              warm.music.pianoDays
            : 'Listen for one change between two examples.',
    },
    ...options.map((o) => ({
      name: tracks[o.track].name,
      title: o.title,
      label: signals[o.track] ? 'Revisit' : o.review ? 'Review' : 'Next',
      reason: o.reason,
    })),
    {
      name: 'Repertoire',
      title: work,
      label: target.repair ? 'Revisit' : 'Apply',
      reason: rehearsal ? reason : target.why,
    },
  ];
  const route =
    !choice &&
    !plan.gentle &&
    !warm.rest &&
    !settings.diploma?.active &&
    warm.journey.stages[warm.journey.start]!.done
      ? progression(settings, past, now, warm.journey, plans)
      : undefined;
  // Check a finished skill even while the other five are still learning.
  // Refresh the highest demonstrated stage, not every earlier milestone.
  function scheduledProof() {
    const later = settings.path?.checkLater ?? {};
    if (
      choice ||
      warm.rest ||
      plan.gentle ||
      route?.next ||
      (later.midi ?? 0) > now ||
      plans.proofs.pages.some((p) => daysBetween(p.ts, now) === 0)
    )
      return;
    const active = warm.journey.active;
    const seen = new Set<Course>();
    const stages = warm.journey.stages
      .slice(warm.journey.start, active.number + 1)
      .reverse();
    const candidates = stages.flatMap((stage) => {
      const id = stage.stage.id;
      if (stage !== active && !plans.proofs.pages.some((p) => p.stage === id)) return [];
      const profile =
        route?.at(stage).profile ?? skillProfile(settings, plans, stage.number, now);
      return profile.flatMap((skill) => {
        if (seen.has(skill.key)) return [];
        if (skill.proof.verified || skill.proof.ready) seen.add(skill.key);
        return skill.proof.ready ? [{ skill, id }] : [];
      });
    });
    for (const { skill: s, id } of candidates.sort(
      (a, b) =>
        Number(a.skill.proof.refresh) - Number(b.skill.proof.refresh) ||
        a.skill.proof.due! - b.skill.proof.due!
    )) {
      const t = proofTask(s, id);
      if (
        (later[t.id] ?? 0) <= now &&
        (!s.proof.needsListener || (later.listener ?? 0) <= now)
      )
        return t;
    }
  }
  return {
    ...plan,
    etude,
    proof: scheduledProof(),
    checkpoint: route?.next,
    diplomaReady: route?.ready,
    options,
    pick,
    tune: lead,
    place,
    rehearsal: lead ? undefined : rehearsal,
    adaptation: {
      stage: warm.stage,
      transfer: focusSkill
        ? {
            key: focusSkill,
            title: subjects[focusSkill].title,
            cue: pieceCues[focusSkill],
          }
        : undefined,
      warm: warm.why,
      why: reason,
      work,
      apply,
      pace,
      focusReason,
      evidence,
    },
  };
}

export function todayText(plan: CoachPlan) {
  if (plan.checkpoint?.task)
    return plan.checkpoint.task.title + ' · ' + plan.checkpoint.task.cue;
  const warm = introduction(plan);
  const pick = plan.pick;
  if (!pick)
    return (
      warm ??
      (plan.etude && studies.get(plan.etude.id)?.tip) ??
      'Hear one phrase, play it and give it your own ending.'
    );
  if (plan.tune?.stagePiece)
    return [warm, plan.tune.title + ' · ' + plan.tune.reason + '.']
      .filter(Boolean)
      .join(' ');
  if (plan.tune)
    return [warm, 'Then play “' + plan.tune.title + '”.'].filter(Boolean).join(' ');
  if (plan.rehearsal && plan.adaptation)
    return plan.adaptation.work + '. ' + plan.adaptation.why;
  if (plan.adaptation?.apply)
    return (
      'Try ' +
      tracks[pick.track].name.toLowerCase() +
      ' in ' +
      plan.adaptation.work +
      '. ' +
      plan.adaptation.why
    );
  return [warm, pick.title + '.', plan.adaptation?.focusReason || plan.adaptation?.why]
    .filter(Boolean)
    .join(' ');
}

export const focusSeconds = 120;
export const longSeconds = [60, 60, 120, 120, 90, 30];
/** A tune needs a longer turn, so the phrase work around it gets shorter. */
export function timing(
  plan?: Pick<CoachPlan, 'tune' | 'etude' | 'rehearsal' | 'gentle'>
) {
  const level = plan?.etude && studies.get(plan.etude.id)?.level;
  if (level && !plan?.gentle) {
    const full = plan?.tune?.section || plan?.tune?.stagePiece;
    // Reserve the largest part for the actual lesson, rehearsal or set piece.
    // Keep a last take and a recap even for a long passage.
    if (level >= 6) {
      const focus = full
        ? level >= 9
          ? 390
          : 360
        : plan?.rehearsal
          ? 330
          : level >= 9
            ? 300
            : 270;
      return { focus, stages: [45, 30, (450 - focus) / 2, (450 - focus) / 2, 45, 30] };
    }
    if (level >= 3 && !full) {
      const focus = plan?.tune || plan?.rehearsal ? 300 : 210;
      return { focus, stages: [60, 45, 210 - focus / 2, 195 - focus / 2, 60, 30] };
    }
  }
  return plan?.tune?.section || plan?.tune?.stagePiece
    ? { focus: 330, stages: [45, 45, 60, 60, 30, 30] }
    : plan?.tune
      ? { focus: 240, stages: [60, 60, 75, 75, 60, 30] }
      : { focus: focusSeconds, stages: longSeconds };
}
// The preview and the live clock use the same budget, including the recap.
export function sessionTiming(minutes: Minutes, plan?: CoachPlan) {
  if (minutes === 10 && plan?.pick) return timing(plan);
  const level = plan?.etude && studies.get(plan.etude.id)?.level;
  const advanced = minutes === 3 && level && level >= 6 && !plan?.gentle;
  return { focus: 0, stages: advanced ? [15, 20, 55, 40, 35, 15] : seconds[minutes] };
}
export const outcomeText: Record<Outcome, string> = {
  practice: 'Practised',
  retry: 'Worth revisiting',
  pass: 'Independent pass',
  kept: 'Idea kept',
};

export function handoff(track: Track, focus: Focus) {
  const chord = focus === 'chords' || focus === 'inversions';
  switch (track) {
    case 'reading':
      return chord
        ? 'Read the stack of notes from the bottom up.'
        : 'Follow the shape of the next four notes on the staff.';
    case 'ear':
      return chord
        ? 'Listen for the highest note as the chords change.'
        : 'Hum the four notes, then try them on the keys.';
    case 'theory':
      return chord
        ? 'Look for notes shared by the first two chords.'
        : 'Notice where the tune takes a step, a skip or a repeat.';
    case 'improv':
      return 'Learn this phrase first. You’ll get a turn to change the ending.';
  }
}
