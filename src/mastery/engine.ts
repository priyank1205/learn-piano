import { skillNeed, skillPlans } from './skills.ts';
import { journey, isPathAttempt, type StudyAttempt } from '../curriculum/progress.ts';
import { studyKey } from '../curriculum/syllabus.ts';
import { decks, skills } from '../first/profile.ts';
import { daysBetween, counts } from '../store/weeks.ts';
import type { RepRow, SessionRow, Settings } from '../store/types.ts';
import type { Focus } from '../daily/music.ts';
import type { DailyPlan } from '../journey/plan.ts';
import type { Track } from '../daily/coach.ts';

// Preserve the distinction between a missed independent check, a helped
// practice attempt, a self-assessment and an untested skill.
export type Signal = {
  weight: number;
  reason: string;
  focus?: Focus;
  ease?: boolean;
};
type Result = { ts: number; result: StudyAttempt['result'] };
export function pattern(
  history: readonly Result[],
  issue: string,
  focus: Focus,
  now: number
): Signal | undefined {
  const recent = history
    .filter((a) => a.ts <= now && daysBetween(a.ts, now) <= 21 && a.result !== 'practice')
    .slice(-5);
  const last = recent.at(-1);
  if (!last || last.result !== 'retry') return;
  const misses = recent.filter((a) => a.result === 'retry').length;
  const consecutive = recent.at(-2)?.result === 'retry';
  return {
    focus,
    ease: consecutive,
    weight: (consecutive ? 64 : 30) + Math.min(3, misses) * 5,
    reason:
      issue +
      (consecutive ? ' Two checks were tricky. Take it slowly.' : ' Try it once more.'),
  };
}
export function checkFocus(check: StudyAttempt | undefined): Focus {
  if (check?.reading?.focus === 'pulse' || check?.ear?.focus === 'rhythm')
    return 'rhythm';
  if (check?.reading?.focus === 'holds') return 'touch';
  if (check?.ear?.focus === 'chord') return 'chords';
  return check?.ear ? 'ear' : 'keys';
}
export function detail(check?: StudyAttempt) {
  const focus = checkFocus(check);
  if (check?.ear)
    return {
      rhythm: 'Tap the rhythm before playing.',
      chords: 'Sing the highest note of each chord.',
      ear: 'Sing the first pitch before you look for it.',
      keys: 'Find the opening key.',
      touch: 'Listen for the release.',
      inversions: 'Find the bass first.',
    }[focus];
  if (focus === 'rhythm') return 'The notes need a steadier pulse.';
  if (focus === 'touch') return 'Listen for where the long notes end.';
  return 'Check the notes before adding speed.';
}

// Use only prompts on which this skill was actually tested. Never treat a
// successful chord in root position as an inversion attempt.
export function drillNeed(settings: Settings, reps: readonly RepRow[], now: number) {
  const since = settings.firstSession?.profile?.measuredAt ?? 0;
  const rows = reps
    .filter((r) => r.ts <= now && r.ts > since && daysBetween(r.ts, now) <= 21)
    .toSorted((a, b) => a.ts - b.ts);
  const needs: Signal[] = [];
  for (const focus of Object.keys(decks) as Focus[]) {
    const group = rows
      .filter((r) =>
        focus === 'inversions'
          ? !r.nodeIds.includes(decks.chords) &&
            r.nodeIds.some((n) => n === decks.inversions || n === 'kt-inv-min-triads')
          : r.nodeIds.includes(decks[focus])
      )
      .slice(-8);
    if (group.length < 3) continue;
    const recent = group.slice(-3);
    const misses = group.filter((r) => !r.correct).length;
    const slow = group.filter(
      (r) =>
        r.correct &&
        r.latencyMs !== null &&
        r.latencyMs >= settings.latencyBandsMs.knownMs
    ).length;
    if (
      recent.every(
        (r) =>
          r.correct &&
          (r.latencyMs === null || r.latencyMs < settings.latencyBandsMs.automaticMs)
      )
    )
      continue;
    const name = skills[focus];
    if (misses >= 2 && recent.some((r) => !r.correct))
      needs.push({
        focus,
        weight: 40 + (60 * misses) / group.length,
        ease: misses / group.length > 0.3,
        reason:
          name +
          ' needed another try on ' +
          misses +
          ' of your last ' +
          group.length +
          ' prompts.',
      });
    else if (
      slow >= 2 &&
      recent.some(
        (r) => r.latencyMs !== null && r.latencyMs >= settings.latencyBandsMs.knownMs
      )
    )
      needs.push({
        focus,
        weight: 28 + (30 * slow) / group.length,
        reason:
          name +
          ' was accurate but slow on ' +
          slow +
          ' recent prompts. Try recalling the shape.',
      });
  }
  return needs.sort((a, b) => b.weight - a.weight)[0];
}

export type WarmKind = 'path' | 'technique' | 'musicality';
export function warmUps(
  settings: Settings,
  past: readonly SessionRow[],
  now: number,
  plan: DailyPlan,
  plans = skillPlans(settings, past, now)
) {
  const path = journey(settings, past, now);
  const { technique, musicality } = plans;
  const needs = skillNeed(plans, settings, path.active.number, now);
  const boost = (key: 'technique' | 'musicality') => {
    const need = needs.ranked.find((p) => p.key === key)!;
    return gap(key) > 0 ? need.gap + (need.paper ? 30 : 0) : 0;
  };
  const recent = past.filter((row) => row.daily && counts(row));
  const turns = recent.flatMap((r) =>
    r.daily?.coach?.technique || r.studies?.some((a) => a.technique)
      ? ['technique']
      : r.daily?.coach?.musicality || r.studies?.some((a) => a.musicality)
        ? ['musicality']
        : r.studies?.some(isPathAttempt)
          ? ['path']
          : []
  );
  const gap = (name: WarmKind) => turns.length - 1 - turns.lastIndexOf(name);
  const t = technique.next;
  const m = musicality.next;
  const personal = musicality.pianoNext;
  const repair = personal?.reviews[0]?.clear === false ? personal : undefined;
  const mPick = repair ?? m;
  // Browsing a harder lesson or missing a review must not permanently
  // redirect the warm-up away from the next unfinished assignment.
  const nextTarget = path.active.next;
  const lastPath =
    nextTarget &&
    path.latest.get(studyKey(nextTarget.lesson, nextTarget.index))?.result === 'retry'
      ? nextTarget
      : undefined;
  // The first three stages lay the ground for everything else, so the path takes
  // two warm-ups in three there. A course that needs a repair can still step in.
  const ground = path.active.number < 3 && !!(lastPath || path.active.next);
  const early =
    ground &&
    turns.length > 0 &&
    !(turns.length > 1 && turns.slice(-2).every((t) => t === 'path'));
  const passedBefore = (key: string, ts: number) =>
    past.some(
      (r) =>
        r.startTs < ts &&
        r.studies?.some((a) => isPathAttempt(a) && a.key === key && a.result === 'pass')
    );
  // At every stage, a look back is followed by a step forward. Otherwise reviews
  // pile up until there is always one due and the next lesson never comes.
  const lookedBack = recent
    .filter((r) => r.studies?.some(isPathAttempt))
    .slice(-2)
    .some((r) =>
      r.studies!.filter(isPathAttempt).every((a) => passedBefore(a.key, r.startTs))
    );
  const due = (lookedBack && path.active.next) || path.inProgress ? undefined : path.due;
  const target = lastPath ?? due ?? path.active.next;
  const next = recent.length > 0;
  const wanted = settings.firstSession?.profile?.goals.includes('technique');
  const since = (ts?: number) => (ts === undefined ? Infinity : daysBetween(ts, now));
  function score(
    kind: WarmKind,
    enabled: boolean,
    prefer: boolean,
    retry: boolean,
    due: boolean,
    started: boolean
  ) {
    if (!enabled) return -Infinity;
    if (prefer) return 1000;
    const wait = gap(kind);
    if (turns.length && wait === 0) return -1;
    return (
      (wait >= (ground ? 5 : 3) ? 150 + wait : wait * 12) +
      (retry ? 70 : due ? 45 : started ? 15 : 0)
    );
  }
  const options = [
    {
      kind: 'path' as const,
      weight:
        early && target
          ? 100
          : score(
              'path',
              !!target && !!(plan.study || path.inProgress || due || gap('path') >= 3),
              false,
              !!lastPath,
              !!due,
              !!plan.study
            ),
      reason: lastPath
        ? 'Retry a tricky path exercise.'
        : path.inProgress
          ? 'Continue the study from your last saved step.'
          : due
            ? 'Recall a familiar exercise.'
            : 'Build the next skill on your path.',
    },
    {
      kind: 'technique' as const,
      weight:
        score(
          'technique',
          !technique.pause &&
            settings.technique?.daily !== false &&
            (next ||
              !!wanted ||
              !!technique.latest ||
              !!settings.technique?.daily ||
              !!technique.pinned ||
              !!settings.path?.placements?.technique),
          settings.technique?.daily === true,
          t.retry,
          t.overdue >= 0,
          !!technique.latest || !!technique.pinned
        ) +
        (wanted && (!turns.length || gap('technique') > 0) ? 20 : 0) +
        boost('technique') -
        (since(technique.latest?.ts) === 0 ? 22 : 0),
      reason: technique.pinned
        ? 'Return to your chosen movement at ' + t.speed + ' bpm.'
        : t.retry
          ? 'Rebuild the movement at an easier pace.'
          : t.overdue >= 0
            ? 'Check whether the movement still feels easy.'
            : 'Prepare your hands with one movement.',
    },
    {
      kind: 'musicality' as const,
      weight:
        score(
          'musicality',
          settings.musicality?.daily !== false &&
            (next ||
              !!musicality.latest ||
              !!repair ||
              !!settings.musicality?.daily ||
              !!settings.path?.placements?.musicality),
          settings.musicality?.daily === true,
          !!repair || m.retry,
          m.due >= 0,
          !!musicality.latest
        ) +
        boost('musicality') -
        (since(musicality.latest?.ts) === 0 ? 22 : 0),
      reason: repair
        ? 'You marked this sound for more practice at the piano.'
        : m.retry
          ? 'You asked to hear this contrast again.'
          : m.due >= 0
            ? 'Listen again without a hint.'
            : 'Listen for one change in the sound.',
    },
  ].sort((a, b) => b.weight - a.weight);
  const best = options[0]!;
  // A pinned piece can offer a recall every day. Keep the first one and
  // alternate it with skill warm-ups so the other courses still get a turn.
  const songTurn = !!plan.recall?.songId && recent.length % 2 === 0;
  let why = '';
  if (
    !plan.assignment &&
    !plan.gentle &&
    best.weight >= 0 &&
    (!songTurn || best.weight >= 900)
  ) {
    plan.technique = best.kind === 'technique' ? t.lesson : undefined;
    plan.musicality = best.kind === 'musicality' ? mPick.lesson : undefined;
    plan.study = best.kind === 'path' ? target : undefined;
    plan.recall = undefined;
    why = best.reason;
  }
  return {
    why,
    needs,
    stage: path.active.number + 1,
    path: path.active,
    journey: path,
    rest: technique.pause,
    technique: t,
    music: mPick,
  };
}
export const aligned: Record<Focus, Track> = {
  keys: 'reading',
  chords: 'theory',
  inversions: 'theory',
  touch: 'reading',
  rhythm: 'improv',
  ear: 'ear',
};

export function phraseSpeed(focus: Focus, past: readonly SessionRow[], ease: boolean) {
  const latest = past
    .flatMap((r) =>
      r.daily?.performance?.skill === focus && r.daily.performance.latest
        ? [r.daily.performance.latest]
        : []
    )
    .slice(-3);
  if (ease || latest.slice(-2).filter((t) => t.corrections > 0).length === 2) return 60;
  if (latest.length === 3 && latest.every((t) => !t.assisted && !t.corrections))
    return 78;
  return 72;
}
