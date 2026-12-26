import { it, expect, vi } from 'vitest';
import { remember, type Point } from '../song/skills/progress.ts';
import { store } from '../store/store.ts';
import { stores } from '../store/db.ts';
import type { RepRow } from '../store/types.ts';
import { counts } from '../store/weeks.ts';
import { keepRecording } from '../portfolio/save.ts';
import { archive, firstBar } from '../portfolio/model.ts';
import { performanceOf } from '../portfolio/capture.ts';
import { courseProgress } from '../song/course/plan.ts';
import { piecePlan, stageAttempt, stageProgress } from './stagePiece.ts';
import { journey, isPathAttempt, type StudyAttempt } from './progress.ts';
import { lessons as techniqueLessons } from '../technique/course.ts';
import { saveAttempt, techniquePlan } from '../technique/plan.ts';
import {
  midiAttempt,
  musicalityPlan,
  type Version,
  type MusicalityState,
} from '../musicality/plan.ts';
import { decodeMessage } from '../midi.ts';
import { taughtPiece } from '../lesson/pieces/index.ts';
import type { Backup, SavedPiece } from '../store/types.ts';

// Back the real store with isolated in-memory tables. No user history or
// browser APIs are touched by backup and replay tests.
vi.mock('../store/db.ts', () => {
  const table = () => {
    const data = new Map<string, unknown>();
    return {
      getItem: async (key: string) => data.get(key) ?? null,
      setItem: async (key: string, value: unknown) =>
        data.set(key, structuredClone(value)),
      removeItem: async (key: string) => data.delete(key),
      keys: async () => Array.from(data.keys()),
      clear: async () => data.clear(),
      values: () => Array.from(data.values()),
    };
  };
  return {
    stores: {
      rawMidi: table(),
      pieces: table(),
      sessionLog: table(),
      settings: table(),
      repLog: table(),
      itemState: table(),
      meta: table(),
    },
    readAll: async (store: ReturnType<typeof table>) => store.values(),
    openSchema: async () => ({ firstRun: false }),
    requestPersistence: async () => ({ persisted: false }),
  };
});

it('opens older drill answers in order without bringing in other visits or changing the scheduler', async () => {
  const rep: RepRow = {
    id: 'old#00000',
    sessionId: 'old',
    ts: 100,
    itemId: 'original',
    drillId: 'note',
    nodeIds: [],
    rating: 'good',
    correct: true,
    latencyMs: 1250,
    timingStats: null,
  };
  const rows = [
    { ...rep, id: 'old#00001', ts: 150 },
    { ...rep, id: 'older#00000', sessionId: 'older' },
    rep,
  ];
  const before = store.recentReps;
  try {
    for (const r of rows) await stores.repLog.setItem(r.id, r);
    expect((await store.sessionReps('old')).map((r) => r.ts)).toEqual([100, 150]);
    expect(await store.sessionReps('missing')).toEqual([]);
    expect(store.recentReps).toBe(before);
  } finally {
    for (const r of rows) await stores.repLog.removeItem(r.id);
  }
});

it('keeps MIDI attempts together, restores placement and notes, and never double counts a daily session', async () => {
  await store.load();
  const ts = Date.now() - 100000;
  const attempt: StudyAttempt = {
    key: 'middle-c/0',
    mode: 'guided',
    ts,
    ms: 4000,
    result: 'practice',
  };
  const raw = [
    decodeMessage([144, 60, 100], 6500, { portId: 'test', seq: 1, now: () => 6500 })!,
  ];
  const visit = await store.saveStudy(attempt, raw, 6000);
  await store.saveStudy(
    { ...attempt, ts: ts + 8000, mode: 'independent', result: 'pass' },
    raw,
    6000,
    visit
  );
  expect(store.sessions).toHaveLength(1);
  expect(store.sessions[0]!.durationMin).toBeCloseTo(8 / 60);
  expect(store.sessions[0]!.studies).toHaveLength(2);
  const row = await store.startSession({
    mode: 'scheduled',
    nodeIds: [],
    budgetMin: 10,
    now: ts + 20000,
  });
  expect(counts(row)).toBe(false);
  await store.saveStudy(
    {
      ...attempt,
      key: 'middle-c/1',
      ts: ts + 23000,
      mode: 'independent',
      result: 'pass',
    },
    raw,
    6000,
    undefined,
    true
  );
  expect(counts(store.current!)).toBe(true);
  await store.endSession(ts + 80000, {
    focus: 'Notes',
    phrases: 1,
    activeMs: 60000,
    takeaway: '',
    next: '',
  });
  expect(store.sessions).toHaveLength(2);
  expect(store.sessions.at(-1)!.durationMin).toBe(1);
  expect(store.itemState.size).toBe(0);
  await store.writeSettings({
    path: {
      start: 'hands',
      reflections: { 'control/0': { text: 'Hold the ending.', ts, source: 'listener' } },
    },
  });
  const exported = await store.exportBackup();
  expect(exported.rawMidi.map((r) => r.events.length)).toEqual([2, 1]);
  expect(exported.rawMidi[0]!.boundaries.map((b) => [b.from, b.to])).toEqual([
    [0, 1],
    [1, 2],
  ]);
  await store.importBackup(exported);
  expect(store.status).toBe('ready');
  const plan = journey(store.settings, store.sessions, Date.now());
  expect(plan.active.stage.id).toBe('hands');
  expect(plan.stages[0]!.cleared).toBe(2);
  expect(plan.stages[6]!.projects[0]!.note?.text).toBe('Hold the ending.');
  expect(store.recentReps).toHaveLength(0);
});

it('backs up first reads with their MIDI boundaries outside curriculum credit', async () => {
  await store.load();
  const ts = Date.now();
  const attempt: StudyAttempt = {
    key: 'reading/middle',
    mode: 'independent',
    result: 'pass',
    ms: 3500,
    ts,
    reading: { id: 'middle', seed: 14, phrase: 'C4/4 D4/4', accuracy: 1 },
  };
  const event = decodeMessage([144, 60, 100], 6000, {
    portId: 'test',
    seq: 1,
    now: () => 6000,
  })!;
  const id = await store.saveStudy(attempt, [event], 6000);
  const saved = await store.exportBackup();
  expect(saved.rawMidi.find((r) => r.sessionId === id)?.boundaries[0]).toMatchObject({
    drillId: 'sight-reading',
    itemId: attempt.key,
  });
  await store.importBackup(saved);
  expect(store.sessions.find((row) => row.id === id)?.studies).toEqual([attempt]);
  expect(journey(store.settings, store.sessions, ts).completed.has(attempt.key)).toBe(
    false
  );
});

it('restores ear training evidence and MIDI independently of Path credit', async () => {
  await store.load();
  const ts = Date.now();
  const attempt: StudyAttempt = {
    key: 'ear/direction',
    mode: 'independent',
    result: 'pass',
    ms: 900,
    ts,
    ear: {
      id: 'direction',
      seed: 54,
      fingerprint: 'first-echo',
      accuracy: 1,
      listens: 1,
      reactionMs: 900,
    },
  };
  const event = decodeMessage([144, 62, 100], 6900, {
    portId: 'test',
    seq: 1,
    now: () => 6900,
  })!;
  const id = await store.saveStudy(attempt, [event], 6000);
  const saved = await store.exportBackup();
  expect(saved.rawMidi.find((r) => r.sessionId === id)?.boundaries[0]).toMatchObject({
    drillId: 'ear-training',
    itemId: attempt.key,
  });
  await store.importBackup(saved);
  expect(store.sessions.find((row) => row.id === id)?.studies).toEqual([attempt]);
  expect(journey(store.settings, store.sessions, ts).completed.has(attempt.key)).toBe(
    false
  );
});

it('restores theory work, a writing draft and performance evidence with independent credit', async () => {
  const { keep, updateTheory } = await import('../theory/check.ts');
  const { theoryPlan } = await import('../theory/course.ts');
  const { opening } = await import('../theory/studio.ts');
  await store.load();
  const before = store.sessions.length;
  const ts = Date.now();
  const work = {
    source: 'screen' as const,
    helped: false,
    mistakes: 0,
    events: [],
    started: 1000,
    ms: 700,
  };
  const answer = {
    id: 'middle' as const,
    variant: 0,
    source: work.source,
    ts,
    helped: false,
    mistakes: 0,
    prediction: 'first' as const,
  };
  await updateTheory({
    draft: opening,
    pending: {
      id: 'middle',
      variant: 0,
      ts: ts - 1,
      phase: 'apply',
      prediction: 'first',
    },
  });
  await keep(answer, work);
  expect(store.sessions).toHaveLength(before);
  const events = [
    decodeMessage([144, 60, 100], 1000, { portId: 'test', seq: 1, now: () => 1000 })!,
  ];
  const id = await keep(
    { ...answer, id: 'letters', source: 'midi', ts: ts + 900 },
    { ...work, source: 'midi', events }
  );
  const saved = await store.exportBackup();
  expect(saved.rawMidi.find((r) => r.sessionId === id)?.boundaries[0]).toMatchObject({
    drillId: 'music-theory',
    itemId: 'theory/letters',
  });
  await store.importBackup(saved);
  expect(store.settings.theory?.draft).toEqual(opening);
  const plan = theoryPlan(store.settings.theory, store.sessions, ts + 900);
  expect(plan.completed).toBe(2);
  expect(plan.next.index).toBe(2);
  expect(
    journey(store.settings, store.sessions, ts + 900).completed.has('theory/letters')
  ).toBe(false);
});

it('backs up a screen idea and a MIDI improvisation without awarding piano path credit', async () => {
  const { saveTake, keepTake } = await import('../improv/save.ts');
  const { setupFor, score } = await import('../improv/score.ts');
  const { lessons } = await import('../improv/lessons.ts');
  const { improvPlan } = await import('../improv/path.ts');
  await store.load();
  const before = store.sessions.length;
  const setup = setupFor(lessons[0]!);
  const ts = Date.now();
  const notes = score(setup).example;
  const take = { source: 'screen' as const, setup, notes, ts };
  const raw = { events: [], notes, started: 1000 };
  await expect(saveTake({ ...take, notes: [] }, raw)).rejects.toThrow();
  await saveTake(take, raw);
  await keepTake(ts);
  expect(store.sessions).toHaveLength(before);
  const real = { ...take, ts: ts + 1000, source: 'midi' as const };
  await expect(saveTake(real, raw)).rejects.toThrow();
  const events = [
    decodeMessage([144, 60, 100], 1000, { portId: 'test', seq: 1, now: () => 1000 })!,
  ];
  const id = await saveTake(real, { ...raw, events });
  const saved = await store.exportBackup();
  expect(saved.rawMidi.find((r) => r.sessionId === id)?.boundaries[0]).toMatchObject({
    drillId: 'improvisation',
    itemId: 'improv/spark',
  });
  await store.importBackup(saved);
  const plan = improvPlan(store.settings.improv, store.sessions, ts + 1000);
  expect(plan.completed).toBe(1);
  expect(plan.takes).toEqual([real, take]);
  expect(
    journey(store.settings, store.sessions, ts + 1000).latest.has('improv/spark')
  ).toBe(false);
});

it('queues a daily course result with its MIDI, even when finishing immediately, and restores one visit', async () => {
  const { practice } = await import('../drills/practice.ts');
  const { coachedPlan } = await import('../daily/coach.ts');
  await store.load();
  const before = store.sessions.length;
  await practice.startScheduled(10, true);
  const id = store.current!.id;
  const ts = Date.now();
  const lesson = coachedPlan(store.settings, [], [], ts, 10, 'reading').pick!;
  const attempt: StudyAttempt = {
    key: 'reading/' + lesson.id,
    ts,
    ms: 3500,
    mode: 'independent',
    result: 'pass',
    reading: { id: 'middle', seed: 71, phrase: 'C4/4 D4/4', accuracy: 1 },
  };
  const event = decodeMessage([144, 60, 100], 6000, {
    portId: 'test',
    seq: 1,
    now: () => 6000,
  })!;
  const daily = {
    focus: 'Finding notes',
    phrases: 2,
    activeMs: 120000,
    takeaway: '',
    next: '',
    coach: { lesson, attempts: 1, outcome: 'pass' as const, insight: 'first' as const },
  };
  const closing = vi.spyOn(store, 'endSession');
  const pending = practice.saveLesson(attempt, [event], 5900);
  practice.saveDaily(daily);
  practice.end('ended', daily);
  expect(await pending).toBe(id);
  await vi.waitFor(() => expect(closing).toHaveBeenCalledTimes(1));
  await closing.mock.results[0]!.value;
  closing.mockRestore();
  const backup = await store.exportBackup();
  expect(backup.rawMidi.find((r) => r.sessionId === id)?.boundaries).toMatchObject([
    { drillId: 'sight-reading', from: 0, to: 1 },
  ]);
  await store.importBackup(backup);
  expect(store.sessions).toHaveLength(before + 1);
  const row = store.sessions.find((r) => r.id === id)!;
  expect(row).toMatchObject({
    daily,
    studies: [attempt],
    durationMin: 2,
    mode: 'scheduled',
    reps: 0,
  });
  expect(counts(row)).toBe(true);
  expect(journey(store.settings, store.sessions, ts).completed.has(attempt.key)).toBe(
    false
  );
});

it('restores bar practice and reply timing from a backup without manufacturing a lesson or a new visit', async () => {
  await store.load();
  const before = store.sessions.length;
  const point: Point = {
    song: 'fur-elise',
    bar: 101,
    side: 'right',
    full: true,
    compact: true,
  };
  const take = [
    { pitch: 81, at: 0, duration: 0.2 },
    { pitch: 84, at: 0.4, duration: 0.3 },
  ];
  const barPractice = remember(undefined, point, 'improv', {
    ts: Date.now(),
    misses: 0,
    listens: 0,
    helped: false,
    take,
  });
  await store.writeSettings({ barPractice, savedSongs: ['two-lights', 'mutopia-914'] });
  const backup = await store.exportBackup();
  await store.writeSettings({ barPractice: {}, savedSongs: [] });
  await store.importBackup(backup);
  expect(store.sessions).toHaveLength(before);
  expect(store.settings.barPractice).toEqual(barPractice);
  expect(store.settings.savedSongs).toEqual(['two-lights', 'mutopia-914']);
});

it('round-trips screen, MIDI and imperfect course takes without granting mastery', async () => {
  await store.load();
  const before = store.sessions.length;
  const ts = Date.now() - 50000;
  const take = {
    notes: [{ pitch: 76, at: 0, duration: 0.3 }],
    assisted: true,
    corrections: 0,
    spanMs: 0,
  };
  const selection = firstBar('fur-elise');
  const trace = { bars: [1], changes: 1, faults: [] };
  const screen = performanceOf(selection, take, trace, 60, 'screen', ts);
  await keepRecording({ performance: screen, started: 0, events: [] });
  expect(store.sessions).toHaveLength(before);
  const midi = performanceOf(selection, take, trace, 60, 'midi', ts + 1000);
  await expect(
    keepRecording({ performance: midi, started: 1000, events: [] })
  ).rejects.toThrow('No MIDI');
  const events = [1000, 1300].map((at, seq) =>
    decodeMessage([seq ? 128 : 144, 76, 100], at, { portId: 'test', seq, now: () => at })!
  );
  await keepRecording({ performance: midi, started: 1000, events });
  expect(store.sessions).toHaveLength(before + 1);
  const course = performanceOf(
    selection,
    { ...take, corrections: 1 },
    {
      ...trace,
      onTime: 0,
      faults: [{ bar: 1, step: 1, expected: [76], kind: 'late', ms: 160 }],
    },
    60,
    'midi',
    ts + 3000
  );
  const courseId = await store.saveSong(
    {
      id: selection.song,
      bpm: 60,
      completed: [],
      course: { last: '', completed: [], compact: true },
      recordings: [course],
    },
    ts + 2000,
    1000
  );
  await store.writeSettings({
    portfolio: {
      ...store.settings.portfolio,
      stars: [midi.id],
      notes: [
        {
          id: 'focus',
          ts,
          bar: 1,
          entry: midi.id,
          source: 'listener',
          next: true,
          text: 'Let it ring.',
        },
      ],
    },
  });
  const backup = await store.exportBackup();
  expect(
    backup.rawMidi.some((r) =>
      r.boundaries.some((b) => b.drillId === 'portfolio' && b.to - b.from === 2)
    )
  ).toBe(true);
  await store.importBackup(backup);
  expect(store.sessions).toHaveLength(before + 2);
  const study = store.sessions.find((r) =>
    r.studies?.some((s) => s.performance?.id === midi.id)
  )!;
  expect(counts(study)).toBe(true);
  expect(isPathAttempt(study.studies![0]!)).toBe(false);
  const courseRow = store.sessions.find((r) => r.id === courseId)!;
  expect(counts(courseRow)).toBe(true);
  expect(courseProgress([courseRow], 'fur-elise').completed.size).toBe(0);
  expect(
    archive(store.settings, [study, courseRow])
      .filter((e) => e.kind === 'piece')
      .map((e) => e.id)
  ).toEqual([course.id, midi.id, screen.id]);
  expect(store.settings.portfolio?.notes?.[0]?.text).toBe('Let it ring.');
  expect(store.settings.portfolio?.stars).toEqual([midi.id]);
});

it('keeps two technique takes in one visit and restores a movement note, MIDI and independent progress from backup', async () => {
  await store.load();
  const before = store.sessions.length;
  const ts = Date.now() - 20000;
  const l = techniqueLessons[0]!;
  const take = {
    notes: [0, 1, 2].map((at) => ({ pitch: 60, at, duration: 0.4 })),
    spanMs: 2400,
    assisted: false,
    corrections: 0,
  };
  const events = take.notes
    .flatMap((n) => [n.at, n.at + n.duration])
    .map((t, seq) =>
      decodeMessage([seq % 2 ? 128 : 144, 60, 100], t * 1000, {
        portId: 'test',
        seq,
        now: () => t * 1000,
      })!
    );
  const data = { lesson: l.id, take, ease: 'easy' as const, message: 'Three taps.' };
  const a = saveAttempt(
    l,
    { ...data, take: { ...take, assisted: true } },
    'practice',
    'guided',
    undefined,
    60,
    2400,
    ts
  );
  const b = saveAttempt(l, data, 'pass', 'independent', undefined, 60, 2400, ts + 3500);
  const id = await store.saveStudy(a, events, 0);
  await store.saveStudy(b, events, 0, id);
  const technique = {
    movement: [
      {
        id: 'follow',
        ts,
        source: 'teacher' as const,
        clear: true,
        before: 'At ease' as const,
        after: 'easy' as const,
        note: 'Move with the hand.',
      },
    ],
    restAt: ts - 86400000,
    reflections: {
      [l.id]: { source: 'teacher' as const, text: 'Let go between taps.', ts },
    },
    daily: true,
  };
  await store.writeSettings({ technique });
  const backup = await store.exportBackup();
  expect(backup.rawMidi.find((r) => r.sessionId === id)?.boundaries).toMatchObject([
    { drillId: 'technique', from: 0, to: 6 },
    { drillId: 'technique', from: 6, to: 12 },
  ]);
  await store.importBackup(backup);
  expect(store.sessions).toHaveLength(before + 1);
  const row = store.sessions.find((r) => r.id === id)!;
  expect(row.studies).toEqual([a, b]);
  expect(counts(row)).toBe(true);
  expect(isPathAttempt(row.studies![1]!)).toBe(false);
  expect(store.settings.technique).toEqual(technique);
  expect(techniquePlan([row], ts + 4000).completed).toBe(1);
  expect(
    archive(store.settings, [row])
      .filter((e) => e.kind === 'technique')
      .map((e) => e.id)
  ).toEqual(['tech-' + b.ts, 'tech-' + a.ts]);
});

it('restores raw musicality events, listening choices and piano notes separately', async () => {
  const ts = Date.now() - 10000;
  const v: Version = {
    id: 'echo',
    source: 'midi',
    ts,
    targets: [0, 1],
    shape: [3, 0],
    heard: true,
    firstTry: true,
    help: false,
    take: {
      notes: [0, 1].map((at) => ({ pitch: 60, at, duration: 0.32 })),
      spanMs: 1000,
      corrections: 0,
      assisted: true,
    },
  };
  const raw = [0, 320, 1000, 1320].map((n, seq) =>
    decodeMessage([seq % 2 ? 128 : 144, 60, 100], n, {
      portId: 'test',
      seq,
      now: () => n,
    })!
  );
  const id = await store.saveStudy(midiAttempt(v, 1320), raw, 0);
  const musicality: MusicalityState = {
    daily: true,
    artistry: {
      drafts: {
        question: {
          ts,
          intention: 'Find A',
          shape: { peak: 2, line: 1, touch: 1, time: 0, ring: 0 },
        },
      },
      reviews: [
        {
          id: 'question',
          ts,
          clear: false,
          note: 'Wait for the bass.',
          source: 'listener',
          intention: 'Find A',
          shape: { peak: 2, line: 1, touch: 1, time: 0, ring: 0 },
        },
      ],
    },
    sketches: [{ ...v, ts: ts - 1000, source: 'screen' }],
    mixes: { 'fur-elise.1.2': { Dynamics: 1, Phrasing: 0, Voicing: 2, Pedalling: 1 } },
    reviews: [
      { id: v.id, ts, source: 'teacher', text: 'Keep the reply light', clear: true },
    ],
  };
  await store.writeSettings({ musicality });
  const backup = await store.exportBackup();
  expect(backup.rawMidi.find((r) => r.sessionId === id)?.boundaries).toMatchObject([
    { drillId: 'musicality', from: 0, to: 4 },
  ]);
  await store.importBackup(backup);
  expect(store.settings.musicality).toEqual(musicality);
  const row = store.sessions.find((r) => r.id === id)!;
  expect(
    archive(store.settings, [row])
      .filter((e) => e.kind === 'musicality')
      .map((e) => e.source)
  ).toEqual(['midi', 'screen']);
  expect(musicalityPlan(store.settings, [row], ts)).toMatchObject({
    completed: 1,
    piano: 1,
  });
  expect(row.studies?.[0]?.musicality?.take.notes[0]?.gain).toBeUndefined();
});

it('restores rehearsal turns and recital evidence without unlocking a path lesson', async () => {
  await store.load();
  const ts = Date.now();
  const selection = firstBar('fur-elise');
  const events = [
    [144, 76, 100],
    [176, 64, 127],
    [128, 76, 64],
    [176, 64, 0],
  ].map((raw, i) =>
    decodeMessage(raw, 100 + i * 120, { portId: 'test', seq: i, now: () => 100 })!
  );
  const attempt: StudyAttempt = {
    key: 'rehearsal/memory/intro',
    mode: 'independent',
    ms: 360,
    ts,
    result: 'pass',
    rehearsal: {
      selection,
      kind: 'memory',
      start: 0,
      target: 0,
      length: 8,
      bar: 1,
      assisted: false,
      clean: true,
      tempo: 60,
      timed: false,
    },
  };
  const id = await store.saveStudy(attempt, events, 100);
  const p = performanceOf(
    selection,
    {
      notes: [{ pitch: 76, at: 0, duration: 0.24 }],
      spanMs: 0,
      assisted: false,
      corrections: 0,
    },
    { bars: [], changes: 8, faults: [] },
    60,
    'midi',
    ts + 1000
  );
  p.recital = 'private';
  p.pedal = [
    { at: 0.12, down: true },
    { at: 0.36, down: false },
  ];
  await keepRecording({ performance: p, events, started: 100 });
  const backup = await store.exportBackup();
  expect(backup.rawMidi.find((r) => r.sessionId === id)?.boundaries[0]).toMatchObject({
    drillId: 'piece-memory',
    from: 0,
    to: 4,
  });
  await store.importBackup(backup);
  const restored = store.sessions.find((r) => r.id === id)!.studies![0]!;
  expect(isPathAttempt(restored)).toBe(false);
  expect(restored.rehearsal).toEqual(attempt.rehearsal);
  expect(
    archive(store.settings, store.sessions).find((t) => t.id === p.id)
  ).toMatchObject({ recital: 'private', pedal: p.pedal });
});

it('backs up added songs, and an older backup leaves them alone', async () => {
  const song: SavedPiece = {
    id: 'own-1',
    title: 'My song',
    composer: '',
    bars: 8,
    addedAt: 1,
    practise: true,
    lesson: { ...taughtPiece('fur-elise')!, id: 'own-1', auto: true },
  };
  await store.savePiece(song);
  const backup = JSON.parse(JSON.stringify(await store.exportBackup())) as Backup;
  await store.removePiece('own-1');
  expect(store.pieces).toEqual([]);
  await store.importBackup(backup);
  expect(store.pieces[0]).toMatchObject({ id: 'own-1', title: 'My song' });
  // Backups made before songs could be added don’t mention them.
  delete backup.pieces;
  await store.importBackup(backup);
  expect(store.pieces).toHaveLength(1);
});

it('round trips diploma readings and human reviews independently of the library lesson', async () => {
  await store.load();
  const ts = Date.now() - 5000;
  const id = 'mutopia-988';
  const visit = await store.saveStudy(
    {
      ts,
      mode: 'timed',
      result: 'pass',
      ms: 12000,
      key: 'diploma/' + id + '/d1',
      piece: {
        id,
        diploma: true,
        section: 'd1',
        step: 'beat',
        accuracy: 1,
        pulse: 1,
        good: true,
      },
    },
    [],
    0
  );
  const diploma = {
    active: true,
    intentions: { [id]: 'Let the bass answer' },
    reviews: [
      {
        id,
        ts,
        source: 'listener' as const,
        flow: true,
        ease: true,
        sound: false,
        bar: 3,
        note: 'I lost the lower line.',
      },
    ],
  };
  await store.writeSettings({ diploma });
  const backup = JSON.parse(JSON.stringify(await store.exportBackup())) as Backup;
  await store.writeSettings({ diploma: undefined });
  await store.importBackup(backup);
  expect(store.settings.diploma).toEqual(diploma);
  expect(store.sessions.find((s) => s.id === visit)?.studies?.[0]?.piece?.diploma).toBe(
    true
  );
});

it('keeps the same stage repair across a daily save, backup and restore', async () => {
  await store.load();
  const ts = Date.now() - 25000;
  const plan = piecePlan('minuet-in-g');
  const miss = stageAttempt(
    plan,
    plan.check,
    { accuracy: 0.6, pulse: 0.5, clear: false, cue: '', trouble: 10 },
    3,
    plan.target,
    8000,
    ts
  );
  await store.startSession({
    mode: 'scheduled',
    nodeIds: [],
    budgetMin: 10,
    now: ts - 10000,
  });
  await store.saveStudy(miss, [], 5000, undefined, true);
  expect(isPathAttempt(miss)).toBe(false);
  await store.endSession(ts + 1000, {
    focus: '',
    phrases: 1,
    activeMs: 8000,
    takeaway: '',
    next: '',
  });
  const backup = JSON.parse(JSON.stringify(await store.exportBackup())) as Backup;
  await store.importBackup(backup);
  expect(stageProgress(plan.id, store.sessions, Date.now())).toMatchObject({
    count: 0,
    next: { kind: 'repair', from: 3 },
    goal: plan.check,
  });
});

it('preserves lesson passes, timings, raw MIDI and annotations when changing piano and importing a backup', async () => {
  const {
    remember: mark,
    switchPiano,
    checkedPiano,
    sizeOf,
    transferPlan,
  } = await import('../keyboard/range.ts');
  const { pieceAttempts, pieceProgress } = await import('../lesson/progress.ts');
  await store.load();
  const piece = taughtPiece('fur-elise')!;
  const section = piece.sections[0]!;
  const ts = Date.now() - 6000;
  const bars = [89, 99, 101, 125];
  const calibration = {
    low: 36,
    high: 96,
    at: ts,
    shiftMs: 18,
    delayMs: null,
    spreadMs: 6,
  };
  await store.writeSettings(
    checkedPiano(store.settings, calibration, { name: 'Keyboard', id: 'small' })
  );
  const event = decodeMessage([144, 60, 100], 6500, {
    portId: 'small',
    seq: 1,
    now: () => 6500,
  })!;
  for (const offset of [0, 1000]) {
    await store.saveStudy(
      {
        key: 'piece/' + piece.id + '/' + section.id,
        mode: 'timed',
        bpm: piece.tempo,
        result: 'pass',
        ts: ts + offset,
        ms: 4500,
        piece: {
          id: piece.id,
          section: section.id,
          step: 'beat',
          accuracy: 1,
          pulse: 1,
          good: true,
        },
      },
      [event],
      6000
    );
  }
  const status = () =>
    pieceProgress(piece, pieceAttempts(store.sessions), Date.now()).sections[0]!.passed;
  expect(status()).toBe(true);
  const before = await store.exportBackup();
  await store.writeSettings(switchPiano(store.settings, 88));
  expect(status()).toBe(true);
  expect(store.settings.keyboard).toBeUndefined();
  expect(transferPlan(store.settings.transfer, piece.id, bars, Date.now()).next).toBe(89);
  const transfer = mark(undefined, piece.id, bars, 89, {
    printed: 'p.4',
    fingering: 'LH 5',
    range: { by: 'self', clear: true, ts },
  });
  await store.writeSettings({ transfer });
  const saved = JSON.parse(JSON.stringify(await store.exportBackup())) as Backup;
  await store.writeSettings({ ...switchPiano(store.settings, 61), transfer: undefined });
  await store.importBackup(saved);
  expect(sizeOf(store.settings)).toBe(61);
  expect(store.settings.keyboard).toEqual(calibration);
  expect(status()).toBe(true);
  expect(store.settings.transfer).toEqual(transfer);
  expect(transferPlan(store.settings.transfer, piece.id, bars, Date.now()).next).toBe(99);
  const after = await store.exportBackup();
  expect(after.sessionLog).toEqual(before.sessionLog);
  expect(after.rawMidi).toEqual(before.rawMidi);
});
