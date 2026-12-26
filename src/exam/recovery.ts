import { names, type Study } from '../curriculum/patterns.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import { daysBetween } from '../store/weeks.ts';
import type { ExamAttempt, Paper } from './plan.ts';
import type { Page } from '../reading/music.ts';
import type { Exercise } from '../ear/music.ts';

export type Difficulty = 'pitch' | 'pulse' | 'chord' | 'gap' | 'extra';
export type Spot = {
  study: Study;
  page?: Page;
  listening?: {
    range: [number, number];
    anchor: string;
    cue: string;
    prompt: Exercise['prompt'];
    bpm: number;
  };
  index: number;
  focus: Difficulty;
  location: string;
  checkClock?: boolean;
};
export type Phase = 'guide' | 'join' | 'return';
export type Repair = {
  stage: string;
  paper: Paper;
  source: number;
  phase: Phase;
  clean: boolean;
  focus: Difficulty;
  index: number;
  cue?: string;
};
export type PracticeAttempt = StudyAttempt & { repair: Repair };

// Preserve the actual spacing and voicing around the first affected attack.
// This is from a spent paper. Never draw, preview or consume a future item.
export function excerpt(
  study: Study,
  at: number,
  focus: Difficulty,
  location: string,
  bpm?: number
): Spot {
  const index = Math.max(0, Math.min(at, study.steps.length - 1));
  const from = Math.max(0, Math.min(index - 2, study.steps.length - 5));
  const group = study.steps.slice(from, from + 5);
  const steps = group.map((s) => ({ keys: s.keys, at: s.at - group[0]!.at }));
  return {
    focus,
    location,
    index: index - from,
    study: {
      title: study.title,
      steps,
      meter: study.meter,
      flat: study.flat,
      spelling: study.spelling,
      bpm,
      beats: Math.ceil(steps.at(-1)!.at + 1),
    },
  };
}

/** Keep the clefs, rhythm and bar line for written papers. Replace notes
 * outside the short exercise with rests, so the score and click agree. */
export function writtenSpot(
  page: Page,
  study: Study,
  at: number,
  focus: Difficulty,
  bpm: number
): Spot {
  const bar = Math.floor(study.steps[at]!.at / study.meter);
  const start = bar * study.meter;
  const steps = study.steps.filter((s) => s.at >= start && s.at < start + study.meter);
  const local = steps.indexOf(study.steps[at]!);
  const spot = excerpt(
    { ...study, steps },
    local,
    focus,
    'Bar ' + (bar + (page.first ?? 1)),
    bpm
  );
  const offset = steps[local - spot.index]!.at - start;
  for (const step of spot.study.steps) step.at += offset;
  spot.study.beats = study.meter;
  const end = spot.study.steps.at(-1)!.at;
  spot.page = {
    ...page,
    phrase: '',
    first: bar + (page.first ?? 1),
    level: { ...page.level, bars: 1 },
    clefs: {
      treble: [page.clefs?.treble?.[bar] ?? 'treble'],
      bass: [page.clefs?.bass?.[bar] ?? 'bass'],
    },
    marks: page.marks
      .filter((m) => m.bar === bar)
      .map((m) => {
        const beat = m.tick / page.unit;
        if (
          beat + 0.0001 < offset ||
          beat > end + 0.0001 ||
          (m.tie && beat <= offset + 0.0001)
        )
          return {
            staff: m.staff,
            bar: 0,
            tick: m.tick,
            length: m.length,
            names: [],
            tie: false,
          };
        return { ...m, bar: 0 };
      }),
  };
  return spot;
}

function original(a: ExamAttempt): Spot {
  const e = a.exam;
  if (e.spot) return e.spot;
  // Older backups kept marks but no score. Use a known syllabus example
  // instead of claiming to have identified the notes in that attempt.
  const stage = syllabus.find((s) => s.id === e.stage)!;
  const timed = e.pulse !== undefined;
  const focus = timed && e.pulse! < e.accuracy ? 'pulse' : 'pitch';
  const lesson =
    stage.lessons.find(
      (l) =>
        l.kind ===
        (focus === 'pulse'
          ? 'time'
          : e.paper === 'ear'
            ? 'ear'
            : e.paper === 'technique'
              ? 'play'
              : 'read')
    ) ?? stage.lessons[0]!;
  const study = lesson.studies[0]!;
  return excerpt(
    study,
    1,
    focus,
    'Similar example · Stage ' + (syllabus.indexOf(stage) + 1),
    timed ? (study.bpm ?? a.bpm ?? 60) : undefined
  );
}

// Train the part the pianist actually had to hear. In particular, a bass
// line in an arrangement is much easier if the other parts disappear.
export function listeningContext(round: Exercise, spot: Spot, index: number) {
  const { item, prompt, steps } = round;
  const from = index - spot.index;
  const start = steps[from]!.at;
  const stop = steps[from + spot.study.steps.length]?.at ?? round.study.beats;
  const id = item.lesson.id;
  const cue =
    id === 'direction' || id === 'skip'
      ? 'Play only the second note.'
      : id === 'third'
        ? 'Pick out just the middle note of the chord.'
        : id === 'bass'
          ? 'Play only the lowest note of each bar.'
          : id === 'top'
            ? 'Play only the high melody.'
            : id === 'loop' || id === 'colour'
              ? 'Play the chords under the tune.'
              : id === 'arrange'
                ? 'Echo the tune and chords together.'
                : 'Echo the sounds in order.';
  return {
    range: item.range,
    anchor: item.anchor,
    cue,
    bpm: item.bpm,
    prompt: prompt.filter((n) => n.at >= start && n.at < stop),
  };
}

function phraseTempo(bpm: number | undefined, phase: Phase | 'ready') {
  return bpm && phase === 'join' ? Math.max(24, Math.round(bpm * 0.8)) : bpm;
}

export function recoveryFor(
  last: ExamAttempt,
  practices: readonly PracticeAttempt[],
  now: number,
  repeats = 0
) {
  const { stage, paper } = last.exam;
  const link = '#/exam?stage=' + stage + '&paper=' + paper;
  const spot = original(last);
  let phase: Phase | 'ready' = 'guide';
  let lastTs = last.ts;
  let joined = 0,
    failures = 0,
    missesToday = 0;
  let cue = last.exam.cue;
  let focus = spot.focus,
    index = spot.index;
  // Rebuild the sequence from saved keyboard attempts. An assisted try or
  // a return on the same day can never stand in for independent recall.
  for (const a of practices) {
    const r = a.repair;
    if (
      r.source !== last.ts ||
      r.paper !== paper ||
      r.stage !== stage ||
      a.ts <= lastTs ||
      a.ts > now
    )
      continue;
    if (phase === 'ready' && daysBetween(lastTs, a.ts) > 7) phase = 'return';
    if (
      r.phase !== phase ||
      (phase === 'return' && daysBetween(joined, a.ts) < 1) ||
      (phase === 'guide'
        ? a.mode !== 'guided'
        : a.mode !== (spot.study.bpm ? 'timed' : 'independent') ||
          a.bpm !== phraseTempo(spot.study.bpm, phase))
    )
      continue;
    lastTs = a.ts;
    if (!r.clean) {
      failures++;
      if (daysBetween(a.ts, now) === 0) missesToday++;
      focus = r.focus;
      index = Math.max(0, Math.min(spot.study.steps.length - 1, r.index));
      cue = r.cue ?? cue;
      phase = 'guide';
    } else if (phase === 'guide') phase = 'join';
    else if (phase === 'join') {
      joined = a.ts;
      phase = 'return';
    } else {
      phase = 'ready';
    }
  }
  // After a long gap, repeat the short unaided check, not the whole repair.
  if (phase === 'ready' && daysBetween(lastTs, now) > 7) phase = 'return';
  const rest = missesToday >= 2;
  const later = phase === 'return' && daysBetween(joined, now) === 0;
  const ready = phase === 'ready';
  const waiting = !ready && (rest || later);
  const turns = failures + repeats;
  const drill = teaching({ ...spot, focus, index }, turns, paper);
  const bpm =
    phase === 'guide'
      ? focus === 'pulse' || focus === 'extra'
        ? drill.study.bpm
        : undefined
      : phraseTempo(spot.study.bpm, phase);
  const title = ready
    ? 'Ready for a fresh paper'
    : rest
      ? 'A good place to pause'
      : later
        ? 'Let it settle overnight'
        : phase === 'return'
          ? 'Try it without help'
          : phase === 'join'
            ? 'Put the phrase back together'
            : drill.title;
  const action = ready
    ? 'You played the phrase independently on two days. Try new material.'
    : rest
      ? 'Leave this spot for today. Next time we’ll try a different approach.'
      : later
        ? 'You played it without lights. Come back another day for one short check.'
        : phase === 'return'
          ? paper === 'ear'
            ? 'Listen once. ' + (spot.listening?.cue ?? 'Echo without lights.')
            : 'Play once without lights or a demonstration.'
          : phase === 'join'
            ? spot.listening
              ? spot.listening.cue
              : spot.page
                ? 'Read this bar without lights. Count through the rests.'
                : 'Play the original group without lights.'
            : drill.cue;
  return {
    source: last.ts,
    stage,
    paper,
    link,
    href: link + '&repair',
    spot,
    phase,
    bpm,
    waiting,
    ready,
    later,
    rest,
    turns,
    lastTs,
    focus,
    index,
    cue,
    title,
    action,
    drill,
  };
}
export type Recovery = ReturnType<typeof recoveryFor>;

function teaching(spot: Spot, turns: number, paper: Paper) {
  const { study, index, focus } = spot;
  const target = study.steps[index]!;
  const chord = target.keys.length > 1;
  const key = names(target.keys, study);
  const from = Math.max(0, index - 1);
  const pair = study.steps.slice(from, from + 2);
  const slow = Math.max(24, Math.round((study.bpm ?? 68) * (turns ? 0.55 : 0.72)));
  const build = (title: string, cue: string, keys: number[][], times?: number[]) => {
    const steps = keys.map((notes, i) => ({
      keys: notes,
      at: times ? times[i]! - times[0]! : i,
    }));
    return {
      title,
      cue,
      study: { ...study, steps, beats: Math.ceil(steps.at(-1)!.at + 1), bpm: slow },
    };
  };
  if (focus === 'pulse' || focus === 'extra') {
    if (!turns || turns % 3 === 0)
      return build(
        'Tap just the rhythm',
        focus === 'extra'
          ? 'Keep one finger on middle C. Leave space between attacks.'
          : 'Take the pitches away. Listen, then tap the rhythm on middle C.',
        study.steps.map(() => [60]),
        study.steps.map((s) => s.at)
      );
    if (turns % 3 === 1)
      return build(
        'Count the gap',
        'Say the beat aloud. Tap only these two arrivals on middle C.',
        pair.map(() => [60]),
        pair.map((s) => s.at)
      );
    return build(
      'Trace the top line',
      'Keep the pulse. Play only the highest note of each group.',
      study.steps.map((s) => [Math.max(...s.keys)]),
      study.steps.map((s) => s.at)
    );
  }
  if (chord) {
    const keys = target.keys.toSorted((a, b) => a - b);
    if (turns % 2)
      return build(
        'Find the edges',
        'Play the lowest and highest notes together, then fill in the shape.',
        [[keys[0]!, keys.at(-1)!], keys]
      );
    return build(
      'Unpack the chord',
      'Play from the bottom up. Then land all the notes together.',
      [...keys.map((n) => [n]), keys]
    );
  }
  if (study.steps.length === 1 && spot.listening && turns % 3 !== 1) {
    const bottom = spot.listening.prompt[0]!.pitch;
    return turns % 3 === 0
      ? build(
          'Sing the change',
          'Start on the reference note. Sing the next sound, then play it.',
          [[bottom], target.keys]
        )
      : build(
          'Work backwards',
          'Play the target, return to the reference, then find the target again.',
          [target.keys, [bottom], target.keys]
        );
  }
  if (turns % 3 === 1 || study.steps.length === 1)
    return build(
      'Find one landing',
      'Sing ' + key + ', find it, then release and repeat.',
      [target.keys, target.keys]
    );
  if (turns % 3 === 2)
    return build(
      'Work backwards',
      'Play the last sound first. Go back one step and join them.',
      [pair[1]!.keys, ...pair.map((s) => s.keys)]
    );
  return build(
    focus === 'gap'
      ? 'Bridge the gap'
      : paper === 'ear'
        ? 'Sing the change'
        : 'Connect two moves',
    focus === 'gap'
      ? 'Look ahead to ' + key + '. Play into it without stopping.'
      : paper === 'ear'
        ? 'Listen, sing the two sounds, then find them on the keys.'
        : 'Find ' + key + ' with your eyes first. Play only this pair.',
    pair.map((s) => s.keys)
  );
}

export function practiceRecord(
  r: Recovery,
  ts: number,
  ms: number,
  clean: boolean,
  miss?: { focus: Difficulty; index: number; cue: string }
): PracticeAttempt {
  if (r.ready || r.waiting) throw new Error('No practice turn is open.');
  return {
    key: 'repair/' + r.stage + '/' + r.paper,
    ts,
    ms,
    preparation: 'repair',
    bpm: r.bpm,
    mode: r.phase === 'guide' ? 'guided' : r.spot.study.bpm ? 'timed' : 'independent',
    result: 'practice',
    repair: {
      stage: r.stage,
      paper: r.paper,
      source: r.source,
      phase: r.phase,
      clean,
      focus: miss?.focus ?? r.focus,
      index: miss?.index ?? r.index,
      cue: miss?.cue,
    },
  };
}
