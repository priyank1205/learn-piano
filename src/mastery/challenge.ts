import { phrases } from '../artistry/plan.ts';
import type { Course } from '../curriculum/entry.ts';
import type { Study } from '../curriculum/patterns.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import { markTimed, type Marks } from '../exam/check.ts';
import { excerpt } from '../exam/recovery.ts';
import { draw, type ScoreTask, type TechniqueTask } from '../exam/draw.ts';
import type { Played } from '../exam/useStage.ts';
import type { SessionRow, Settings } from '../store/types.ts';
import { noteNameOf } from '../theory.ts';
import { passes, thresholds, type PageVisit, type Proof, type Phase } from './proof.ts';

export const briefs: Record<Course, string> = {
  reading: 'Scan the page once. Play straight through, even after a slip.',
  ear: 'Listen to the line up to twice. Echo the notes and rhythm after the count-in.',
  theory: 'Make one prediction from the score. Then play the passage as written.',
  technique:
    'Keep the attacks even and check how the motion feels. Stop if it feels uncomfortable.',
  improv: 'Borrow the opening. Answer with a different ending, one note per click.',
  musicality:
    'Play the written notes. Make one contrast clear enough for someone else to hear.',
};
type Question = { ask: string; options: string[]; correct: number; tip?: string };
function question(study: Study, level: number): Question {
  const pitches = study.steps.map((s) => Math.max(...s.keys));
  const i = level < 2 ? 1 : pitches.findIndex((n) => n !== pitches[0]);
  const to = i < 1 ? 1 : i;
  const diff = pitches[to]! - pitches[0]!;
  const about = 'from the first attack to attack ' + (to + 1) + '?';
  if (level < 2)
    return {
      ask: 'Which way does the highest note move ' + about,
      options: ['Down', 'Same note', 'Up'],
      correct: Math.sign(diff) + 1,
    };
  if (level < 5)
    return {
      ask: 'How far does the highest note move ' + about,
      options: ['0–2 semitones', '3–6 semitones', '7 or more'],
      correct: Math.abs(diff) <= 2 ? 0 : Math.abs(diff) <= 6 ? 1 : 2,
    };
  const chords = study.steps.flatMap((s, i) => (s.keys.length > 1 ? [i] : []));
  if (chords.length >= 2) {
    const a = chords[0]!,
      b = chords[1]!;
    const high = Math.sign(pitches[b]! - pitches[a]!);
    const low = Math.sign(
      Math.min(...study.steps[b]!.keys) - Math.min(...study.steps[a]!.keys)
    );
    return {
      ask: 'How do the outer voices move between the first two chord attacks?',
      tip: 'Trace the top and bottom lines separately.',
      options: ['Same direction', 'Opposite directions', 'One stays', 'Both stay'],
      correct: !high && !low ? 3 : !high || !low ? 2 : high === low ? 0 : 1,
    };
  }
  const distances = pitches.slice(1).map((p, j) => Math.abs(p - pitches[j]!));
  const largest = Math.max(...distances);
  const start = Math.max(0, largest - (pitches.reduce((a, b) => a + b, 0) % 4));
  const options = Array.from({ length: 4 }, (_, i) => start + i);
  return {
    ask: 'What is the widest jump in semitones between consecutive top notes?',
    options: options.map(String),
    correct: options.indexOf(largest),
  };
}
export type Challenge = ReturnType<typeof challenge>;
export function challenge(
  task: ScoreTask | TechniqueTask,
  course: Course,
  phase: Phase,
  ts: number
) {
  const level = syllabus.findIndex((s) => s.id === task.stage);
  const line = course === 'ear' || course === 'improv';
  const writtenRhythm = course === 'ear' && level >= 2;
  const size = level < 2 ? 4 : level < 5 ? 6 : level < 7 ? 8 : 12;
  const steps = task.study.steps.slice(0, size).map((s, at) => ({
    at: writtenRhythm ? s.at - task.study.steps[0]!.at : at,
    keys: [Math.max(...s.keys)],
  }));
  const study: Study = line
    ? {
        ...task.study,
        steps,
        meter: writtenRhythm ? task.study.meter : 4,
        beats: Math.floor(steps.at(-1)!.at) + 1,
      }
    : task.study;
  const bpm = line ? Math.min(task.bpm, 56 + level * 5) : task.bpm;
  const fingerprint = study.steps.map((s) => s.at + '=' + s.keys.join('.')).join('/');
  const song = 'song' in task ? task.song : undefined;
  const page: PageVisit = {
    stage: task.stage,
    course,
    phase,
    item: task.item,
    ts,
    song,
    fingerprint,
  };
  const opening = Math.min(Math.floor(steps.length / 2), level < 4 ? 2 : 3);
  const instruction =
    course === 'ear'
      ? 'Start on ' +
        noteNameOf(steps[0]!.keys[0]!) +
        '. Play ' +
        steps.length +
        (writtenRhythm ? ' notes in the rhythm you heard.' : ' notes, one per beat.')
      : course === 'improv'
        ? 'Start with ' +
          steps
            .slice(0, opening)
            .map((s) => noteNameOf(s.keys[0]!))
            .join(' · ') +
          '. Change the ending over the next ' +
          (steps.length - opening) +
          ' beats.'
        : task.paper === 'technique'
          ? task.detail
          : task.score.bars + ' bars · ' + task.score.page.key;
  const contrasts =
    level < 3
      ? ['Join the notes', 'Separate the notes']
      : level < 6
        ? ['Join the first half, detach the rest', 'Detach the first half, join the rest']
        : ['Bring the first half forward', 'Bring the second half forward'];
  return {
    page,
    study,
    bpm,
    opening,
    instruction,
    contrasts,
    question: course === 'theory' ? question(study, level) : undefined,
    score: line || task.paper === 'technique' ? undefined : task.score,
    spelled: task.paper === 'technique' ? task.spelled : undefined,
    title: song
      ? task.title + ' · ' + task.detail
      : task.paper === 'technique'
        ? task.title
        : 'Fresh study · ' + task.score.page.key,
  };
}

export async function newChallenge(
  settings: Settings,
  rows: readonly SessionRow[],
  stage: string,
  course: Course,
  phase: Phase,
  now: number,
  random = Math.random
) {
  const pages = settings.skillPages ?? [];
  const known = new Set([
    ...phrases(settings.independent),
    ...pages.map((p) => p.item),
    ...rows.flatMap(
      (r) =>
        r.studies?.flatMap((a) =>
          a.reading ? [a.reading.phrase] : a.exam ? [a.exam.item] : []
        ) ?? []
    ),
  ]);
  const rejected: PageVisit[] = [];
  for (let i = 0; i < 16; i++) {
    const kind =
      phase === 'transfer'
        ? 'piece'
        : course === 'technique' && i < 6
          ? 'technique'
          : 'reading';
    const task = await draw(
      stage,
      kind,
      rows,
      { ...settings, skillPages: [...pages, ...rejected] },
      now,
      random
    );
    if (task.paper === 'ear' || !task.study.steps.length) continue;
    const c = challenge(task, course, phase, now);
    if (
      c.study.steps.length < 4 ||
      known.has(task.item) ||
      c.study.steps.some((s) => s.keys.some((n) => n < 36 || n > 96)) ||
      pages.some((p) => p.fingerprint === c.page.fingerprint) ||
      (course === 'musicality' && c.study.steps.length < 6)
    ) {
      rejected.push(c.page);
      continue;
    }
    return c;
  }
  throw new Error('No fresh passage available');
}

export type Decision = {
  prediction?: number;
  easy?: boolean;
  intention?: number;
  heard?: number;
  witness?: Proof['witness'];
  note?: string;
};
export function evaluate(c: Challenge, p: Played, settings: Settings, d: Decision) {
  const { study, page, bpm } = c;
  const { course } = page;
  let target = study;
  let criterion: boolean | undefined;
  let issue = '';
  let success =
    course === 'ear'
      ? 'You echoed the pitches and rhythm by ear.'
      : 'You kept the notes and the pulse together.';
  if (course === 'theory') {
    criterion = d.prediction === c.question!.correct;
    success =
      'You predicted “' +
      c.question!.options[c.question!.correct] +
      '” and played it in time.';
    if (!criterion)
      issue =
        'The answer was “' +
        c.question!.options[c.question!.correct] +
        '”. ' +
        (c.question!.tip ?? 'Trace the highest notes on the score.');
  } else if (course === 'technique') {
    criterion = d.easy === true;
    success = 'You played steadily and reported that the movement felt easy.';
    if (!criterion)
      issue = 'Rest your hands. Next time, try the motion at a comfortable speed.';
  } else if (course === 'musicality') {
    criterion = (d.intention === 0 || d.intention === 1) && d.heard === d.intention;
    success =
      'Your chosen contrast came through — “' + c.contrasts[d.intention ?? 0] + '”.';
    if (!criterion)
      issue = 'Exaggerate the contrast once, then listen from further away.';
  } else if (course === 'improv') {
    success = 'You kept the opening and gave it a new ending in time.';
    // The opening is prescribed. Grade the reply against its own pitches
    // on the original pulse, never against a single supposedly correct tune.
    const notes = p.events.filter(
      (e) => e.type === 'on' && e.ts >= p.origin - 180 && e.ts < p.end
    );
    const different = study.steps
      .slice(c.opening)
      .some((s, i) => notes[c.opening + i] && s.keys[0] !== notes[c.opening + i]!.pitch);
    criterion = d.heard === 1 && different && notes.length === study.steps.length;
    if (!criterion)
      issue = 'Keep the opening and change the reply. Give each beat one note.';
    target = {
      ...study,
      steps: study.steps.map((s, i) =>
        i < c.opening || !notes[i] ? s : { ...s, keys: [notes[i]!.pitch] }
      ),
    };
  }
  const m: Marks = markTimed(target, 'mastery', bpm, p.origin, p.events, settings);
  const t = thresholds(course);
  const cue =
    issue || (m.accuracy < t.notes || (m.pulse ?? 0) < t.pulse ? m.cue : success);
  const proof: Proof = {
    page,
    title: c.title,
    accuracy: m.accuracy,
    pulse: m.pulse ?? 0,
    cue,
    take: p.take,
    criterion,
    witness: d.witness,
    note: d.note?.trim(),
  };
  if (!passes(proof) && m.trouble !== undefined && m.focus && !issue) {
    // Only offer the spent material, after the check. For an improvised
    // answer the target already uses the player's own pitches.
    const { steps } = excerpt(target, m.trouble, m.focus, c.title).study;
    const beat = 60 / (bpm * 0.7);
    proof.example = {
      label: 'Hear the change slowly',
      notes: steps.flatMap(({ at, keys }, i) =>
        keys.map((pitch) => ({
          pitch,
          at: at * beat,
          duration: Math.min(1, (steps[i + 1]?.at ?? at + 1) - at) * beat * 0.85,
        }))
      ),
    };
  }
  return proof;
}

export function recordProof(
  proof: Proof,
  bpm: number,
  ts: number,
  ms: number
): StudyAttempt {
  return {
    key: ['proof', proof.page.stage, proof.page.course, proof.page.phase].join('/'),
    ts,
    ms,
    bpm,
    mode: 'timed',
    result: passes(proof) ? 'pass' : 'retry',
    proof,
  };
}
