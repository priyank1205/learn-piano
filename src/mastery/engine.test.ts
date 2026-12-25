import { expect, it } from 'vitest';
import { wholePart } from '../book/progress.ts';
import { coachedPlan, type Track } from '../daily/coach.ts';
import { journey } from '../curriculum/progress.ts';
import { studyKey, syllabus } from '../curriculum/syllabus.ts';
import { freshRun } from '../first/profile.ts';
import {
  DEFAULT_SETTINGS,
  type Settings,
  type SessionRow,
  type RepRow,
} from '../store/types.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import type { Performance } from '../portfolio/capture.ts';
import { remember } from '../song/skills/progress.ts';
import { studyBar } from '../song/skills/bar.ts';
import { browse, collection } from '../song/library.ts';
import { songIds, piece } from '../song/catalog.ts';
import { isEdition, voiceLengths, rowsFor } from '../song/editions/index.ts';
import { courses } from '../song/course/plan.ts';
import { drillNeed, phraseSpeed } from './engine.ts';
import { atStage, stageOf, repertoireTarget } from './repertoire.ts';

const now = new Date(2026, 4, 10, 12).getTime(),
  day = 86400000;
const settings: Settings = { ...DEFAULT_SETTINGS, firstRunAt: now - 10 * day };
const assessed: Settings = {
  ...settings,
  firstSession: { profile: { ...freshRun(), answers: { keys: 'Strong' } } },
};
function visit(ago = 1, studies: StudyAttempt[] = []): SessionRow {
  const startTs = now - ago * day;
  return {
    id: String(ago),
    startTs,
    endTs: startTs + 600000,
    durationMin: 10,
    plannedBudgetMin: 10,
    mode: 'scheduled',
    returnMode: 'normal',
    nodeIds: [],
    trackMinutes: {},
    correct: 0,
    reps: 0,
    rollingAccuracy: 0,
    studies,
    daily: {
      focus: '',
      activeMs: 600000,
      phrases: 1,
      takeaway: '',
      next: '',
      coach: { attempts: 0 },
    },
  };
}
function reading(ago: number, result: StudyAttempt['result'] = 'retry'): StudyAttempt {
  return {
    key: 'reading/middle',
    ts: now - ago * day + 10,
    ms: 1000,
    mode: 'timed',
    result,
    reading: { id: 'middle', seed: 1, phrase: 'C', accuracy: 1, focus: 'pulse' },
  };
}
function lesson(track: Track, ago = 1) {
  const row = visit(ago);
  row.daily!.coach = {
    lesson: coachedPlan(assessed, [], [], now, 10, track).pick,
    outcome: 'pass',
    attempts: 1,
  };
  return row;
}

/** A session led by a tune. The next one can go to something else. */
function tuneDay(ago: number) {
  const row = visit(ago);
  row.daily!.coach = {
    tune: { id: 'mary', title: '', reason: '', review: false },
    outcome: 'practice',
    attempts: 1,
  };
  return row;
}

it('links a recurring pulse error to a slower phrase and clears the repair after a pass', () => {
  const past = [visit(1, [reading(1), reading(-1, 'pass')]), visit(2, [reading(2)])];
  expect(coachedPlan(assessed, [], past, now).tune).toBeDefined();
  past.push(tuneDay(0.8));
  const p = coachedPlan(assessed, [], past, now);
  expect(p.tune).toBeUndefined();
  expect(p.pick).toMatchObject({ track: 'reading', id: 'middle' });
  expect(p.adaptation?.why).toContain('pulse');
  expect(p.adaptation?.pace).toBe(60);
  expect(p.focus).toBe('rhythm');
  past.push(visit(0.5, [reading(0.5, 'pass')]));
  expect(
    coachedPlan(assessed, [], past, now).adaptation?.evidence.find(
      (e) => e.name === 'Sight-reading'
    )?.label
  ).not.toBe('Revisit');
});

it('carries the passed skill into one bar, then rotates and honours a manual choice', () => {
  const prior = lesson('ear', 3);
  const tunes = [tuneDay(2), tuneDay(1)];
  expect(coachedPlan(assessed, [], [prior, tunes[0]!], now).tune).toBeDefined();
  const auto = coachedPlan(assessed, [], [prior, ...tunes], now);
  expect(auto.tune).toBeUndefined();
  expect(auto.pick?.track).toBe('ear');
  expect(auto.adaptation?.apply).toBe(true);
  const changed = coachedPlan(assessed, [], [prior, ...tunes], now, 10, 'improv');
  expect(changed.options).toEqual(auto.options);
  expect(changed.pick?.track).toBe('improv');
  expect(changed.adaptation?.apply).toBe(false);
  const reply = visit(0.5);
  reply.daily!.coach!.applied = { point: studyBar(auto.place!).point, tracks: ['ear'] };
  const after = coachedPlan(assessed, [], [prior, reply], now);
  expect(after.pick?.track).not.toBe('ear');
  expect(after.adaptation?.apply).toBe(false);
  const repair = coachedPlan(assessed, [], [prior, visit(0.5, [reading(0.5)])], now);
  expect(repair.pick?.track).toBe('reading');
  expect(repair.adaptation?.apply).toBe(false);
});

it('leaves room for less recent courses even when the same check stays tricky', () => {
  const rows = [lesson('reading', 2), lesson('reading', 1)];
  for (const row of rows) {
    row.daily!.coach!.outcome = 'retry';
    row.studies = [reading(Number(row.id))];
  }
  expect(coachedPlan(assessed, [], rows, now).pick?.track).not.toBe('reading');
  const rounds = [
    lesson('improv', 6),
    lesson('ear', 5),
    lesson('reading', 4),
    lesson('theory', 3),
    ...rows,
  ];
  expect(coachedPlan(assessed, [], rounds, now).pick?.track).toBe('improv');
});

it('rotates warm-ups without setup, respects preferences, returns gently and does not crowd three minutes', () => {
  const start = coachedPlan(settings, [], [], now);
  expect(start.study).toBeDefined();
  expect(start.adaptation?.evidence).toHaveLength(9);
  expect(start.tune?.id).toBe('up-the-stairs');
  const path = visit(2, [
    {
      key: 'middle-c/0',
      mode: 'independent',
      result: 'pass',
      ms: 1000,
      ts: now - 2 * day,
    },
  ]);
  // In the first stages the path takes two warm-ups before another course.
  expect(coachedPlan(settings, [], [path], now).study).toBeDefined();
  const next = visit(1.5, [
    { ...path.studies![0]!, key: 'middle-c/1', ts: now - 1.5 * day },
  ]);
  const both = [path, next];
  const tech = coachedPlan(settings, [], both, now);
  expect(tech.technique).toBeDefined();
  expect(tech.study).toBeUndefined();
  const turn = visit(1);
  turn.daily!.coach!.technique = { id: tech.technique!.id, title: '', rest: false };
  const review = coachedPlan(settings, [], [...both, turn], now);
  expect(review.study?.lesson.title).toBe(start.study?.lesson.title);
  const checked = visit(0.5, [{ ...path.studies![0]!, ts: now - day / 2 }]);
  const again = visit(0.4, [{ ...path.studies![0]!, ts: now - 0.4 * day }]);
  const music = coachedPlan(settings, [], [...both, turn, checked, again], now);
  expect(music.musicality).toBeDefined();
  expect(music.technique).toBeUndefined();
  expect(
    coachedPlan({ ...settings, technique: { daily: false } }, [], both, now).technique
  ).toBeUndefined();
  expect(
    coachedPlan({ ...settings, technique: { daily: true } }, [], [visit(20)], now)
  ).toMatchObject({ gentle: true, adaptation: { pace: 58, apply: false } });
  expect(coachedPlan(settings, [], [path], now, 3).adaptation).toBeUndefined();
  const goal: Settings = { ...settings, songGoal: 'mutopia-914' };
  const first = coachedPlan(goal, [], [], now);
  expect(first.recall?.songId).toBe(goal.songGoal);
  expect(first.place).toMatchObject({ song: goal.songGoal, full: false });
  expect(coachedPlan(goal, [], [visit()], now).technique).toBeDefined();
});

it('uses calibrated recall bands and clears a weakness after three quick correct answers', () => {
  function rep(i: number, latencyMs: number): RepRow {
    return {
      id: String(i),
      ts: now - 100 + i,
      sessionId: 'a',
      itemId: 'a',
      drillId: 'a',
      nodeIds: ['kt-triads-root', 'kt-inv-maj-triads'],
      rating: 'hard',
      correct: true,
      latencyMs,
      timingStats: null,
    };
  }
  const rows = [rep(1, 3000), rep(2, 3100), rep(3, 3400)];
  expect(drillNeed(settings, rows, now)).toMatchObject({ focus: 'chords' });
  expect(
    drillNeed(
      { ...settings, latencyBandsMs: { automaticMs: 1200, knownMs: 4000 } },
      rows,
      now
    )
  ).toBeUndefined();
  expect(coachedPlan(settings, rows, [], now).adaptation?.focusReason).toContain('slow');
  expect(
    drillNeed(settings, [...rows, rep(4, 300), rep(5, 900), rep(6, 750)], now)
  ).toBeUndefined();
  expect(
    drillNeed(
      settings,
      rows.map((r) => ({ ...r, correct: false })),
      now
    )
  ).toMatchObject({ focus: 'chords', ease: true });
});

it('requires three independent clean phrases for the faster starting tempo', () => {
  const rows = [visit(3), visit(2), visit(1)];
  for (const r of rows)
    r.daily!.performance = {
      skill: 'keys',
      alternate: false,
      first: null,
      latest: { notes: [], assisted: false, corrections: 0, spanMs: 3800 },
    };
  expect(phraseSpeed('keys', rows, false)).toBe(78);
  rows[2]!.daily!.performance!.latest!.assisted = true;
  expect(phraseSpeed('keys', rows, false)).toBe(72);
  expect(phraseSpeed('ear', rows, false)).toBe(72);
});

function recorded(ago: number, fault = true, source: Performance['source'] = 'midi') {
  const r = visit(ago);
  const selection = {
    song: 'fur-elise',
    from: 1,
    to: 8,
    full: true,
    compact: true,
    part: 'right',
  } as const;
  const perf: Performance = {
    id: r.id,
    selection,
    source,
    ts: r.startTs + 100,
    bpm: 64,
    timed: true,
    take: { assisted: false, corrections: 0, spanMs: 2000, notes: [] },
    trace: {
      changes: 8,
      bars: [4],
      faults: fault ? [{ bar: 4, step: 2, kind: 'late', expected: [64] }] : [],
    },
  };
  r.song = { id: selection.song, bpm: 64, completed: [], recordings: [perf] };
  return r;
}
it('prioritises recurring MIDI errors in the same conditions and retires them after a clean take', () => {
  const history = [recorded(3), recorded(2), recorded(1, false, 'screen')];
  history.push(tuneDay(0.8));
  const p = coachedPlan(assessed, [], history, now);
  expect(p.place).toMatchObject({ song: 'fur-elise', bar: 4, full: true, side: 'right' });
  expect(p.focus).toBe('rhythm');
  expect(p.adaptation?.why).toContain('multiple takes');
  expect(p.adaptation?.apply).toBe(true);
  const target = (s: Settings) =>
    repertoireTarget(s, history, now, 1, 'keys', 'ear', false);
  expect(target({ ...settings, songGoal: 'two-lights' }).place.song).toBe('two-lights');
  history.push(recorded(0.5, false));
  expect(target(settings).repair).toBe(false);
  const feedback: Settings = {
    ...settings,
    portfolio: {
      notes: [
        {
          entry: '2',
          id: 'note',
          text: 'Breathe',
          source: 'teacher',
          bar: 6,
          next: true,
          ts: now,
        },
      ],
    },
  };
  expect(target(feedback).place.bar).toBe(6);
  feedback.portfolio!.notes![0]!.done = true;
  expect(target(feedback).repair).toBe(false);
});

it('revisits an assisted bar before suggesting a fresh one for the same hand and skill', () => {
  const s: Settings = { ...settings, songGoal: 'two-lights' };
  const point = {
    song: 'two-lights',
    bar: 1,
    side: 'right',
    compact: true,
    full: false,
  } as const;
  const target = () => repertoireTarget(s, [], now, 1, 'keys', 'reading', false);
  s.barPractice = remember(undefined, point, 'reading', {
    ts: now - day,
    misses: 1,
    listens: 2,
    helped: true,
  });
  expect(target()).toMatchObject({ place: point, apply: true });
  s.barPractice = remember(s.barPractice, point, 'reading', {
    ts: now,
    misses: 0,
    listens: 0,
    helped: false,
  });
  expect(target().place).toMatchObject({ ...point, bar: 2 });
});

it('covers all nine stages with searchable, addressable repertoire and a separate short study', () => {
  const { entries } = collection(undefined, [], [], now);
  expect(new Set(songIds).size).toBe(260);
  expect(Object.keys(courses)).toHaveLength(243);
  for (let stage = 1; stage <= 9; stage++) {
    expect(stageOf(atStage(stage, 'ear', []))).toBe(stage);
    expect(
      browse(entries, { stage: String(stage) }, stage).every(
        (e) => stageOf(e.id) === stage
      )
    ).toBe(true);
  }
  const studies = browse(entries, { q: 'chopin etude' }, 1);
  expect(studies).toHaveLength(7);
  expect(browse(entries, { q: 'fur elise' }, 1)[0]?.id).toBe('fur-elise');
  expect(
    piece('mutopia-914')
      .bars[0]!.right.slice(0, 3)
      .map(([p]) => p)
  ).toEqual([60, 64, 67]);
});

it('offers a saved stage match after a full run, while keeping an explicit goal pinned', () => {
  const r = visit();
  r.song = {
    id: 'fur-elise',
    bpm: 90,
    completed: [],
    course: { last: 'run', completed: ['run'], compact: true },
  };
  const favourites: Settings = {
    ...settings,
    savedSongs: ['window-rain', 'mutopia-914'],
  };
  const plan = coachedPlan(favourites, [], [r], now);
  expect(plan.place?.song).toBe('window-rain');
  expect(
    plan.adaptation?.evidence.find((e) => e.name === 'Repertoire')?.reason
  ).toContain('saved');
  expect(
    coachedPlan({ ...favourites, songGoal: 'fur-elise' }, [], [r], now).place?.song
  ).toBe('fur-elise');
});

it('uses personal piano feedback for a musicality warm-up without calling it a listening pass', () => {
  const initial = coachedPlan(
    { ...settings, musicality: { daily: true } },
    [],
    [],
    now
  ).musicality!;
  const mine: Settings = {
    ...settings,
    musicality: {
      reviews: [
        {
          id: initial.id,
          ts: now - day,
          source: 'self',
          text: 'Softer ending',
          clear: false,
        },
      ],
    },
  };
  const review = coachedPlan(mine, [], [visit()], now);
  expect(review.musicality?.id).toBe(initial.id);
  expect(review.adaptation?.warm).toContain('marked');
  expect(review.adaptation?.evidence.find((e) => e.name === 'Musicality')?.label).toBe(
    'Revisit'
  );
  expect(
    coachedPlan(
      { ...mine, musicality: { ...mine.musicality, daily: false } },
      [],
      [visit()],
      now
    ).musicality
  ).toBeUndefined();
});

it('indexes every real bar by hand so the coach can suggest a manageable line before loading notes', () => {
  for (const id of songIds) {
    if (!isEdition(id)) continue;
    const rows = rowsFor(id);
    const lengths = rows.map((row) => {
      const attacks = [new Set<number>(), new Set<number>()] as const;
      for (let i = 0; i < row.length; i += 3)
        attacks[row[i + 2]! > 0 ? 0 : 1].add(row[i]!);
      return attacks.map((group) => Math.min(63, group.size));
    });
    expect(rows.map((_, i) => voiceLengths(id, i + 1))).toEqual(lengths);
  }
});

it('points back to the required piece once the current stage studies are clear', () => {
  const path = journey(settings, [], now);
  const cleared = visit(1, [
    ...path.active.targets.map(({ lesson, index }): StudyAttempt => ({
      key: studyKey(lesson, index),
      result: 'pass',
      mode: 'independent',
      ms: 1200,
      ts: now - day,
    })),
    ...path.active.tunes.map(({ tune }): StudyAttempt => ({
      key: 'tune/' + tune.id,
      result: 'pass',
      mode: 'timed',
      bpm: tune.bpm,
      ms: 1200,
      ts: now - day,
      tune: { id: tune.id, part: wholePart(tune), accuracy: 1, pulse: 1 },
    })),
  ]);
  const next = coachedPlan(settings, [], [cleared], now);
  expect(next.place?.song).toBe('first-snow');
  expect(next.adaptation?.evidence.find((e) => e.name === 'Piano path')?.title).toBe(
    'First Snow'
  );
  expect(
    coachedPlan({ ...settings, songGoal: 'fur-elise' }, [], [cleared], now).place?.song
  ).toBe('fur-elise');
  for (const [i, stage] of syllabus.entries())
    for (const song of stage.pieces) expect(stageOf(song)).toBe(i + 1);
});
