import { daysBetween } from '../store/weeks.ts';
import { bridge, startingTempo } from '../teaching/pathCoach.ts';
import { repairStart, type Study } from './patterns.ts';
import type { Journey, StageProgress, Target } from './progress.ts';
import { describe } from './stagePiece.ts';
import { studyKey } from './syllabus.ts';

export type Group = { from: number; size: number };
export type Focus = 'prepare' | number | Group | undefined;
type Intro = { study: Study; from: number };

// Grow around the crossing or missed change. Keep the actual fingering,
// voicing and relative rhythm of the full study, including offbeats.
export function afterMove(
  { lesson, index }: Target,
  intro: Intro,
  focus: Focus
): Group | undefined {
  if (lesson.kind === 'ear' || focus === undefined) return;
  const study = lesson.studies[index]!;
  const n = study.steps.length;
  const group =
    focus === 'prepare'
      ? { from: intro.from, size: intro.study.steps.length }
      : typeof focus === 'number'
        ? { from: repairStart(study, focus), size: 3 }
        : focus;
  if (group.from < 0 || group.size < 1 || group.from + group.size > n) return;
  // Restore the missing voice before asking for a longer span.
  if (
    focus === 'prepare' &&
    group.size < n &&
    intro.study.steps.some(
      (s, i) => s.keys.length < study.steps[group.from + i]!.keys.length
    )
  )
    return group;
  const size = Math.min(group.size + 8, Math.max(5, group.size * 2));
  if (size >= n - 1) return;
  const from = Math.max(
    0,
    Math.min(n - size, group.from - Math.floor((size - group.size) / 2))
  );
  return { from, size };
}
export function passage(study: Study, group: Group): Study {
  const { from, size } = group;
  const slice = study.steps.slice(from, from + size);
  const start = slice[0]!.at;
  return {
    ...study,
    title:
      size === 1
        ? 'Complete the chord'
        : 'Changes ' + (from + 1) + '–' + (from + size) + ' of ' + study.steps.length,
    steps: slice.map((s) => ({ ...s, at: s.at - start })),
    beats: Math.ceil((study.steps[from + size]?.at ?? study.beats) - start),
  };
}

// Carry fluent movements within one lesson. A new hand, a denser chord
// or a changed rhythm still gets its own lead-in.
function familiar(a: Study, b: Study) {
  const shift = b.steps[0]!.keys[0]! - a.steps[0]!.keys[0]!;
  return (
    Math.abs(shift) < 12 &&
    a.meter === b.meter &&
    b.steps.length === a.steps.length &&
    b.steps.every((s, i) => {
      const prior = a.steps[i]!;
      return (
        s.at === prior.at &&
        s.keys.length === prior.keys.length &&
        s.keys.every((k, j) => Math.abs(k - prior.keys[j]! - shift) <= 2)
      );
    })
  );
}

export function startStudy(path: Journey, target: Target, intro: Intro, now: number) {
  const { lesson, index } = target;
  const key = studyKey(lesson, index);
  const study = lesson.studies[index]!;
  const last = path.latest.get(key);
  const review = path.completed.has(key);
  const prev = index > 0 ? path.latest.get(studyKey(lesson, index - 1)) : undefined;
  const carry =
    !last &&
    lesson.kind !== 'ear' &&
    !!prev &&
    prev.result === 'pass' &&
    !prev.preparation &&
    prev.mode !== 'guided' &&
    daysBetween(prev.ts, now) <= 7 &&
    familiar(lesson.studies[index - 1]!, study);
  let focus: Focus;
  if (last?.preparation) {
    const prior = last.preparation === 'first' ? 'prepare' : last.group;
    // A corrected group is worth another try. A clean one opens its continuation.
    if (
      last.group &&
      last.group.from >= 0 &&
      last.group.size > 0 &&
      last.group.from + last.group.size <= study.steps.length &&
      lesson.kind !== 'ear' &&
      last.repeatGroup
    )
      focus = last.group;
    else focus = afterMove(target, intro, prior);
  } else if (
    last?.result === 'retry' &&
    last.trouble !== undefined &&
    study.steps[last.trouble]
  ) {
    focus = lesson.kind === 'ear' ? 'prepare' : last.trouble;
  } else if (!review && !last && !carry) focus = 'prepare';
  const bpm =
    carry && prev?.bpm && study.bpm
      ? Math.min(prev.bpm, study.bpm)
      : startingTempo(study, last);
  return { focus, bpm, carry, review, last };
}

export function nextInLesson({ lesson, index }: Target, completed: ReadonlySet<string>) {
  const next = lesson.studies.findIndex(
    (_, i) => i > index && !completed.has(studyKey(lesson, i))
  );
  return next < 0 ? undefined : { lesson, index: next };
}

/** One explanation for the same destination on Path, Roadmap and in the coach. */
export function nextCue(path: Journey, stage: StageProgress) {
  if (stage.tune) return stage.tune.tune.idea;
  if (stage.check) return describe(stage.check.next);
  if (!stage.next) return stage.pieces.find((p) => !p.done)?.detail ?? stage.stage.goal;
  const { lesson, index } = stage.next;
  const last = path.latest.get(studyKey(lesson, index));
  const study = lesson.studies[index]!;
  if (last?.preparation) {
    if (last.repeatGroup)
      return 'Keep the same short group. Join it once without stopping.';
    return 'Your last move is saved. Pick up at the next part of “' + study.title + '”.';
  }
  if (last?.result === 'retry' && last.trouble !== undefined && lesson.kind !== 'ear')
    return 'Start at change ' + (last.trouble + 1) + '. Then join it to the phrase.';
  if (last?.mode === 'timed' && study.bpm)
    return (
      'Try “' +
      study.title +
      '” at ' +
      startingTempo(study, last) +
      ' bpm. Your target is ' +
      study.bpm +
      ' bpm.'
    );
  if (!stage.cleared && !last) return bridge[stage.stage.id] ?? stage.stage.goal;
  return lesson.cue;
}
