import { describe, expect, it, vi } from 'vitest';
import { DailyFlow } from '../daily/flow.ts';
import { freshRun } from '../first/profile.ts';
import { dailyPlan, introduction } from '../journey/plan.ts';
import { weekStory } from '../journey/insights.ts';
import { decodeMessage } from '../midi.ts';
import { stores } from '../store/db.ts';
import { store } from '../store/store.ts';
import type { SessionRow } from '../store/types.ts';
import { isSong, piece, seconds, songIds, type SongId } from './catalog.ts';
import { SongFlow } from './flow.ts';
import { collection, fitFor } from './library.ts';
import {
  chooseTask,
  masteryPlan,
  passage,
  passingTempo,
  type Attempt,
  type Goal,
} from './mastery.ts';
import { barOf, clip, finale, fingerFor, repertoire, score, songKeys } from './score.ts';

const day = (n: number) => new Date(2026, 11, n, 10).getTime();
function visit(
  id: SongId,
  ts: number,
  completed: number[] = [],
  work?: Attempt
): SessionRow {
  return {
    id: id + ts,
    startTs: ts,
    endTs: ts + 10000,
    mode: 'free',
    durationMin: 1,
    plannedBudgetMin: null,
    returnMode: 'normal',
    nodeIds: [],
    trackMinutes: {},
    reps: 0,
    correct: 0,
    rollingAccuracy: 0,
    song: { id, completed, bpm: work?.bpm ?? piece(id).tempo, work },
  };
}

function play(flow: SongFlow) {
  // Real note-offs in time order, including a left hand held over several
  // melody attacks. Play what the preview actually sounds like.
  const events = clip(flow.steps, flow.bpm)
    .flatMap(({ pitch, at, duration }) => [
      { pitch, down: true, ts: 5000 + at * 1000 },
      { pitch, down: false, ts: 5000 + (at + duration) * 1000 },
    ])
    .sort((a, b) => a.ts - b.ts);
  for (const [seq, { pitch, ts, down }] of events.entries()) {
    const event = decodeMessage([down ? 0x90 : 0x80, pitch, down ? 100 : 64], ts, {
      portId: 'test',
      seq,
      now: () => ts,
    })!;
    flow.key({ pitch, ts, down, event });
  }
  if (flow.clock?.kind === 'timed') flow.finishTimed();
}
function attempt(song: SongId, kind: Goal, phrase = 0, bpm = piece(song).tempo) {
  const flow = new SongFlow(finale, bpm, false);
  flow.train({ song, kind, phrase, bpm });
  if (flow.ready) flow.start(5000);
  play(flow);
  expect(flow.result).toBe('performance');
  return flow.attempt!;
}

describe.each(songIds)('%s', (id) => {
  const song = piece(id);
  it('keeps every hand, rhythm, bass change and preview key consistent with the whole piece', () => {
    const full = score(finale, id);
    expect(song.bars).toHaveLength(8);
    expect(song.titles).toHaveLength(4);
    expect(full.reduce((n, s) => n + s.duration, 0)).toBe(8 * song.meter);
    expect(seconds(id)).toBe(Math.round((480 * song.meter) / song.tempo));
    for (const step of full) {
      expect(step.song).toBe(id);
      expect(step.right).toBeGreaterThanOrEqual(60);
      if (step.left) expect(step.left).toBeLessThan(60);
      for (const pitch of step.keys) {
        expect(songKeys(id)[pitch]).toBeTruthy();
        expect(fingerFor(step, pitch)).toBeTruthy();
        const [low, high] = song.range ?? [48, 67];
        expect(pitch).toBeGreaterThanOrEqual(low);
        expect(pitch).toBeLessThanOrEqual(high);
      }
    }
    for (let i = 0; i < 4; i++) {
      const right = score(3 * i, id),
        left = score(3 * i + 1, id),
        together = score(3 * i + 2, id);
      const start = 2 * song.meter * i;
      expect(together.map((s) => ({ ...s, at: s.at + start }))).toEqual(
        full.filter((s) => Math.floor(barOf(s) / 2) === i)
      );
      expect(clip(together, 60).filter((n) => n.pitch < 60)).toEqual(
        clip(left, 60).map((n) => ({ ...n, at: n.at + left[0]!.at - together[0]!.at }))
      );
      expect(clip(together, 60).filter((n) => n.pitch >= 60)).toEqual(clip(right, 60));
      if (i > 0)
        expect(passage({ song: id, kind: 'Connect', bpm: 54, phrase: i })[0]!.at).toBe(
          start - song.meter
        );
    }
  });
  it('plays all twelve parts and the full run without changing pieces', () => {
    const lesson = new SongFlow(0, Math.min(54, song.tempo), true, id);
    for (let i = 0; i < finale; i++) {
      expect(lesson.stage).toBe(i);
      expect(lesson.steps).toEqual(score(i, id));
      play(lesson);
      expect(lesson.result).toBe('part');
      lesson.next();
    }
    expect(lesson.bpm).toBeLessThanOrEqual(song.tempo);
    lesson.start();
    play(lesson);
    expect(lesson.result).toBe('performance');
    expect(lesson.performance?.take.corrections).toBe(0);
    expect(lesson.steps).toEqual(score(finale, id));
  });
  it('grades every mastery stage, applies its own tempo floor and schedules a return', () => {
    const rows = [
      visit(
        id,
        day(1),
        Array.from({ length: finale }, (_, i) => i)
      ),
    ];
    const plan = () => masteryPlan(rows, day(2), id);
    for (const kind of [
      'Connect',
      'Connect',
      'Connect',
      'Remember',
      'Remember',
      'Remember',
      'Remember',
      'Polish',
      'Perform',
      'Perform',
    ] as const) {
      const state = plan();
      expect(state.phase).toBe(kind);
      expect(chooseTask('Remember', state).song).toBe(id);
      const work = attempt(id, kind, state.task.phrase, state.task.bpm);
      expect(work).toMatchObject({ song: id, passed: true });
      rows.push(visit(id, day(1) + rows.length * 20000, [], work));
    }
    expect(plan().phase).toBe('Retain');
    expect(attempt(id, 'Perform', 0, passingTempo(id) - 1).issue).toBe('slow');
    expect(dailyPlan(undefined, [], rows, day(2)).assignment).toMatchObject({
      kind: 'Retain',
      song: id,
    });
    expect(attempt(id, 'Retain').passed).toBe(true);
    expect(repertoire(rows, id).takes).toHaveLength(2);
    expect(collection(undefined, [], rows, day(2)).featured.status).toBe('Maintaining');
  });
});

describe('classical collection', () => {
  it('starts with a five-finger melody, then respects a goal or a piece in progress', () => {
    const shelf = collection(undefined, [], [], day(1), 'after-hours');
    expect(shelf.classics.slice(0, 10).map((e) => e.id)).toEqual([
      'ode-to-joy',
      'twinkle-theme',
      'melodie',
      'minuet-in-g',
      'fur-elise',
      'prelude-in-c',
      'gymnopedie',
      'arabesque',
      'sonatina-in-c',
      'prelude-in-e-minor',
    ]);
    expect(shelf.classicalPick.id).toBe('ode-to-joy');
    expect(score(0, 'ode-to-joy').map((s) => s.right)).toEqual([
      64, 64, 65, 67, 67, 65, 64, 62,
    ]);
    const history = [visit('minuet-in-g', day(1), [0])];
    expect(collection(undefined, [], history, day(2)).classicalPick.id).toBe(
      'minuet-in-g'
    );
    expect(collection(undefined, [], history, day(2), 'fur-elise').classicalPick.id).toBe(
      'fur-elise'
    );
  });
  it('counts in to the pickup for the melody and to beat one for the bass alone', () => {
    const lesson = new SongFlow(0, 60, false, 'fur-elise');
    expect(lesson.countInBeats).toBe(2);
    lesson.open(1);
    expect(lesson.countInBeats).toBe(3);
    lesson.open(2);
    expect(lesson.countInBeats).toBe(2);
    lesson.open(3);
    expect(lesson.countInBeats).toBe(3);
    lesson.open(finale);
    expect(lesson.countInBeats).toBe(2);
    expect(lesson.countInBeats + lesson.pickupBeats).toBe(lesson.piece.meter);
  });
  it('keeps the opening pickup before the first bass, even in a daily warm-up', () => {
    const full = score(finale, 'fur-elise');
    expect(full.slice(0, 9).map((s) => s.right)).toEqual([
      76, 75, 76, 75, 76, 71, 74, 72, 69,
    ]);
    expect(full.slice(0, 3).map((s) => [s.at, s.left])).toEqual([
      [-1, undefined],
      [-0.5, undefined],
      [0, 52],
    ]);
    expect(
      clip(full, 60)
        .filter((n) => n.pitch < 60)
        .map((n) => n.at)
    ).toEqual([1, 4, 7, 10, 13, 16, 19, 22]);
    expect(full.at(-1)).toMatchObject({ at: 21, duration: 2, leftDuration: 2 });
    expect(score(3, 'fur-elise')[0]?.right).toBe(71);
    const plan = dailyPlan(undefined, [], [], day(1), 10, 'fur-elise');
    expect(plan.recall?.songId).toBe('fur-elise');
    expect(plan.recall?.example?.map((n) => n.pitch)).toEqual([76, 75, 76]);
  });
});
describe('personal library', () => {
  it('recommends a manageable first song and adapts to evidence without crediting previews', () => {
    expect(songIds.length).toBeGreaterThanOrEqual(260);
    expect(isSong('constructor')).toBe(false);
    expect(isSong(null)).toBe(false);
    const run = freshRun();
    run.answers = {
      keys: 'Strong',
      chords: 'Strong',
      rhythm: 'Strong',
      touch: 'Fluent',
      ear: 'Skipped',
    };
    expect(collection(run, [], [], day(1)).featured.id).toBe('last-train');
    expect(collection({ ...run, preview: true }, [], [], day(1)).featured.id).toBe(
      'first-snow'
    );
    expect(fitFor('paper-kites', { keys: 'Strong', rhythm: 'Developing' })).toEqual({
      familiar: ['keys'],
      developing: ['rhythm'],
      unknown: ['chords'],
      next: 'rhythm',
    });
  });
  it('updates the same song fit and practice focus when new reps outweigh an older assessment', () => {
    const profile = freshRun();
    profile.answers = { keys: 'Strong', rhythm: 'Exploring', chords: 'Developing' };
    profile.measuredAt = day(1);
    const next = () =>
      collection(profile, [], [], day(2), 'paper-kites').pinned!.fit.next;
    expect(next()).toBe('rhythm');
    const reps = Array.from({ length: 5 }, (_, i) => ({
      id: 'r' + i,
      sessionId: 'practice',
      itemId: 'pulse',
      drillId: 'pulse',
      nodeIds: ['pr-pulse-sync'],
      ts: day(1) + i + 1,
      correct: true,
      rating: 'easy' as const,
      latencyMs: 500,
      timingStats: null,
    }));
    const pinned = collection(profile, reps, [], day(2), 'paper-kites').pinned!;
    expect(pinned.fit.familiar).toEqual(['keys', 'rhythm']);
    expect(pinned.fit.next).toBe('chords');
    expect(dailyPlan(profile, reps, [], day(2), 10, pinned.id).focus).toBe('chords');
  });
  it('keeps the right goal focus after a guided first melody and demonstrates its written rhythm', () => {
    const plan = dailyPlan(undefined, [], [], day(1), 10, 'after-hours');
    expect(plan.focus).toBe('rhythm');
    expect(introduction(plan)).toContain('After Hours');
    expect(plan.recall?.example?.map((n) => n.pitch)).toEqual([60, 63, 67]);
    expect(plan.recall?.example?.[1]?.at).toBeCloseTo(1.25);
    const flow = new DailyFlow(10, plan.focus, true, false, false, plan.recall);
    flow.begin(0);
    expect(flow.hints).toBe(true);
    for (const pitch of [60, 63, 67]) flow.key({ pitch, ts: 100, down: true });
    expect(flow.recalled?.outcome).toBe('guided');
    expect(flow.focus).toBe('rhythm');
    const run = freshRun();
    run.answers = { rhythm: 'Strong', keys: 'Exploring' };
    expect(dailyPlan(run, [], [], day(1), 3, 'after-hours').focus).toBe('keys');
  });
  it('keeps progress and performances separate, including legacy daily takes with no song id', () => {
    const daily = (work: Attempt, n: number): SessionRow => ({
      ...visit('first-snow', day(n)),
      song: undefined,
      daily: {
        focus: 'Keys',
        phrases: 1,
        activeMs: 30000,
        takeaway: '',
        next: '',
        mastery: work,
      },
    });
    const legacy = attempt('lantern-lake', 'Perform');
    delete legacy.song;
    const history = [
      visit('first-snow', day(1), [0, 2]),
      visit('last-train', day(2), [0, 1, 2]),
      daily(legacy, 3),
      daily(attempt('paper-kites', 'Perform'), 4),
    ];
    expect(repertoire(history, 'first-snow').resume).toBe(1);
    expect(repertoire(history, 'last-train').resume).toBe(3);
    expect(repertoire(history, 'last-train').takes).toHaveLength(0);
    expect(repertoire(history, 'lantern-lake').takes).toHaveLength(1);
    expect(repertoire(history, 'paper-kites').takes[0]?.bpm).toBe(78);
    expect(masteryPlan(history, day(4), 'paper-kites').passes).toBe(1);
    expect(masteryPlan(history, day(4), 'after-hours').phase).toBe('Learn');
    expect(weekStory([], history, day(4)).headline).toContain('Paper Kites');
    const shelf = collection(undefined, [], history, day(4), 'after-hours');
    expect(shelf.featured).toMatchObject({ id: 'after-hours', status: 'New' });
    expect(shelf.classics.every((e) => e.status === 'New')).toBe(true);
    expect(shelf.entries.filter((e) => !e.song.composer).map((e) => e.status)).toEqual([
      'Learning',
      'Mastering',
      'Mastering',
      'Learning',
      'New',
    ]);
  });
  it('gives the oldest due review a turn without displacing the goal or gentle returns', () => {
    const wins = (id: SongId, n: number) =>
      [0, 1].map((i) => visit(id, day(n) + i * 60000, [], attempt(id, 'Perform')));
    const rows = [...wins('paper-kites', 1), ...wins('lantern-lake', 2)];
    const plan = dailyPlan(undefined, [], rows, day(3), 10, 'after-hours');
    expect(plan.assignment).toMatchObject({ kind: 'Retain', song: 'paper-kites' });
    expect(plan.focus).toBe('rhythm');
    expect(introduction(plan)).toContain('Paper Kites');
    const mini = dailyPlan(undefined, [], rows, day(3), 3, 'after-hours');
    expect(mini.assignment).toBeUndefined();
    expect(mini.recall?.song).toContain('After Hours');
    expect(
      dailyPlan(undefined, [], rows, day(20), 10, 'after-hours').assignment
    ).toBeUndefined();
    expect(collection(undefined, [], rows, day(3), 'after-hours').featured.id).toBe(
      'after-hours'
    );
  });
  it('saves a single reversible goal and keeps the previous goal on a failed write', async () => {
    const saved = vi
      .spyOn(stores.settings, 'setItem')
      .mockImplementation(async (_, value) => value);
    const previous = store.settings;
    try {
      await store.writeSettings({ songGoal: 'first-snow' });
      expect(saved).toHaveBeenCalledWith(
        'settings',
        expect.objectContaining({ songGoal: 'first-snow' })
      );
      saved.mockRejectedValueOnce(new Error('Storage full'));
      await expect(store.writeSettings({ songGoal: 'last-train' })).rejects.toThrow();
      expect(store.settings.songGoal).toBe('first-snow');
      await store.writeSettings({ songGoal: undefined });
      expect(store.settings.songGoal).toBeUndefined();
    } finally {
      saved.mockRestore();
      store.settings = previous;
    }
  });
});
